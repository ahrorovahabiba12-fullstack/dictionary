
import { useBase } from "../components/useBase";
import { useEffect, useMemo, useState } from "react";
import axiosClient from "../api/axios";
import { useNavigate, useSearchParams } from "react-router";
import UserHeader from "../components/UserHeader";
import { useWordSearch, type LearningStatus } from "./useWordSearch";

interface IDictionaryOption {
    id: number;
    title: string;
    word_count: number;
    source_language_id?: number;
    target_language_id?: number;
    source_language?: {
        id: number;
        title: string;
        short_code: string;
    };
    target_language?: {
        id: number;
        title: string;
        short_code: string;
    };
}

interface IPartOfSpeechOption {
    id: number;
    title: string;
    short_title: string;
    language_id: number;
}

const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"];
const HISTORY_KEY = "vocabulary.dictionary.search-history";

const statusConfig: Record<
    LearningStatus,
    { label: string; className: string }
> = {
    new: {
        label: "New",
        className: "bg-gray-100 text-gray-600",
    },
    learning: {
        label: "Learning",
        className: "bg-amber-100 text-amber-700",
    },
    mastered: {
        label: "Mastered",
        className: "bg-emerald-100 text-emerald-700",
    },
};

function readHistory(): string[] {
    try {
        const value = JSON.parse(
            localStorage.getItem(HISTORY_KEY) ?? "[]"
        );

        return Array.isArray(value)
            ? value
                .filter(
                    (item): item is string =>
                        typeof item === "string"
                )
                .slice(0, 8)
            : [];
    } catch {
        return [];
    }
}

