import { useState } from "react";
import axiosClient from "../api/axios";

export default function NoteEditor({ id, initial }: { id: number; initial: string | null }) {
    const [note, setNote] = useState(initial ?? "");
    const [status, setStatus] = useState("Save note");

    const save = () => axiosClient.patch(`/notebook/${id}/note`, { note })
        .then(() => setStatus("Saved"))
        .catch(() => setStatus("Not saved, try again"));

    return (
        <div className="mt-3">
            <textarea aria-label="My note" rows={3} maxLength={2000} value={note} placeholder="My note (optional)"
                onChange={(e) => { setNote(e.target.value); setStatus("Save note"); }}
                className="w-full rounded-xl border border-[#CFCABA] bg-white p-3 text-[#1B1F23]" />
            <button onClick={save} className="text-sm font-semibold text-[#1F6F5C]">{status}</button>
        </div>
    );
}
