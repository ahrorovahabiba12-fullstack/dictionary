import { getGameWords, reportAnswer } from "./gameTools";
import { useEffect, useState } from "react";

interface ITarget { id: number; value: string; uzbek: string; }
interface IRandom { id: number; value: string; translations: { value: string }[]; meanings: { translations: { value: string }[] }[]; }

const toTarget = (word: IRandom): ITarget => ({
    id: word.id,
    value: word.value.trim(),
    uzbek: [...new Set([...word.translations, ...word.meanings.flatMap((m) => m.translations)].map((t) => t.value.trim()))]
        .filter((t) => t.toLowerCase() !== word.value.trim().toLowerCase()).join(", ")
});

export default function TypingAttack({ ids, seconds }: { ids: number[]; seconds: number }) {
    const [words, setWords] = useState<ITarget[] | null>(null);
    const [lit, setLit] = useState<boolean[]>([]); // har bir o'tgan so'z: yondi yoki o'chdi
    const [y, setY] = useState(0);
    const [text, setText] = useState("");
    const [started, setStarted] = useState(false);
    const [round, setRound] = useState(0);
    const [error, setError] = useState("");
    const [missed, setMissed] = useState<ITarget[]>([]);
    const [answer, setAnswer] = useState<ITarget | null>(null); // xato bo'lganda ko'rsatiladi

    const index = lit.length;
    const lives = 3 - lit.filter((ok) => !ok).length;
    const word = words?.[index];
    const over = !word || lives === 0;

    useEffect(() => {
        let active = true;

        setWords(null);
        setError("");

        getGameWords(ids)
            .then((res) => {
                if (!active) return;

                setWords(
                    (res.data.data as IRandom[])
                        .map(toTarget)
                        .filter((w) => w.uzbek)
                );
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

    // So'z pastga tushadi, har keyingisi biroz tezroq
    useEffect(() => {
        if (!started || over || answer) return;
        const timer = setInterval(() => setY((value) => value + (85 / (seconds * 20)) * (1 + index * 0.05)), 50);
        return () => clearInterval(timer);
    }, [started, over, index, answer]);

    const finishWord = (ok: boolean) => {
        if (word) reportAnswer(word.id, ok);
        if (!ok && word) { setMissed((list) => [...list, word]); setAnswer(word); }
        setLit((list) => [...list, ok]);
        setY(0);
        setText("");
    };

    // To'g'ri javob 2 soniya turadi, keyin o'yin davom etadi
    useEffect(() => {
        if (!answer) return;
        const timer = setTimeout(() => setAnswer(null), 2000);
        return () => clearTimeout(timer);
    }, [answer]);

    useEffect(() => { if (y >= 85) finishWord(false); }, [y]);

    const type = (value: string) => {
        if (answer) return;
        setText(value);
        if (word && value.trim().toLowerCase() === word.value.toLowerCase()) finishWord(true);
    };

    const restart = () => { setLit([]); setY(0); setText(""); setStarted(false); setMissed([]); setAnswer(null); setRound(round + 1); };

    const box = "mt-6 rounded-2xl border border-[#E3DFD3] bg-white p-6";
    if (error) return <p className={box}>{error}</p>;
    if (!words) return <p className={box}>Loading...</p>;
    if (words.length === 0) return <p className={box}>No words with Uzbek translations yet.</p>;

    return (
        <section className={box}>
            <div className="flex justify-between text-sm text-[#4A4F55]">
                <span className="text-2xl" aria-label={`${lives} lives`}>
                    {[0, 1, 2].map((i) => <span key={i} style={{ color: i < lives ? "#E5484D" : "#5C2A2D" }}>♥</span>)}
                </span>
                <span>Lit windows: {lit.filter(Boolean).length} / {words.length}</span>
            </div>

            <div className="relative mt-4 h-72 overflow-hidden rounded-xl" style={{ background: "#141B2D" }}>
                {started && !over && !answer && (
                    <span className="absolute left-1/2 -translate-x-1/2 whitespace-nowrap text-2xl font-semibold" style={{ top: `${y}%`, color: "#FFFFFF" }}>{word.uzbek}</span>
                )}
                {answer && (
                    <p role="status" className="px-4 pt-20 text-center text-2xl font-semibold" style={{ color: "#FF8A8A" }}>{answer.uzbek} = {answer.value}</p>
                )}
                {over && !answer && <p className="pt-20 text-center text-2xl font-semibold" style={{ color: "#FFFFFF" }}>{lives === 0 ? "The city went dark" : "Your city is shining!"}</p>}
                <div className="absolute inset-x-0 bottom-0 flex items-end justify-center gap-1 px-2">
                    {words.map((w, i) => (
                        <div key={w.value} title={lit[i] ? w.value : ""} className="flex max-w-12 flex-1 justify-center rounded-t" style={{ height: 36 + ((i * 7) % 4) * 10, background: "#2A3450" }}>
                            <span className="mt-2 h-3 w-3 rounded-sm" style={{ background: lit[i] ? "#FFD66B" : "#46506E", boxShadow: lit[i] ? "0 0 10px #FFD66B" : "none" }} />
                        </div>
                    ))}
                </div>
            </div>

            {!started ? (
                <button onClick={() => setStarted(true)} className="mt-4 w-full rounded-full bg-[#1F6F5C] py-3 font-semibold text-white">Start</button>
            ) : over ? (
                <button onClick={restart} className="mt-4 w-full rounded-full bg-[#1F6F5C] py-3 font-semibold text-white">Play again</button>
            ) : (
                <input autoFocus autoComplete="off" spellCheck={false} aria-label="Type the English word" placeholder="Type it in English" value={text} onChange={(e) => type(e.target.value)} onKeyDown={(e) => e.key === "Enter" && text.trim() && !answer && finishWord(false)} className="mt-4 w-full rounded-xl border border-[#CFCABA] bg-white px-4 py-3 text-[#1B1F23]" />
            )}

            {over && !answer && missed.length > 0 && (
                <div className="mt-4">
                    <p className="text-sm text-[#4A4F55]">Words to repeat</p>
                    {missed.map((item) => (
                        <p key={item.value} className="border-t border-[#E3DFD3] py-2 text-[#1B1F23]">{item.uzbek} = <b>{item.value}</b></p>
                    ))}
                </div>
            )}
        </section>
    );
}
