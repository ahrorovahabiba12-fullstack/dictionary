import { useBase } from "../components/useBase";
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";
import axiosClient from "../api/axios";

import UserHeader from "../components/UserHeader";

interface IWordList {
    id: number;
    title: string;
    description: string | null;
    word_count: number;
    position: number;
    category_id: number;
}

export default function WordLists() {
    const { categoryId } = useParams();
    const navigate = useNavigate();
    const base = useBase();

    const [wordLists, setWordLists] = useState<IWordList[]>([]);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);

    useEffect(() => {
        axiosClient.get("/word-lists")
            .then((res) => {
                const filteredLists = res.data.filter(
                    (list: IWordList) => list.category_id === Number(categoryId)
                );
                setWordLists(filteredLists);
            })
            .catch((err) => setError(err.response?.data?.message || "Word lists could not be loaded."));
    }, [categoryId]);

    const addList = () => {
        if (!title.trim() || !categoryId) {
            setError("List title is required.");
            return;
        }

        setSaving(true);
        setError("");

        axiosClient.post("/word-lists", {
            title: title.trim(),
            description: description.trim() || undefined,
            category_id: Number(categoryId)
        })
            .then((res) => {
                setWordLists((prev) => [...prev, res.data]);
                setTitle("");
                setDescription("");
            })
            .catch((err) => setError(err.response?.data?.message || "Word list could not be created."))
            .then(() => setSaving(false));
    };

    return (
        <div className="min-h-screen bg-[#F5F5ED] px-8 pb-8 pt-[104px]">
            <UserHeader />
            <div className="mb-8">
                <h1 className="text-3xl font-semibold text-[#1B1F23]">My Word Lists</h1>
                <p className="mt-2 text-[#1B1F23]">Organize and manage your vocabulary lists</p>
            </div>

            <section className="mb-8 rounded-2xl border border-[#E3DFD3] bg-white p-6">
                <h2 className="mb-4 text-xl font-semibold text-[#1B1F23]">Create word list</h2>
                <div className="grid gap-3">
                    <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="List title" className="rounded-xl border border-[#CFCABA] px-4 py-3 text-[#1B1F23]" />
                    <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" className="rounded-xl border border-[#CFCABA] px-4 py-3 text-[#1B1F23]" />
                </div>
                <button onClick={addList} disabled={saving} className="mt-4 rounded-full bg-[#1F6F5C] px-6 py-3 font-semibold text-white disabled:opacity-50">
                    {saving ? "Saving..." : "Add word list"}
                </button>
                {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
            </section>

            <div className="grid grid-cols-1 gap-5">
                {wordLists.map((list) => (
                    <div
                        key={list.id}
                        onClick={() => navigate(`${base}/word-lists/${list.id}`)}
                        className="cursor-pointer rounded-2xl border border-[#E3DFD3] bg-white p-6 transition hover:border-[#1F6F5C]"
                    >
                        <h2 className="text-xl font-semibold text-[#1B1F23]">{list.title}</h2>
                        <p className="mt-2 text-[#1B1F23]">{list.description || "No description"}</p>
                        <div className="mt-5 border-t border-[#E3DFD3] pt-4">
                            <p className="text-sm text-[#1B1F23]">Words</p>
                            <p className="mt-1 text-2xl font-semibold text-[#1F6F5C]">{list.word_count}</p>
                        </div>
                    </div>
                ))}
            </div>

            {wordLists.length === 0 && (
                <div className="mt-5 rounded-2xl border border-[#E3DFD3] bg-white p-8 text-center">
                    <p className="text-[#1B1F23]">No word lists yet. Create your first list above.</p>
                </div>
            )}
        </div>
    );
}
