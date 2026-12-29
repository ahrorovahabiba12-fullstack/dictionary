import { useBase } from "../components/useBase";
import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";
import axiosClient from "../api/axios";

import UserHeader from "../components/UserHeader";

interface IWord {
    id: number;
    value: string;
}

interface IWordListItem {
    word_id: number;
    word: IWord;
}

export default function WordListDetails() {
    const { listId } = useParams();
    const navigate = useNavigate();
    const base = useBase();

    const [words, setWords] = useState<IWordListItem[]>([]);
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<IWord[] | null>(null);
    const [filter, setFilter] = useState("");
    const [error, setError] = useState("");

    useEffect(() => {
        axiosClient.get(`/word-lists/${listId}`)
            .then((res) => {
                setWords(res.data.wordListItems);
            })
            .catch((error) => {
                console.log(error);
            });
    }, [listId]);

    // Har harfda emas, yozish to'xtagach 300 ms dan keyin so'rov yuboriladi
    useEffect(() => {
        setResults(null);
        if (!query.trim()) return;
        let active = true;
        const timer = setTimeout(() => {
            axiosClient.get("/words/search", { params: { q: query } })
                .then((res) => active && setResults(res.data.data))
                .catch(() => active && setError("Search failed."));
        }, 300);
        return () => { active = false; clearTimeout(timer); };
    }, [query]);

    const addWord = (selected: IWord) => {
        setError("");

        axiosClient.post("/word-list-items", {
            word_list_id: Number(listId),
            word_id: selected.id,
        })
            .then((res) => {
                setWords((prevWords) => [...prevWords, { word_id: res.data.word_id, word: selected }]);
                axiosClient.post("/notebook", { word_id: selected.id })
                    .catch(() => setError("Added to the list, but not to My words."));
            })
            .catch((error) => {
                console.log("ADD WORD ERROR:", error.response?.data || error);
                setError(error.response?.data?.message || "Could not add word");
            });
    };

    const removeWord = (wordId: number) => {
        axiosClient.delete(`/word-list-items/${listId}/${wordId}`)
            .then(() => {
                setWords((prevWords) => prevWords.filter((item) => item.word_id !== wordId));
            })
            .catch((error) => {
                setError(error.response?.data?.message || "Could not remove word.");
            });
    };

    return (
        <div className="min-h-screen bg-[#F5F5ED] px-8 pb-8 pt-[104px]">
            <UserHeader />
            <div className="max-w-5xl mx-auto">

                <div className="mb-8">
                    <p className="text-sm font-medium text-[#1F6F5C] mb-2">
                        MY VOCABULARY
                    </p>

                    <h1 className="text-3xl font-semibold text-[#1B1F23]">
                        Words
                    </h1>

                    <p className="text-[#1B1F23] mt-2">
                        All words in this list
                    </p>
                </div>

                <div className="bg-[#FFFFFF] border border-[#E3DFD3] rounded-2xl p-6 mb-8">
                    <h2 className="text-xl font-semibold text-[#1B1F23] mb-4">
                        Add New Word
                    </h2>

                    <input
                        type="search"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="Type the first letters of a word"
                        className="w-full border border-[#E3DFD3] rounded-xl p-3 outline-none focus:border-[#1F6F5C]"
                    />
                    {query.trim() && (
                        <ul className="mt-3 max-h-72 overflow-y-auto">
                            {results?.map((word) => {
                                const added = words.some((item) => item.word_id === word.id);
                                return (
                                    <li key={word.id} className="flex items-center justify-between border-t border-[#E3DFD3] py-2 text-[#1B1F23]">
                                        {word.value}
                                        <button onClick={() => addWord(word)} disabled={added} className="text-sm font-semibold text-[#1F6F5C] disabled:opacity-50">
                                            {added ? "Added" : "Add"}
                                        </button>
                                    </li>
                                );
                            })}
                            {!results && <li className="text-[#4A4F55]">Searching...</li>}
                            {results?.length === 0 && <li className="text-[#4A4F55]">No words found.</li>}
                        </ul>
                    )}
                    {error && <p className="mt-3 text-sm text-red-700">{error}</p>}
                </div>

                <div className="mb-6">
                    <p className="text-sm text-[#1B1F23]">
                        Total words
                    </p>

                    <p className="text-2xl font-semibold text-[#1F6F5C] mt-1">
                        {words.length}
                    </p>
                </div>

                <input
                    type="search"
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    placeholder="Search in this list"
                    className="mb-5 w-full h-12 px-5 rounded-xl bg-white border border-[#CFCABA] text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                />

                <div className="grid grid-cols-1 gap-5">
                    {words.filter((item) => item.word.value.toLowerCase().includes(filter.trim().toLowerCase())).map((item) => (
                        <div
                            key={item.word_id}
                            className="flex items-center justify-between gap-4 rounded-2xl border border-[#E3DFD3] bg-white p-6 transition hover:border-[#1F6F5C]"
                        >
                            <button
                                onClick={() => navigate(`${base}/words/${item.word_id}`)}
                                className="text-left text-xl font-semibold text-[#1B1F23]"
                            >
                                {item.word.value}
                            </button>
                            <button
                                onClick={() => removeWord(item.word_id)}
                                className="rounded-lg border border-red-200 px-3 py-2 text-sm text-red-700"
                            >
                                Remove
                            </button>
                        </div>
                    ))}
                </div>

                {words.length === 0 && (
                    <div className="border border-[#E3DFD3] rounded-2xl p-8 text-center mt-5">
                        <p className="text-[#1B1F23]">
                            No words in this list yet.
                        </p>
                    </div>
                )}

            </div>
        </div>
    );
}
