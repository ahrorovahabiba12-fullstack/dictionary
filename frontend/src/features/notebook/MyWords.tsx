import { useEffect, useState } from "react";
import axiosClient from "../api/axios";

import NoteEditor from "./NoteEditor";
import UserHeader from "../components/UserHeader";

export interface INote { id: number; word_id: number | null; term: string; word?: { translations: { value: string }[] }; note: string | null; example: string | null; is_hard: boolean; created_at: string; }

export default function MyWords() {
    const [notes, setNotes] = useState<INote[]>([]);
    const [onlyHard, setOnlyHard] = useState(false);
    const [error, setError] = useState("");

    const fail = (err: { response?: { data?: { message?: string } } }) => setError(err.response?.data?.message || "Amal bajarilmadi.");
    const load = () => axiosClient.get("/notebook").then((res) => setNotes(res.data)).catch(fail);
    useEffect(() => { load(); }, []);

    const run = (request: Promise<unknown>) => { setError(""); return request.then(load).catch(fail); };

    return (
        <main className="min-h-screen bg-[#F6F4EE] px-5 pb-10 pt-[104px]">
            <UserHeader />
            <div className="mx-auto max-w-5xl">
                <h1 className="text-4xl font-semibold text-[#1B1F23]">My words</h1>
                {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}
                <label className="mt-6 flex items-center gap-2 text-sm text-[#4A4F55]"><input type="checkbox" checked={onlyHard} onChange={(e) => setOnlyHard(e.target.checked)} /> Show hard words only</label>
                <div className="mt-3 grid gap-4 md:grid-cols-2">
                    {notes.filter((n) => !onlyHard || n.is_hard).map((n) => (
                        <article key={n.id} className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                            <h2 className="text-2xl font-semibold text-[#1B1F23]">{n.term}</h2>
                            <p className="text-[#1F6F5C]">{n.word?.translations.map((t) => t.value).join(", ")}</p>
                            <NoteEditor id={n.id} initial={n.note} />
                            <div className="mt-4 flex gap-4 text-sm">
                                <button onClick={() => run(axiosClient.patch(`/notebook/${n.id}/hard`))} className="text-[#1F6F5C]">{n.is_hard ? "★ Hard" : "☆ Mark as hard"}</button>
                                <button onClick={() => window.confirm("O‘chirilsinmi?") && run(axiosClient.delete(`/notebook/${n.id}`))} className="text-red-700">Delete</button>
                            </div>
                        </article>
                    ))}
                </div>
                {notes.length === 0 && <p className="mt-4 text-[#4A4F55]">Your notebook is empty. Open a word and press Add to my words.</p>}
            </div>
        </main>
    );
}
