import { getGameWords, reportAnswer } from "./gameTools";
import { useEffect, useState } from "react";


interface IClueWord {
    id: number;
    value: string;
    part_of_speech: { title: string };
    translations: { value: string }[];
    meanings: { value: string; cefr_level: string | null; examples: { value: string }[]; translations: { value: string }[] }[];
}

// Maslahat ichida javobning o'zi ko'rinib qolmasligi kerak
const hide = (text: string, word: string) => text.replace(new RegExp(word.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "gi"), "_____");

function cluesFor(word: IClueWord) {
    const meaning = word.meanings[0];
    const example = word.meanings.flatMap((m) => m.examples)[0];
    const answer = word.value.trim();
    return [
        ["Word type", `${word.part_of_speech.title}, ${answer.length} letters${meaning?.cefr_level ? `, level ${meaning.cefr_level.toUpperCase()}` : ""}${meaning ? `. ${hide(meaning.value, answer)}` : ""}`],
        ["Example", example ? hide(example.value, answer) : ""],
        ["First letter", answer[0] + " _".repeat(answer.length - 1)]
    ].filter(([, text]) => text);
}

export default function Detective({ ids }: { ids: number[] }) {
    const [words, setWords] = useState<IClueWord[] | null>(null);
    const [index, setIndex] = useState(0);
    const [shown, setShown] = useState(1);
    const [guess, setGuess] = useState("");
    const [result, setResult] = useState<"" | "won" | "lost">("");
    const [wrong, setWrong] = useState(false);
    const [score, setScore] = useState(0);
    const [round, setRound] = useState(0);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        setWords(null);
        setError("");

        getGameWords(ids)
            .then((res) => {
                if (active) {
                    setWords(res.data.data);
                }
            })
            .catch(() => {
                if (active) {
                    setError("So‘zlarni yuklab bo‘lmadi.");
                }
            });

        return () => {
            active = false;
        };
    }, [ids, round]);

    const box = "mt-6 rounded-2xl border border-[#E3DFD3] bg-white p-6";
    if (error) return <p className={box}>{error}</p>;
    if (!words) return <p className={box}>Loading...</p>;

    const word = words[index];
    if (!word) {
        return (
            <section className={box}>
                <p className="text-2xl font-semibold text-[#1B1F23]">{words.length ? `Case closed. Score: ${score}` : "No words with meanings yet."}</p>
                <button onClick={() => { setIndex(0); setScore(0); setRound(round + 1); }} className="mt-4 rounded-full bg-[#1F6F5C] px-6 py-3 text-white">Play again</button>
            </section>
        );
    }

    const clues = cluesFor(word);
    const points = 100 - (shown - 1) * 25;
    const check = () => {
        if (!guess.trim()) return;
        if (guess.trim().toLowerCase() !== word.value.trim().toLowerCase()) return setWrong(true);
        reportAnswer(word.id, true);
        setScore(score + points);
        setResult("won");
    };
    const next = () => { setIndex(index + 1); setShown(1); setGuess(""); setResult(""); setWrong(false); };

    return (
        <section className={box}>
            <div className="flex justify-between text-sm text-[#4A4F55]">
                <span>Word {index + 1} of {words.length}</span>
                <span>Score: {score}</span>
            </div>
            {clues.slice(0, shown).map(([title, text]) => (
                <div key={title} className="mt-4 rounded-xl bg-[#EFE9DC] p-4">
                    <p className="text-sm text-[#4A4F55]">{title}</p>
                    <p className="text-lg text-[#1B1F23]">{text}</p>
                </div>
            ))}
            {result ? (
                <div className="mt-5">
                    <p className={result === "won" ? "text-[#1F6F5C]" : "text-red-700"}>{result === "won" ? `Correct! +${points}` : "The word was"}: <b>{word.value}</b></p>
                    <button onClick={next} className="mt-3 rounded-full bg-[#1F6F5C] px-6 py-3 text-white">Next</button>
                </div>
            ) : (
                <>
                    <div className="mt-5 flex gap-3">
                        <input autoFocus aria-label="Your guess" placeholder="Type the word" value={guess} onChange={(e) => { setGuess(e.target.value); setWrong(false); }} onKeyDown={(e) => e.key === "Enter" && check()} className="min-w-0 flex-1 rounded-xl border border-[#CFCABA] bg-white px-4 py-3 text-[#1B1F23]" />
                        <button onClick={check} className="rounded-full bg-[#1F6F5C] px-6 text-white">Check</button>
                    </div>
                    {wrong && <p className="mt-2 text-sm text-red-700">Not this one, try again.</p>}
                    <div className="mt-4 flex justify-between text-sm font-semibold text-[#1F6F5C]">
                        <button onClick={() => setShown(shown + 1)} disabled={shown >= clues.length} className="disabled:opacity-40">Open next clue (-25)</button>
                        <button onClick={() => { setResult("lost"); reportAnswer(word.id, false); }}>Give up</button>
                    </div>
                </>
            )}
        </section>
    );
}
