import { useBase } from "../components/useBase";
import { useEffect, useState } from "react";
import axiosClient from "../api/axios";

import { useNavigate } from "react-router";
import UserHeader from "../components/UserHeader";

interface IWordListCategory {
    id: number;
    title: string;
    description: string | null;
    list_count: number;
    word_count: number;
    position: number;
}

interface IDictionary {
    id: number;
    title: string;
}

export default function WordListCategories() {
    const [categories, setCategories] = useState<IWordListCategory[]>([]);
    const [dictionaries, setDictionaries] = useState<IDictionary[]>([]);
    const [title, setTitle] = useState("");
    const [description, setDescription] = useState("");
    const [dictionaryId, setDictionaryId] = useState("");
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const navigate = useNavigate();
    const base = useBase();

    useEffect(() => {
        axiosClient.get("/word-list-categories")
            .then((res) => setCategories(res.data))
            .catch((err) => setError(err.response?.data?.message || "Categories could not be loaded."));

        axiosClient.get("/dictionaries")
            .then((res) => {
                const items = res.data.data || [];
                setDictionaries(items);
                if (items.length > 0) {
                    setDictionaryId(String(items[0].id));
                }
            })
            .catch((err) => setError(err.response?.data?.message || "Dictionaries could not be loaded."));
    }, []);

    const addCategory = () => {
        if (!title.trim() || !dictionaryId) {
            setError("Category title and dictionary are required.");
            return;
        }

        setSaving(true);
        setError("");

        axiosClient.post("/word-list-categories", {
            dictionary_id: Number(dictionaryId),
            title: title.trim(),
            description: description.trim() || undefined
        })
            .then((res) => {
                setCategories((prev) => [...prev, res.data]);
                setTitle("");
                setDescription("");
            })
            .catch((err) => setError(err.response?.data?.message || "Category could not be created."))
            .then(() => setSaving(false));
    };

    return (
        <div className="min-h-screen bg-[#F5F5ED] px-8 pb-8 pt-[104px]">
            <UserHeader />
            <div className="mb-8">
                <h1 className="text-3xl font-semibold text-[#1B1F23]">My Word List Categories</h1>
                <p className="mt-2 text-[#1B1F23]">Organize your vocabulary into categories</p>
            </div>

            <section className="mb-8 rounded-2xl border border-[#E3DFD3] bg-white p-6">
                <h2 className="mb-4 text-xl font-semibold text-[#1B1F23]">Create category</h2>
                <div className="grid gap-3 md:grid-cols-2">
                    <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Category title" className="rounded-xl border border-[#CFCABA] px-4 py-3 text-[#1B1F23]" />
                    <select value={dictionaryId} onChange={(e) => setDictionaryId(e.target.value)} className="rounded-xl border border-[#CFCABA] bg-white px-4 py-3 text-[#1B1F23]">
                        <option value="">Select dictionary</option>
                        {dictionaries.map((dictionary) => <option key={dictionary.id} value={dictionary.id}>{dictionary.title}</option>)}
                    </select>
                    <input value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Description (optional)" className="rounded-xl border border-[#CFCABA] px-4 py-3 text-[#1B1F23] md:col-span-2" />
                </div>
                <button onClick={addCategory} disabled={saving || !dictionaries.length} className="mt-4 rounded-full bg-[#1F6F5C] px-6 py-3 font-semibold text-white disabled:opacity-50">
                    {saving ? "Saving..." : "Add category"}
                </button>
                {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
            </section>

            <div className="grid grid-cols-1 gap-5">
                {categories.map((category) => (
                    <div
                        key={category.id}
                        onClick={() => navigate(`${base}/word-list-categories/${category.id}/word-lists`)}
                        className="cursor-pointer rounded-2xl border border-[#E3DFD3] bg-white p-6 transition hover:border-[#1F6F5C]"
                    >
                        <h2 className="text-xl font-semibold text-[#1B1F23]">{category.title}</h2>
                        <p className="mb-6 mt-2 text-[#1B1F23]">{category.description || "No description"}</p>
                        <div className="grid grid-cols-2 gap-3">
                            <div className="rounded-xl border border-[#E3DFD3] p-4">
                                <p className="text-sm text-[#1B1F23]">Lists</p>
                                <p className="mt-1 text-2xl font-semibold text-[#1F6F5C]">{category.list_count}</p>
                            </div>
                            <div className="rounded-xl border border-[#E3DFD3] p-4">
                                <p className="text-sm text-[#1B1F23]">Words</p>
                                <p className="mt-1 text-2xl font-semibold text-[#1F6F5C]">{category.word_count}</p>
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {categories.length === 0 && <p className="mt-5 rounded-2xl border border-[#E3DFD3] bg-white p-8 text-center text-[#4A4F55]">No categories yet. Create your first category above.</p>}
        </div>
    );
}
