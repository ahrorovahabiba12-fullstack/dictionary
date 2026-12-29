import { useEffect, useState } from "react";
import axiosClient from "../api/axios";

import NoteEditor from "./NoteEditor";
import type { INote } from "./MyWords";

export default function SaveWord({ wordId }: { wordId: number }) {
    const [saved, setSaved] = useState<INote | null>(null);
    const [ready, setReady] = useState(false);
    const [error, setError] = useState("");

    useEffect(() => {
        axiosClient.get("/notebook")
            .then((res) => setSaved((res.data as INote[]).find((n) => n.word_id === wordId) ?? null))
            .catch(() => setError("My words yuklanmadi."))
            .finally(() => setReady(true));
    }, [wordId]);

    const add = () => axiosClient.post("/notebook", { word_id: wordId })
        .then((res) => { setSaved(res.data); setError(""); })
        .catch(() => setError("Saqlanmadi."));

    return (
        <div className="mb-4">
            <button onClick={add} disabled={!ready || Boolean(saved)} className="w-full rounded-full bg-[#1F6F5C] px-6 py-3 font-semibold text-white disabled:opacity-60">
                {saved ? "In My words" : "Add to my words"}
            </button>
            {saved && <NoteEditor id={saved.id} initial={saved.note} />}
            {error && <p className="mt-2 text-sm text-red-700">{error}</p>}
        </div>
    );
}
