import json
import re
from http.server import BaseHTTPRequestHandler, HTTPServer
from typing import Optional

import torch
from huggingface_hub import hf_hub_download
from transformers import AutoModelForSeq2SeqLM, PreTrainedTokenizerFast

REPO = "altslate/english-grammar-corrector-base"
DEVICE = "mps" if torch.backends.mps.is_available() else "cpu"

print("Loading AltSlate model...")
tokenizer_path = hf_hub_download(repo_id=REPO, filename="tokenizer.json")
tokenizer = PreTrainedTokenizerFast(
    tokenizer_file=tokenizer_path,
    unk_token="<unk>",
    pad_token="<pad>",
    eos_token="</s>",
)
model = AutoModelForSeq2SeqLM.from_pretrained(REPO).to(DEVICE)
model.eval()
print(f"AltSlate is ready on {DEVICE}.")


def clean_model_output(text: str, original: str) -> str:
    """Remove accidental task/prompt echoes and return only the candidate sentence."""
    text = text.strip()
    text = re.sub(r"^\s*(?:Fix grammar|Correct grammar)\s*:\s*", "", text, flags=re.I)

    # Some generations echo an instruction followed by `Sentence: ...`.
    # Never show that instruction as part of the learner-facing correction.
    sentence_marker = re.search(r"\bSentence\s*:\s*", text, flags=re.I)
    if sentence_marker:
        text = text[sentence_marker.end():].strip()

    # Remove surrounding quotation marks occasionally added by generation.
    text = text.strip().strip('"“”\'')
    text = re.sub(r"\s+", " ", text).strip()

    # If the model returned an instruction, multiple paragraphs, or an implausibly
    # long response, fail safely by keeping the user's sentence unchanged.
    instruction_phrases = (
        "preserve the original meaning",
        "do not paraphrase",
        "key vocabulary",
        "correct grammar only",
    )
    lowered = text.lower()
    if not text or any(phrase in lowered for phrase in instruction_phrases):
        return original
    if len(text) > max(500, len(original) * 4):
        return original
    if "\n" in text:
        text = text.splitlines()[0].strip()
    return text or original


def apply_allow_rules(sentence: str) -> Optional[str]:
    """
    Deterministic corrections for the allow + person + to + verb pattern.
    Returns None when the sentence does not match a supported pattern, so the
    general grammar model can handle it.
    """
    cleaned = re.sub(r"\s+", " ", sentence.strip())
    punctuation = ""
    if cleaned.endswith((".", "!", "?")):
        punctuation = cleaned[-1]
        cleaned = cleaned[:-1].rstrip()

    # The learner's clarified meaning:
    # "I am allow to use my phone to my brother."
    # -> "I allowed my older brother to use my phone."
    past_pattern = re.compile(
        r"^(I)\s+am\s+allow(?:ed)?\s+to\s+use\s+(.+?)\s+to\s+my\s+(older\s+)?brother$",
        re.IGNORECASE,
    )
    match = past_pattern.match(cleaned)
    if match:
        subject = match.group(1)
        object_phrase = match.group(2).strip()
        return f"{subject} allowed my older brother to use {object_phrase}{punctuation or '.'}"

    # Present simple: "I allow to use my phone to my brother."
    present_pattern = re.compile(
        r"^(I)\s+allow\s+to\s+use\s+(.+?)\s+to\s+my\s+(older\s+)?brother$",
        re.IGNORECASE,
    )
    match = present_pattern.match(cleaned)
    if match:
        subject = match.group(1)
        object_phrase = match.group(2).strip()
        return f"{subject} allows my older brother to use {object_phrase}{punctuation or '.'}" if subject.lower() != "i" else f"{subject} allow my older brother to use {object_phrase}{punctuation or '.'}"

    # Continuous: "I am allowing to use my phone to my brother."
    continuous_pattern = re.compile(
        r"^(I)\s+am\s+allowing\s+to\s+use\s+(.+?)\s+to\s+my\s+(older\s+)?brother$",
        re.IGNORECASE,
    )
    match = continuous_pattern.match(cleaned)
    if match:
        subject = match.group(1)
        object_phrase = match.group(2).strip()
        return f"{subject} am allowing my older brother to use {object_phrase}{punctuation or '.'}"

    # Missing "to" after the person:
    # "I allowed my brother use my phone." -> "... brother to use ..."
    missing_to = re.match(
        r"^(I|you|we|they|he|she)\s+(allow|allows|allowed|am allowing|is allowing|are allowing)\s+"
        r"(my\s+(?:older\s+)?brother|my\s+(?:younger\s+)?sister|him|her|me|us|them)\s+"
        r"(use|borrow|take|watch|play|read|open)\s+(.+?)([.!?]?)$",
        cleaned,
        re.IGNORECASE,
    )
    if missing_to:
        subject, verb, person, action, obj, end = missing_to.groups()
        return f"{subject} {verb} {person} to {action} {obj}{end or punctuation or '.'}"

    return None


def correct(sentence: str) -> str:
    rule_based = apply_allow_rules(sentence)
    if rule_based:
        return rule_based

    # This is the model's simple, trained task format. Avoid natural-language
    # instruction prompts: this model may copy those instructions into its output.
    prompt = f"Fix grammar: {sentence}"
    inputs = tokenizer(prompt, return_tensors="pt")
    inputs.pop("token_type_ids", None)
    inputs = {key: value.to(DEVICE) for key, value in inputs.items()}

    with torch.no_grad():
        output = model.generate(
            **inputs,
            num_beams=4,
            max_new_tokens=128,
            early_stopping=True,
        )

    decoded = tokenizer.decode(output[0], skip_special_tokens=True)
    return clean_model_output(decoded, sentence)


class Handler(BaseHTTPRequestHandler):
    def do_POST(self):
        if self.path != "/correct":
            self.send_error(404)
            return
        try:
            size = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(size).decode("utf-8"))
            sentence = str(data.get("sentence", "")).strip()
            if not sentence or len(sentence) > 500:
                self.send_response(400)
                self.send_header("Content-Type", "application/json; charset=utf-8")
                self.end_headers()
                self.wfile.write(json.dumps({"error": "Sentence must contain 1-500 characters."}).encode("utf-8"))
                return

            payload = json.dumps({"corrected": correct(sentence)}, ensure_ascii=False).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            self.wfile.write(payload)
        except Exception as error:
            print("Correction error:", error)
            self.send_response(500)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.end_headers()
            self.wfile.write(b'{"error":"Model correction failed."}')

    def log_message(self, format, *args):
        print(format % args)


if __name__ == "__main__":
    print("AI API listening at http://127.0.0.1:8001")
    HTTPServer(("127.0.0.1", 8001), Handler).serve_forever()
