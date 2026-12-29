import { useEffect, useMemo, useState } from "react";
import axiosClient from "../api/axios";
import { useNavigate } from "react-router";
import UserHeader from "../components/UserHeader";
import { useWordSearch, type IFound } from "../words/useWordSearch";

interface IDictionary {
    id: number;
    title: string;
    description: string | null;
    word_count: number;
    source_language_id?: number;
    target_language_id?: number;
    source_language?: ILanguage & { id?: number };
    target_language?: ILanguage & { id?: number };
}

interface ILanguage {
    id?: number;
    title: string;
    native_title?: string;
    short_code?: string;
}

interface IPartOfSpeech {
    id: number;
    title: string;
    short_title?: string;
    language_id: number;
}

interface IRecentSearch {
    id: number;
    word: string;
    source_language: ILanguage;
    target_language: ILanguage;
    translation: string;
    pronunciation: string | null;
    is_reverse: boolean;
    searched_at: string;
    word_id: number;
}

export default function Home() {
    const [dictionaries, setDictionaries] = useState<IDictionary[]>([]);
    const [recentSearches, setRecentSearches] = useState<IRecentSearch[]>([]);
    const [partOfSpeeches, setPartOfSpeeches] = useState<IPartOfSpeech[]>([]);

    const [search, setSearch] = useState("");
    const [level, setLevel] = useState("All");
    const [partOfSpeech, setPartOfSpeech] = useState("All");
    const [sort, setSort] = useState("alphabetical");

    const [dictionarySelection, setDictionarySelection] = useState("");
    const [metadataError, setMetadataError] = useState("");

    const navigate = useNavigate();

    useEffect(() => {
        let active = true;

        Promise.all([
            axiosClient.get("/dictionaries"),
            axiosClient.get("/words/parts-of-speech"),
        ])
            .then(([dictionaryRes, posRes]) => {
                if (!active) return;

                const dictionaryItems: IDictionary[] =
                    dictionaryRes.data.data ?? [];

                setDictionaries(dictionaryItems);
                setPartOfSpeeches(posRes.data.data ?? []);

                if (dictionaryItems.length > 0) {
                    setDictionarySelection((current) =>
                        current || `${dictionaryItems[0].id}:forward`
                    );
                }

                setMetadataError("");
            })
            .catch((err) => {
                if (active) {
                    console.error("Metadata loading error:", err);
                    setMetadataError("Could not load dictionary information.");
                }
            });

        return () => {
            active = false;
        };
    }, []);

    // Recently searched words
    useEffect(() => {
        axiosClient.get("/words/recently-searched")
            .then((res) => {
                setRecentSearches(res.data.data ?? []);
            })
            .catch((err) => {
                console.log("Recently searched words error:", err);
            });
    }, []);

    const levels = ["All", "A1", "A2", "B1", "B2", "C1", "C2"];

    const [selectedDictionaryId, direction] =
        dictionarySelection
            ? dictionarySelection.split(":")
            : ["", "forward"];

    const selectedDictionary = dictionaries.find(
        (item) => item.id === Number(selectedDictionaryId)
    );

    const reverse = direction === "reverse";

    const selectedLanguageId = reverse
        ? selectedDictionary?.target_language_id ??
        selectedDictionary?.target_language?.id
        : selectedDictionary?.source_language_id ??
        selectedDictionary?.source_language?.id;

    const filteredParts = useMemo(() => {
        if (!selectedDictionaryId) {
            return partOfSpeeches;
        }

        if (!selectedLanguageId) {
            return [];
        }

        return partOfSpeeches.filter(
            (item) =>
                Number(item.language_id) === Number(selectedLanguageId)
        );
    }, [
        selectedDictionaryId,
        selectedLanguageId,
        partOfSpeeches,
    ]);

    const handleDictionaryChange = (value: string) => {
        setDictionarySelection(value);
        setPartOfSpeech("All");
    };

    const normalize = (text: string) =>
        text.toLowerCase().replace(/[‘’ʻʼ`´]/g, "'").trim();

    const query = normalize(search);

    const active =
        query !== "" ||
        level !== "All" ||
        partOfSpeech !== "All";

    const found = useWordSearch(
        {
            q: query || undefined,
            dictionary: selectedDictionaryId || undefined,
            level: level === "All" ? undefined : level.toLowerCase(),
            pos: partOfSpeech === "All" ? undefined : partOfSpeech,
            reverse: reverse ? "1" : undefined,
            sort,
        },
        active
    );

    const uzbekOf = (word: IFound) =>
        [
            ...new Set([
                ...word.translations,
                ...word.meanings.flatMap((m) => m.translations),
            ].map((t) => t.value)),
        ].filter(
            (value) => normalize(value) !== normalize(word.value)
        );

    const results = found.items
        .map((word) => ({
            id: word.id,
            value: word.value,
            uzbek: reverse
                ? uzbekOf(word).filter((v) =>
                    normalize(v).startsWith(query)
                )
                : [],
        }))
        .filter((word) => !reverse || word.uzbek.length > 0);

    const openWord = async (id: number) => {
        try {
            await axiosClient.post(
                `/words/recently-searched/${id}`,
                {
                    is_reverse: reverse,
                    searched_term: search.trim(),
                }
            );
        } catch (err) {
            console.error("Recent search save error:", err);
        }

        navigate(`/words/${id}`);
    };

    const languageName = (item: ILanguage) =>
        item.native_title || item.title;

    // Faqat oxirgi 5 ta qidirilgan so'z
    const visibleRecentSearches = recentSearches.slice(0, 5);

    // Qidiruv tarixini tozalash
    const clearRecentSearches = async () => {
        try {
            await axiosClient.delete("/words/recently-searched");
            setRecentSearches([]);
        } catch (err) {
            console.error("Clear recent searches error:", err);
        }
    };

    return (
        <div className="min-h-screen bg-[#F6F4EE]">
            <UserHeader />

            <main className="px-5 pb-20 pt-[72px] md:px-14">

                {/* SEARCH SECTION */}
                <section className="flex flex-col items-center pt-[72px]">

                    <p className="text-[15px] text-[#4A4F55]">
                        Dictionary for language learners
                    </p>

                    <h2 className="mt-1 text-center font-serif text-4xl font-semibold text-[#1B1F23] md:text-[64px]">
                        Find any word
                    </h2>

                    <div className="mt-7 flex w-full max-w-[920px] flex-col items-stretch gap-3 md:flex-row md:items-center">

                        {/* DICTIONARY DROPDOWN */}
                        <div className="relative shrink-0 md:w-[260px]">
                            <select
                                value={dictionarySelection}
                                onChange={(e) =>
                                    handleDictionaryChange(e.target.value)
                                }
                                className="h-[62px] w-full appearance-none rounded-full border border-[#CFCABA] bg-white pl-6 pr-11 text-[15px] font-semibold text-[#1B1F23] outline-none"
                            >
                                <option value="">
                                    All dictionaries
                                </option>

                                {dictionaries.map((dictionary) => {
                                    const source =
                                        dictionary.source_language?.native_title ??
                                        dictionary.source_language?.title ??
                                        "Source";

                                    const target =
                                        dictionary.target_language?.native_title ??
                                        dictionary.target_language?.title ??
                                        "Target";

                                    return (
                                        <optgroup
                                            key={dictionary.id}
                                            label={dictionary.title}
                                        >
                                            <option value={`${dictionary.id}:forward`}>
                                                {source} → {target}
                                            </option>

                                            <option value={`${dictionary.id}:reverse`}>
                                                {target} → {source}
                                            </option>
                                        </optgroup>
                                    );
                                })}
                            </select>

                            <img
                                src="/down-arrow.svg"
                                alt=""
                                className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2"
                            />
                        </div>

                        {/* SEARCH INPUT */}
                        <div className="relative flex-1">
                            <input
                                type="text"
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                onKeyDown={(e) => {
                                    if (
                                        e.key === "Enter" &&
                                        results.length > 0
                                    ) {
                                        openWord(results[0].id);
                                    }

                                    if (e.key === "Escape") {
                                        setSearch("");
                                    }
                                }}
                                placeholder="Search a word"
                                className="h-[60px] w-full rounded-full border-2 border-[#1F6F5C] bg-white px-7 text-lg text-[#1B1F23] outline-none"
                            />
                        </div>

                        <button
                            onClick={() => {
                                if (results.length > 0) {
                                    openWord(results[0].id);
                                }
                            }}
                            className="h-12 rounded-full bg-[#1F6F5C] px-7 font-semibold text-white"
                        >
                            Search
                        </button>
                    </div>

                    {/* CEFR FILTER */}
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">

                        <span className="mr-2 text-[13px] font-semibold text-[#4A4F55]">
                            CEFR level
                        </span>

                        {levels.map((item) => (
                            <button
                                key={item}
                                onClick={() =>
                                    setLevel(level === item ? "All" : item)
                                }
                                className={`h-11 min-w-[52px] rounded-full border px-4 text-sm ${level === item
                                    ? "border-2 border-[#1F6F5C] bg-[#E3EFEA] font-semibold"
                                    : "border-[#CFCABA] bg-white text-[#1B1F23]"
                                    }`}
                            >
                                {item}
                            </button>
                        ))}
                    </div>

                    {/* PART OF SPEECH AND SORT */}
                    <div className="mt-3 flex flex-wrap items-center justify-center gap-2">

                        <span className="mr-2 text-[13px] font-semibold text-[#4A4F55]">
                            Part of speech
                        </span>

                        <select
                            aria-label="Sort by"
                            value={sort}
                            onChange={(e) => setSort(e.target.value)}
                            className="h-11 rounded-full border border-[#CFCABA] bg-white px-4 text-sm text-[#1B1F23]"
                        >
                            <option value="alphabetical">A–Z</option>
                            <option value="reverse">Z–A</option>
                            <option value="newest">Recently added</option>
                            <option value="oldest">Oldest first</option>
                        </select>

                        {["All", ...filteredParts.map((item) => item.title)].map(
                            (item) => (
                                <button
                                    key={item}
                                    onClick={() =>
                                        setPartOfSpeech(
                                            partOfSpeech === item ? "All" : item
                                        )
                                    }
                                    className={`h-11 rounded-full border px-4 text-sm ${partOfSpeech === item
                                        ? "border-2 border-[#1F6F5C] bg-[#E3EFEA] font-semibold"
                                        : "border-[#CFCABA] bg-white text-[#1B1F23]"
                                        }`}
                                >
                                    {item}
                                </button>
                            )
                        )}
                    </div>

                    {/* SEARCH RESULTS */}
                    {active && (
                        <div className="mt-6 w-full max-w-[920px] overflow-hidden rounded-xl border border-[#E3DFD3] bg-white">

                            <div className="flex items-center justify-between px-6 py-3 text-sm text-[#4A4F55]">
                                <span>Results</span>

                                <button
                                    onClick={() => {
                                        setSearch("");
                                        setLevel("All");
                                        setPartOfSpeech("All");
                                    }}
                                    className="font-semibold text-[#1F6F5C]"
                                >
                                    Clear
                                </button>
                            </div>

                            {results.map((word) => (
                                <button
                                    key={word.id}
                                    onClick={() => openWord(word.id)}
                                    className="block w-full border-t border-[#E3DFD3] px-6 py-3 text-left text-[#1B1F23] hover:bg-[#EFE9DC]"
                                >
                                    {reverse
                                        ? `${word.uzbek.join(", ")} → ${word.value}`
                                        : word.value}
                                </button>
                            ))}

                            {(found.loading ||
                                found.error ||
                                results.length === 0) && (
                                    <p className="border-t border-[#E3DFD3] px-6 py-3 text-[#4A4F55]">
                                        {found.loading
                                            ? "Searching..."
                                            : found.error
                                                ? "Search failed."
                                                : "No words found."}
                                    </p>
                                )}

                            {found.hasMore && (
                                <button
                                    onClick={found.more}
                                    className="w-full border-t border-[#E3DFD3] py-3 font-semibold text-[#1F6F5C]"
                                >
                                    Show more
                                </button>
                            )}
                        </div>
                    )}

                    {metadataError && (
                        <p className="mt-4 text-sm text-red-700">
                            {metadataError}
                        </p>
                    )}
                </section>

                {/* RECENTLY SEARCHED WORDS */}
                <section className="mx-auto mt-10 max-w-[1100px]">

                    <div className="mb-3 flex items-center justify-between">
                        <div>
                            <h2 className="text-xl font-semibold text-[#1B1F23]">
                                Recently Searched Words
                            </h2>

                            <p className="mt-1 text-xs text-[#77766F]">
                                Your recently viewed words
                            </p>
                        </div>

                        <div className="flex items-center gap-4">
                            <span className="text-xs text-[#77766F]">
                                {recentSearches.length} words
                            </span>

                            {recentSearches.length > 0 && (
                                <button
                                    onClick={clearRecentSearches}
                                    className="text-sm font-semibold text-[#1F6F5C] hover:underline"
                                >
                                    Clear
                                </button>
                            )}
                        </div>
                    </div>

                    {visibleRecentSearches.length === 0 ? (
                        <div className="rounded-xl border border-dashed border-[#CFCABA] bg-white px-5 py-6 text-center">
                            <p className="text-sm font-medium text-[#1B1F23]">
                                No recently searched words yet.
                            </p>

                            <p className="mt-1 text-xs text-[#77766F]">
                                Words you open will appear here.
                            </p>
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">

                            {visibleRecentSearches.map((item) => (
                                <button
                                    key={item.id}
                                    onClick={() => navigate(`/words/${item.word_id}`)}
                                    className="rounded-xl border border-[#E3DFD3] bg-white p-4 text-left transition hover:border-[#1F6F5C]"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <h3 className="font-serif text-xl font-semibold text-[#1B1F23]">
                                            {item.word}
                                        </h3>

                                        <span className="whitespace-nowrap text-[11px] text-[#77766F]">
                                            {item.is_reverse ? "Reverse" : "Dictionary"}
                                        </span>
                                    </div>

                                    <p className="mt-1 text-[11px] text-[#77766F]">
                                        {languageName(item.source_language)}
                                        {" → "}
                                        {languageName(item.target_language)}
                                    </p>

                                    <div className="mt-3">
                                        <p className="text-xs text-[#77766F]">
                                            Translation
                                        </p>

                                        <p className="mt-1 text-sm font-medium text-[#1F6F5C]">
                                            {item.translation || "No translation"}
                                        </p>
                                    </div>

                                    {item.pronunciation && (
                                        <div className="mt-2 border-t border-[#E3DFD3] pt-2">
                                            <p className="text-[11px] text-[#77766F]">
                                                Pronunciation
                                            </p>

                                            <p className="mt-1 text-xs text-[#4A4F55]">
                                                {item.pronunciation}
                                            </p>
                                        </div>
                                    )}
                                </button>
                            ))}
                        </div>
                    )}
                </section>

            </main>
        </div>
    );
}