export default function Words() {
    const [searchParams, setSearchParams] = useSearchParams();

    const [search, setSearch] = useState(
        searchParams.get("q") ?? ""
    );

    const [dictionaries, setDictionaries] = useState<
        IDictionaryOption[]
    >([]);

    const [partsOfSpeech, setPartsOfSpeech] = useState<
        IPartOfSpeechOption[]
    >([]);

    const [dictionaryId, setDictionaryId] = useState(
        searchParams.get("dictionary") ?? ""
    );

    const [level, setLevel] = useState(
        searchParams.get("level") ?? ""
    );

    const [pos, setPos] = useState(
        searchParams.get("pos") ?? ""
    );

    const [reverse, setReverse] = useState(
        searchParams.get("reverse") === "1"
    );

    const [sort, setSort] = useState(
        searchParams.get("sort") ?? "alphabetical"
    );

    const [history, setHistory] = useState<string[]>(
        readHistory
    );

    const [metadataError, setMetadataError] = useState(false);

    const navigate = useNavigate();
    const base = useBase();

    // Dictionaries va Part of Speech ma'lumotlarini yuklash
    useEffect(() => {
        let active = true;

        Promise.all([
            axiosClient.get("/dictionaries"),
            axiosClient.get("/words/parts-of-speech"),
        ])
            .then(([dictionaryRes, posRes]) => {
                if (!active) return;

                setDictionaries(dictionaryRes.data.data ?? []);
                setPartsOfSpeech(posRes.data.data ?? []);
                setMetadataError(false);
            })
            .catch(() => {
                if (active) setMetadataError(true);
            });

        return () => {
            active = false;
        };
    }, []);

    // Tanlangan Dictionary
    const selectedDictionary = useMemo(
        () =>
            dictionaries.find(
                (dictionary) =>
                    dictionary.id === Number(dictionaryId)
            ),
        [dictionaries, dictionaryId]
    );

    // Tanlangan Dictionary'ning source language ID qiymati
    const selectedLanguageId =
        selectedDictionary?.source_language_id ??
        selectedDictionary?.source_language?.id;

    // Faqat tanlangan Dictionary tiliga tegishli Part of Speech
    const filteredPartsOfSpeech = useMemo(() => {
        if (!dictionaryId) {
            return partsOfSpeech;
        }

        if (!selectedLanguageId) {
            return [];
        }

        return partsOfSpeech.filter(
            (item) =>
                Number(item.language_id) ===
                Number(selectedLanguageId)
        );
    }, [
        dictionaryId,
        selectedLanguageId,
        partsOfSpeech,
    ]);

    // Dictionary o'zgarganda eski POS filtrini tozalash
    useEffect(() => {
        if (!dictionaryId || !selectedDictionary) {
            return;
        }

        if (!selectedLanguageId) {
            setPos("");
            return;
        }

        if (
            pos &&
            !filteredPartsOfSpeech.some(
                (item) => item.title === pos
            )
        ) {
            setPos("");
        }
    }, [
        dictionaryId,
        selectedDictionary,
        selectedLanguageId,
        filteredPartsOfSpeech,
        pos,
    ]);

    // Tanlangan lug'at va qidiruv yo'nalishi
    const selectedDictionaryOption = dictionaryId
        ? `${dictionaryId}:${reverse ? "reverse" : "forward"}`
        : "all";

    const handleDictionaryChange = (value: string) => {
        if (value === "all") {
            setDictionaryId("");
            setReverse(false);
            setPos("");
            return;
        }

        const [id, direction] = value.split(":");

        setDictionaryId(id);
        setReverse(direction === "reverse");
        setPos("");
    };

    const params = useMemo(
        () => ({
            q: search.trim() || undefined,
            dictionary: dictionaryId || undefined,
            level: level || undefined,
            pos: pos || undefined,
            reverse: reverse ? "1" : undefined,
            sort: sort || "alphabetical",
        }),
        [search, dictionaryId, level, pos, reverse, sort]
    );

    const found = useWordSearch(params, true);

    const totalWords = dictionaries
        .filter(
            (dictionary) =>
                !dictionaryId ||
                dictionary.id === Number(dictionaryId)
        )
        .reduce(
            (sum, dictionary) =>
                sum + dictionary.word_count,
            0
        );

    const activeFilterCount = [
        dictionaryId || (reverse ? "reverse" : ""),
        level,
        pos,
        search.trim(),
    ].filter(Boolean).length;

    // URL parametrlarini yangilash
    useEffect(() => {
        const next = new URLSearchParams();

        if (search.trim()) next.set("q", search.trim());
        if (dictionaryId) next.set("dictionary", dictionaryId);
        if (level) next.set("level", level);
        if (pos) next.set("pos", pos);
        if (reverse) next.set("reverse", "1");

        if (sort !== "alphabetical") {
            next.set("sort", sort);
        }

        setSearchParams(next, { replace: true });
    }, [
        search,
        dictionaryId,
        level,
        pos,
        reverse,
        sort,
        setSearchParams,
    ]);

    // Qidiruv tarixini saqlash
    useEffect(() => {
        const term = search.trim();

        if (term.length < 2) return;

        const timer = window.setTimeout(() => {
            setHistory((old) => {
                const next = [
                    term,
                    ...old.filter(
                        (item) =>
                            item.toLowerCase() !==
                            term.toLowerCase()
                    ),
                ].slice(0, 8);

                localStorage.setItem(
                    HISTORY_KEY,
                    JSON.stringify(next)
                );

                return next;
            });
        }, 900);

        return () => window.clearTimeout(timer);
    }, [search]);

    const clearFilters = () => {
        setSearch("");
        setDictionaryId("");
        setLevel("");
        setPos("");
        setReverse(false);
        setSort("alphabetical");
        setSearchParams({});
    };

    return (
        <div className="min-h-screen bg-[#F5F5ED] px-4 pb-8 pt-[104px] sm:px-8">
            <UserHeader />

            <main className="mx-auto max-w-5xl">
                <header className="mb-8">
                    <p className="mb-2 text-sm font-medium text-[#1F6F5C]">
                        MY VOCABULARY
                    </p>

                    <h1 className="text-3xl font-semibold text-[#1B1F23]">
                        Dictionary
                    </h1>

                    <p className="mt-2 text-[#4A4F55]">
                        Search, filter and explore words across your dictionaries.
                    </p>
                </header>

                <section className="mb-6 grid gap-4 sm:grid-cols-2">
                    <div className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                        <p className="text-sm text-[#69716D]">
                            Words in selected dictionaries
                        </p>

                        <p className="mt-1 text-3xl font-semibold text-[#1F6F5C]">
                            {dictionaries.length
                                ? totalWords.toLocaleString()
                                : "—"}
                        </p>
                    </div>

                    <div className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                        <p className="text-sm text-[#69716D]">
                            Active filters
                        </p>

                        <p className="mt-1 text-3xl font-semibold text-[#1F6F5C]">
                            {activeFilterCount}
                        </p>
                    </div>
                </section>

                <section className="mb-6 rounded-2xl border border-[#E3DFD3] bg-white p-5 sm:p-6">
                    <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-lg font-semibold text-[#1B1F23]">
                                Advanced search
                            </h2>

                            <p className="mt-1 text-sm text-[#69716D]">
                                Search by word or translation, then narrow the results.
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={clearFilters}
                            className="text-sm font-semibold text-[#1F6F5C] hover:underline"
                        >
                            Clear all
                        </button>
                    </div>

                    <label
                        htmlFor="word-search"
                        className="mb-2 block text-sm font-medium text-[#4A4F55]"
                    >
                        {reverse
                            ? "Search by translation"
                            : "Search word"}
                    </label>

                    <input
                        id="word-search"
                        type="search"
                        value={search}
                        onChange={(event) =>
                            setSearch(event.target.value)
                        }
                        placeholder={
                            reverse
                                ? "Type a translation..."
                                : "Type a word..."
                        }
                        className="h-12 w-full rounded-xl border border-[#CFCABA] bg-white px-4 text-[#1B1F23] outline-none focus:border-[#1F6F5C] focus:ring-2 focus:ring-[#1F6F5C]/10"
                    />

                    <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                        {/* Dictionary */}
                        <label className="text-sm font-medium text-[#4A4F55]">
                            Dictionary

                            <select
                                value={selectedDictionaryOption}
                                onChange={(event) =>
                                    handleDictionaryChange(event.target.value)
                                }
                                className="mt-2 h-11 w-full rounded-xl border border-[#CFCABA] bg-white px-3 text-[#1B1F23]"
                            >
                                <option value="all">
                                    All dictionaries (word search)
                                </option>

                                {dictionaries.map((dictionary) => {
                                    const source =
                                        dictionary.source_language?.title ??
                                        dictionary.source_language?.short_code ??
                                        "Source";

                                    const target =
                                        dictionary.target_language?.title ??
                                        dictionary.target_language?.short_code ??
                                        "Target";

                                    const hasLanguages =
                                        Boolean(dictionary.source_language) &&
                                        Boolean(dictionary.target_language);

                                    return (
                                        <optgroup
                                            key={dictionary.id}
                                            label={dictionary.title}
                                        >
                                            <option
                                                value={`${dictionary.id}:forward`}
                                            >
                                                {hasLanguages
                                                    ? `${source} → ${target}`
                                                    : `${dictionary.title} (word search)`}
                                            </option>

                                            <option
                                                value={`${dictionary.id}:reverse`}
                                            >
                                                {hasLanguages
                                                    ? `${target} → ${source}`
                                                    : `${dictionary.title} (translation search)`}
                                            </option>
                                        </optgroup>
                                    );
                                })}
                            </select>
                        </label>

                        {/* CEFR */}
                        <label className="text-sm font-medium text-[#4A4F55]">
                            CEFR level

                            <select
                                value={level}
                                onChange={(event) =>
                                    setLevel(event.target.value)
                                }
                                className="mt-2 h-11 w-full rounded-xl border border-[#CFCABA] bg-white px-3 text-[#1B1F23]"
                            >
                                <option value="">All levels</option>

                                {LEVELS.map((item) => (
                                    <option key={item} value={item}>
                                        {item.toUpperCase()}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {/* Part of Speech */}
                        <label className="text-sm font-medium text-[#4A4F55]">
                            Part of speech

                            <select
                                value={pos}
                                onChange={(event) =>
                                    setPos(event.target.value)
                                }
                                disabled={
                                    Boolean(dictionaryId) &&
                                    !selectedLanguageId
                                }
                                className="mt-2 h-11 w-full rounded-xl border border-[#CFCABA] bg-white px-3 text-[#1B1F23] disabled:cursor-not-allowed disabled:bg-gray-100"
                            >
                                <option value="">
                                    All parts of speech
                                </option>

                                {filteredPartsOfSpeech.map((item) => (
                                    <option
                                        key={item.id}
                                        value={item.title}
                                    >
                                        {item.title}
                                    </option>
                                ))}
                            </select>
                        </label>

                        {/* Sort */}
                        <label className="text-sm font-medium text-[#4A4F55]">
                            Sort by

                            <select
                                value={sort}
                                onChange={(event) =>
                                    setSort(event.target.value)
                                }
                                className="mt-2 h-11 w-full rounded-xl border border-[#CFCABA] bg-white px-3 text-[#1B1F23]"
                            >
                                <option value="alphabetical">A–Z</option>
                                <option value="reverse">Z–A</option>
                                <option value="newest">Recently added</option>
                                <option value="oldest">Oldest first</option>
                            </select>
                        </label>
                    </div>
                </section>

                {/* Recent searches */}
                {history.length > 0 && (
                    <section className="mb-6 rounded-2xl border border-[#E3DFD3] bg-white p-5">
                        <div className="mb-3 flex items-center justify-between gap-3">
                            <h2 className="font-semibold text-[#1B1F23]">
                                Recent searches
                            </h2>

                            <button
                                type="button"
                                onClick={() => {
                                    localStorage.removeItem(HISTORY_KEY);
                                    setHistory([]);
                                }}
                                className="text-sm text-[#1F6F5C] hover:underline"
                            >
                                Clear history
                            </button>
                        </div>

                        <div className="flex flex-wrap gap-2">
                            {history.map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    onClick={() => setSearch(item)}
                                    className="rounded-full border border-[#D9D4C8] px-3 py-1.5 text-sm text-[#4A4F55] hover:border-[#1F6F5C]"
                                >
                                    {item}
                                </button>
                            ))}
                        </div>
                    </section>
                )}

                {/* Search results */}
                <div className="mb-3 flex items-center justify-between gap-3">
                    <h2 className="font-semibold text-[#1B1F23]">
                        Search results
                    </h2>

                    <span className="text-sm text-[#69716D]">
                        {found.loading
                            ? "Loading…"
                            : `${found.items.length} words shown`}
                    </span>
                </div>

                <div className="grid grid-cols-1 gap-3">
                    {found.items.map((word) => {
                        const translation =
                            word.translations[0]?.value ??
                            word.meanings[0]?.translations[0]?.value;

                        const cefr = word.meanings.find(
                            (meaning) => meaning.cefr_level
                        )?.cefr_level;

                        const status: LearningStatus =
                            word.userWordProgresses?.[0]?.status ?? "new";

                        const currentStatus = statusConfig[status];

                        return (
                            <button
                                key={word.id}
                                type="button"
                                onClick={() =>
                                    navigate(`${base}/words/${word.id}`)
                                }
                                className="w-full rounded-2xl border border-[#E3DFD3] bg-white p-5 text-left transition hover:border-[#1F6F5C] hover:shadow-sm"
                            >
                                <div className="flex items-start justify-between gap-4">
                                    <div className="min-w-0">
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h3 className="text-xl font-semibold text-[#1B1F23]">
                                                {word.value}
                                            </h3>

                                            {word.part_of_speech && (
                                                <span className="rounded-full bg-[#F0F3EF] px-2.5 py-1 text-xs text-[#426357]">
                                                    {word.part_of_speech.short_title ||
                                                        word.part_of_speech.title}
                                                </span>
                                            )}

                                            {cefr && (
                                                <span className="rounded-full bg-[#F5F0E5] px-2.5 py-1 text-xs font-medium text-[#80652F]">
                                                    {cefr.toUpperCase()}
                                                </span>
                                            )}

                                            <span
                                                className={`rounded-full px-2.5 py-1 text-xs font-semibold ${currentStatus.className}`}
                                            >
                                                {currentStatus.label}
                                            </span>
                                        </div>

                                        {translation && (
                                            <p className="mt-2 text-sm text-[#69716D]">
                                                {translation}
                                            </p>
                                        )}

                                        {word.pronunciations?.[0] && (
                                            <p className="mt-1 text-sm text-[#4A4F55]">
                                                /{word.pronunciations[0].value.replace(/^\/|\/$/g, "")}/
                                            </p>
                                        )}
                                    </div>

                                    <span
                                        className="text-xl text-[#1F6F5C]"
                                        aria-hidden="true"
                                    >
                                        →
                                    </span>
                                </div>
                            </button>
                        );
                    })}
                </div>

                {metadataError && (
                    <p
                        role="alert"
                        className="mt-5 rounded-xl bg-red-50 p-4 text-red-700"
                    >
                        Could not load dictionary filters.
                    </p>
                )}

                {found.error && (
                    <p
                        role="alert"
                        className="mt-5 rounded-xl bg-red-50 p-4 text-red-700"
                    >
                        Could not load words. Please try again.
                    </p>
                )}

                {!found.loading &&
                    !found.error &&
                    found.items.length === 0 && (
                        <p className="mt-5 rounded-xl border border-dashed border-[#CFCABA] p-8 text-center text-[#69716D]">
                            No words found. Try another search term or change your filters.
                        </p>
                    )}

                {found.hasMore && (
                    <button
                        type="button"
                        onClick={found.more}
                        disabled={found.loading}
                        className="mt-5 w-full rounded-full border border-[#CFCABA] py-3 font-semibold text-[#1F6F5C] hover:bg-white disabled:opacity-50"
                    >
                        Show more
                    </button>
                )}
            </main>
        </div>
    );
}
