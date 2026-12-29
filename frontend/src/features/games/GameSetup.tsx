import { useEffect, useState } from "react";
import axiosClient from "../api/axios";

interface IPick { id: number; value: string; }

export default function GameSetup({ picked, onChange, seconds, onSeconds, typing, noTime }: { picked: IPick[]; onChange: (list: IPick[]) => void; seconds: number; onSeconds: (value: number) => void; typing: boolean; noTime?: boolean }) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<IPick[]>([]);
    const [error, setError] = useState("");
    const input = "rounded-xl border border-[#CFCABA] bg-white px-4 py-2 text-[#1B1F23]";

    useEffect(() => {
        setResults([]);
        if (!query.trim()) return;
        let active = true;
        const timer = setTimeout(() => {
            axiosClient.get("/words/search", { params: { q: query } })
                .then((res) => active && setResults(res.data.data))
                .catch(() => active && setError("Qidirib bo‘lmadi."));
        }, 300);
        return () => { active = false; clearTimeout(timer); };
    }, [query]);

    const fromMyWords = () => axiosClient.get("/notebook")
        .then((res) => {
            const list = (res.data as { word_id: number; term: string }[]).slice(0, 20).map((n) => ({ id: n.word_id, value: n.term }));
            setError(list.length ? "" : "My words bo‘sh.");
            onChange(list);
        })
        .catch(() => setError("My words yuklanmadi."));

    return (
        <section className="mt-4 rounded-2xl border border-[#E3DFD3] bg-white p-4">
            <div className="flex flex-wrap gap-2">
                <input type="search" aria-label="Choose words" placeholder="Choose words to play" value={query} onChange={(e) => setQuery(e.target.value)} className={`min-w-0 flex-1 ${input}`} />
                {!noTime && (
                    <label className="flex items-center gap-2 text-sm text-[#4A4F55]">
                        <span className="whitespace-nowrap">Time (sec)</span>
                        <input
                            type="number"
                            aria-label="Time in seconds"
                            min={0}
                            step={1}
                            inputMode="numeric"
                            placeholder="0 = no limit"
                            value={seconds === 0 ? "" : seconds}
                            onChange={(e) => {
                                const value = e.target.value;
                                if (value === "") {
                                    onSeconds(0);
                                    return;
                                }
                                const parsed = Number(value);
                                if (Number.isFinite(parsed) && parsed >= 0) {
                                    onSeconds(Math.floor(parsed));
                                }
                            }}
                            className={`${input} w-32`}
                        />
                    </label>
                )}
                <button onClick={fromMyWords} className="text-sm font-semibold text-[#1F6F5C]">Use My words</button>
            </div>
            {results.filter((r) => !picked.some((p) => p.id === r.id)).slice(0, 6).map((r) => (
                <button key={r.id} onClick={() => { onChange([...picked, r]); setQuery(""); }} className="block w-full border-t border-[#E3DFD3] py-2 text-left text-[#1B1F23]">+ {r.value}</button>
            ))}
            <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#4A4F55]">
                {picked.length === 0 ? <span>Random words</span> : <>
                    {picked.map((p) => <button key={p.id} title="Remove" onClick={() => onChange(picked.filter((x) => x.id !== p.id))} className="rounded-full border border-[#CFCABA] px-3 py-1 text-[#1B1F23]">{p.value} ×</button>)}
                    <button onClick={() => onChange([])} className="font-semibold text-[#1F6F5C]">Random</button>
                </>}
            </div>
            {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        </section>
    );
}
