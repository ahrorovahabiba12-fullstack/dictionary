import { useEffect, useState } from "react";
import axiosClient from "../api/axios";

interface IPart { id: number; language_id: number; title: string; }

export default function LanguageParts({ languageId, onClose, onDictionary }: { languageId: number; onClose: () => void; onDictionary: () => void }) {
    const [parts, setParts] = useState<IPart[]>([]);
    const [title, setTitle] = useState("");
    const [shortTitle, setShortTitle] = useState("");
    const [error, setError] = useState("");
    const input = "rounded-xl border border-[#CFCABA] bg-white px-4 py-2 text-[#1B1F23]";

    const load = () => axiosClient.get("/parts-of-speech")
        .then((res) => {
            const list: IPart[] = Array.isArray(res.data) ? res.data : res.data.data;
            setParts(list.filter((p) => p.language_id === languageId));
        })
        .catch(() => setError("Yuklab bo‘lmadi."));

    useEffect(() => { load(); }, [languageId]);

    const create = () => {
        if (!title.trim()) return setError("Title majburiy.");
        axiosClient.post("/parts-of-speech", { language_id: languageId, title: title.trim(), ...(shortTitle.trim() && { short_title: shortTitle.trim() }) })
            .then(() => { setTitle(""); setShortTitle(""); setError(""); load(); })
            .catch((err) => setError(err.response?.data?.message || "Saqlanmadi."));
    };

    return (
        <div className="border-b border-[#E3DFD3] p-5">
            <div className="flex justify-between">
                <p className="font-semibold text-[#1B1F23]">Parts of speech, language #{languageId}</p>
                <button onClick={onClose} className="text-sm text-[#4A4F55]">Close</button>
            </div>
            <p className="mt-2 text-sm text-[#4A4F55]">{parts.map((p) => p.title).join(", ") || "None yet"}</p>
            <div className="mt-3 flex flex-wrap gap-2">
                <input aria-label="Title" placeholder="Title" value={title} onChange={(e) => setTitle(e.target.value)} className={input} />
                <input aria-label="Short title" placeholder="Short title" value={shortTitle} onChange={(e) => setShortTitle(e.target.value)} className={input} />
                <button onClick={create} className="rounded-full bg-[#1F6F5C] px-5 py-2 text-white">Add</button>
            </div>
            {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
            {parts.length > 0 && (
                <p className="mt-3 text-sm text-[#4A4F55]">
                    Next step: <button type="button" onClick={onDictionary} className="rounded-full border border-[#1F6F5C] px-4 py-1.5 font-semibold text-[#1F6F5C]">+ Dictionary</button>
                </p>
            )}
        </div>
    );
}
