
import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router";
import axiosClient from "../api/axios";
import UserHeader from "../components/UserHeader";

type Dictionary = {
    id: number;
    title: string;
};

type Translation = {
    id: number;
    dictionary_id: number;
    value: string;
    notes?: string | null;
};

type Meaning = {
    id: number;
    value: string;
    short_value?: string | null;
    translations?: Translation[];
    examples?: {
        id: number;
        value: string;
        usage?: string | null;
    }[];
};

type WordData = {
    id: number;
    value: string;
    dictionary_id: number;
    dictionary?: Dictionary;
    translations?: Translation[];
    meanings?: Meaning[];
    part_of_speech?: {
        id: number;
        title: string;
    };
};

type SavedWord = {
    id: number;
    term: string;
    word_id: number | null;
    word?: WordData;
};

type GrammarExplanation = {
    title: string;
    explanation: string;
    rule: string;
    examples: string[];
};

type CheckResult = {
    original: string;
    corrected: string;
    isCorrect: boolean;
    targetWord: string;
    targetWordPreserved?: boolean;
    meaningWarning?: boolean;
    warning?: string | null;
    message: string;
    changes: string[];
    grammarExplanations?: GrammarExplanation[];
};

type SelectedWord = {
    id: number;
    term: string;
    word: WordData;
    source: "my-words" | "dictionary";
    savedId?: number;
};

function highlightChanges(
    original: string,
    corrected: string,
    side: "original" | "corrected"
) {
    const tokenize = (value: string) =>
        value.match(/\s+|[\p{L}\p{N}’'-]+|[^\s]/gu) ?? [];

    const before = tokenize(original);
    const after = tokenize(corrected);

    const dp = Array.from(
        { length: before.length + 1 },
        () => Array<number>(after.length + 1).fill(0)
    );

    for (let i = before.length - 1; i >= 0; i--) {
        for (let j = after.length - 1; j >= 0; j--) {
            dp[i][j] =
                before[i].toLocaleLowerCase() === after[j].toLocaleLowerCase()
                    ? dp[i + 1][j + 1] + 1
                    : Math.max(dp[i + 1][j], dp[i][j + 1]);
        }
    }

    const changed = new Set<number>();
    let i = 0;
    let j = 0;

    while (i < before.length && j < after.length) {
        if (
            before[i].toLocaleLowerCase() ===
            after[j].toLocaleLowerCase()
        ) {
            i++;
            j++;
        } else if (dp[i + 1][j] >= dp[i][j + 1]) {
            if (side === "original") changed.add(i);
            i++;
        } else {
            if (side === "corrected") changed.add(j);
            j++;
        }
    }

    while (i < before.length) {
        if (side === "original") changed.add(i);
        i++;
    }

    while (j < after.length) {
        if (side === "corrected") changed.add(j);
        j++;
    }

    const tokens = side === "original" ? before : after;

    return tokens.map((token, index) =>
        changed.has(index) && !/^\s+$/u.test(token) ? (
            <mark
                key={`${side}-${index}`}
                className={
                    side === "original"
                        ? "rounded bg-red-200 px-0.5 text-red-900"
                        : "rounded bg-emerald-200 px-0.5 text-emerald-950"
                }
            >
                {token}
            </mark>
        ) : (
            <span key={`${side}-${index}`}>{token}</span>
        )
    );
}

export default function WritingPractice() {
    const [searchParams] = useSearchParams();

    const initialWordId = searchParams.get("wordId") ?? "";
    const initialDictionaryId = searchParams.get("dictionaryId") ?? "";

    const [savedWords, setSavedWords] = useState<SavedWord[]>([]);
    const [dictionaries, setDictionaries] = useState<Dictionary[]>([]);

    const [mode, setMode] = useState<"my-words" | "dictionary">(
        initialWordId ? "my-words" : "my-words"
    );

    const [selectedDictionaryId, setSelectedDictionaryId] =
        useState(initialDictionaryId);

    const [selectedWord, setSelectedWord] =
        useState<SelectedWord | null>(null);

    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<WordData[]>([]);
    const [searchLoading, setSearchLoading] = useState(false);
    const [searchError, setSearchError] = useState("");

    const [sentence, setSentence] = useState("");
    const [result, setResult] = useState<CheckResult | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState("");

    // Load saved words and dictionaries
    useEffect(() => {
        let active = true;

        const loadData = async () => {
            try {
                const [notebookResponse, dictionariesResponse] =
                    await Promise.all([
                        axiosClient.get("/notebook"),
                        axiosClient.get("/dictionaries"),
                    ]);

                if (!active) return;

                const notebookData = notebookResponse.data?.data ??
                    notebookResponse.data;

                const dictionaryData = dictionariesResponse.data?.data ??
                    dictionariesResponse.data;

                const items: SavedWord[] = Array.isArray(notebookData)
                    ? notebookData
                    : [];

                const dictionaryItems: Dictionary[] =
                    Array.isArray(dictionaryData) ? dictionaryData : [];

                setSavedWords(items);
                setDictionaries(dictionaryItems);

                if (!selectedDictionaryId && dictionaryItems.length > 0) {
                    setSelectedDictionaryId(
                        initialDictionaryId ||
                        String(dictionaryItems[0].id)
                    );
                }

                if (initialWordId) {
                    let requestedWord = items.find(
                        (item) =>
                            String(item.word_id ?? item.word?.id) ===
                            initialWordId
                    );

                    if (!requestedWord) {
                        const response = await axiosClient.get(
                            `/writing-practice/word/${initialWordId}`
                        );

                        const word: WordData =
                            response.data?.data ?? response.data;

                        if (!active) return;

                        setSelectedWord({
                            id: word.id,
                            term: word.value,
                            word,
                            source: "dictionary",
                        });

                        setMode("dictionary");
                        setSelectedDictionaryId(
                            String(word.dictionary_id)
                        );
                        return;
                    }

                    if (requestedWord.word) {
                        setSelectedWord({
                            id: requestedWord.word.id,
                            term: requestedWord.term,
                            word: requestedWord.word,
                            source: "my-words",
                            savedId: requestedWord.id,
                        });

                        setSelectedDictionaryId(
                            String(requestedWord.word.dictionary_id)
                        );
                    }
                } else if (items.length > 0 && items[0].word) {
                    setSelectedWord({
                        id: items[0].word.id,
                        term: items[0].term,
                        word: items[0].word,
                        source: "my-words",
                        savedId: items[0].id,
                    });
                }
            } catch {
                if (active) {
                    setError("Ma'lumotlarni yuklab bo'lmadi.");
                }
            }
        };

        loadData();

        return () => {
            active = false;
        };
    }, [initialWordId, initialDictionaryId]);

    // Search all dictionary words
    useEffect(() => {
        if (mode !== "dictionary") return;

        const query = searchQuery.trim();

        if (query.length < 2) {
            setSearchResults([]);
            setSearchError("");
            setSearchLoading(false);
            return;
        }

        let active = true;

        const timer = window.setTimeout(async () => {
            setSearchLoading(true);
            setSearchError("");

            try {
                const params: Record<string, string | number> = {
                    q: query,
                    page: 1,
                    sort: "alphabetical",
                };

                if (selectedDictionaryId) {
                    params.dictionary = Number(selectedDictionaryId);
                }

                const response = await axiosClient.get("/words/search", {
                    params,
                });

                if (!active) return;

                const data = response.data?.data ?? response.data;

                setSearchResults(Array.isArray(data) ? data : []);
            } catch {
                if (active) {
                    setSearchError("Lug'atdan qidirishda xatolik yuz berdi.");
                    setSearchResults([]);
                }
            } finally {
                if (active) setSearchLoading(false);
            }
        }, 350);

        return () => {
            active = false;
            window.clearTimeout(timer);
        };
    }, [searchQuery, selectedDictionaryId, mode]);

    const savedWordsInDictionary = useMemo(() => {
        return savedWords.filter(
            (item) =>
                item.word &&
                String(item.word.dictionary_id) === selectedDictionaryId
        );
    }, [savedWords, selectedDictionaryId]);

    const dictionaryTranslations = useMemo(() => {
        if (!selectedWord?.word) return [];

        const dictionaryId = selectedWord.word.dictionary_id;

        const direct = (
            selectedWord.word.translations ?? []
        ).filter((item) => item.dictionary_id === dictionaryId);

        const fromMeanings = (
            selectedWord.word.meanings ?? []
        ).flatMap((meaning) =>
            (meaning.translations ?? []).filter(
                (item) => item.dictionary_id === dictionaryId
            )
        );

        const all = [...direct, ...fromMeanings];

        return [...new Map(all.map((item) => [item.id, item])).values()];
    }, [selectedWord]);

    const selectSavedWord = (item: SavedWord) => {
        if (!item.word) return;

        setSelectedWord({
            id: item.word.id,
            term: item.term,
            word: item.word,
            source: "my-words",
            savedId: item.id,
        });

        setResult(null);
        setSentence("");
        setError("");
    };

    const selectDictionaryWord = (word: WordData) => {
        setSelectedWord({
            id: word.id,
            term: word.value,
            word,
            source: "dictionary",
        });

        setSelectedDictionaryId(String(word.dictionary_id));
        setResult(null);
        setSentence("");
        setError("");
        setSearchQuery("");
        setSearchResults([]);
    };

    const checkSentence = async () => {
        setError("");
        setResult(null);

        if (!selectedWord) {
            setError("Avval lug'atdan yoki My Words'dan so'z tanlang.");
            return;
        }

        if (!sentence.trim()) {
            setError("Iltimos, jumla yozing.");
            return;
        }

        setLoading(true);

        try {
            const response = await axiosClient.post(
                "/writing-practice/check",
                {
                    sentence: sentence.trim(),
                    targetWord: selectedWord.term,
                }
            );

            setResult(response.data?.data ?? response.data);
        } catch (err: any) {
            const message = err?.response?.data?.message;

            setError(
                typeof message === "string"
                    ? message
                    : "Jumlani tekshirib bo'lmadi. AI servis ishlayotganini tekshiring."
            );
        } finally {
            setLoading(false);
        }
    };

    return (
        <main className="min-h-screen bg-[#F6F4EE] px-5 pb-28 pt-[104px]">
            <UserHeader />

            <div className="mx-auto max-w-4xl">
                <div className="mb-8">
                    <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[#1F6F5C]">
                        Learn by creating
                    </p>

                    <h1 className="mt-2 text-4xl font-semibold text-[#1B1F23]">
                        Writing Practice
                    </h1>

                    <p className="mt-3 max-w-2xl text-[#62665F]">
                        O'rgangan so'zingizni o'z jumlangizda ishlating.
                        AI grammatik xatolarni tekshiradi va nima uchun
                        xato ekanini tushuntiradi.
                    </p>
                </div>

                <section className="rounded-3xl border border-[#E3DFD3] bg-white p-6 shadow-sm md:p-8">
                    <h2 className="text-lg font-semibold text-[#30352F]">
                        Choose your vocabulary source
                    </h2>

                    <div className="mt-4 grid grid-cols-2 gap-3">
                        <button
                            type="button"
                            onClick={() => {
                                setMode("my-words");
                                setResult(null);
                                setSearchError("");
                            }}
                            className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${mode === "my-words"
                                    ? "border-[#1F6F5C] bg-[#EAF3ED] text-[#1F6F5C]"
                                    : "border-[#D9D5C9] text-[#62665F] hover:bg-[#F8F7F3]"
                                }`}
                        >
                            My Words
                        </button>

                        <button
                            type="button"
                            onClick={() => {
                                setMode("dictionary");
                                setResult(null);
                            }}
                            className={`rounded-xl border px-4 py-3 text-sm font-semibold transition ${mode === "dictionary"
                                    ? "border-[#1F6F5C] bg-[#EAF3ED] text-[#1F6F5C]"
                                    : "border-[#D9D5C9] text-[#62665F] hover:bg-[#F8F7F3]"
                                }`}
                        >
                            Search Dictionary
                        </button>
                    </div>

                    <label
                        className="mt-6 block text-sm font-semibold text-[#30352F]"
                        htmlFor="writing-dictionary"
                    >
                        Choose dictionary
                    </label>

                    <select
                        id="writing-dictionary"
                        value={selectedDictionaryId}
                        onChange={(e) => {
                            setSelectedDictionaryId(e.target.value);
                            setSelectedWord(null);
                            setResult(null);
                            setSentence("");
                            setSearchResults([]);
                        }}
                        className="mt-2 w-full rounded-xl border border-[#D9D5C9] bg-white px-4 py-3 text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                    >
                        <option value="">All dictionaries</option>

                        {dictionaries.map((dictionary) => (
                            <option
                                key={dictionary.id}
                                value={dictionary.id}
                            >
                                {dictionary.title}
                            </option>
                        ))}
                    </select>

                    {mode === "my-words" && (
                        <>
                            <label
                                className="mt-5 block text-sm font-semibold text-[#30352F]"
                                htmlFor="writing-word"
                            >
                                Choose a saved word
                            </label>

                            <select
                                id="writing-word"
                                value={
                                    selectedWord?.source === "my-words"
                                        ? String(selectedWord.savedId)
                                        : ""
                                }
                                onChange={(e) => {
                                    const item = savedWordsInDictionary.find(
                                        (word) =>
                                            String(word.id) === e.target.value
                                    );

                                    if (item) selectSavedWord(item);
                                }}
                                className="mt-2 w-full rounded-xl border border-[#D9D5C9] bg-white px-4 py-3 text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                            >
                                <option value="">Select a word</option>

                                {savedWordsInDictionary.map((item) => (
                                    <option key={item.id} value={item.id}>
                                        {item.term}
                                    </option>
                                ))}
                            </select>

                            {savedWordsInDictionary.length === 0 && (
                                <p className="mt-2 text-sm text-[#85877F]">
                                    Bu lug'atda My Words ichida saqlangan
                                    so'zlar topilmadi.
                                </p>
                            )}
                        </>
                    )}

                    {mode === "dictionary" && (
                        <div className="mt-5">
                            <label
                                className="block text-sm font-semibold text-[#30352F]"
                                htmlFor="dictionary-search"
                            >
                                Search all dictionary words
                            </label>

                            <input
                                id="dictionary-search"
                                type="text"
                                value={searchQuery}
                                onChange={(e) =>
                                    setSearchQuery(e.target.value)
                                }
                                placeholder="Type a word, e.g. achieve..."
                                className="mt-2 w-full rounded-xl border border-[#D9D5C9] bg-white px-4 py-3 text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                            />

                            <p className="mt-2 text-xs text-[#85877F]">
                                Kamida 2 ta harf kiriting. Natijalar
                                lug'atdan avtomatik qidiriladi.
                            </p>

                            {searchLoading && (
                                <p className="mt-3 text-sm text-[#62665F]">
                                    Searching dictionary...
                                </p>
                            )}

                            {searchError && (
                                <p className="mt-3 text-sm text-red-600">
                                    {searchError}
                                </p>
                            )}

                            {!searchLoading &&
                                searchQuery.trim().length >= 2 &&
                                searchResults.length === 0 &&
                                !searchError && (
                                    <p className="mt-3 text-sm text-[#85877F]">
                                        No words found.
                                    </p>
                                )}

                            {searchResults.length > 0 && (
                                <div className="mt-3 max-h-72 space-y-2 overflow-y-auto rounded-xl border border-[#E3DFD3] p-2">
                                    {searchResults.map((word) => (
                                        <button
                                            type="button"
                                            key={word.id}
                                            onClick={() =>
                                                selectDictionaryWord(word)
                                            }
                                            className="w-full rounded-lg border border-transparent px-3 py-3 text-left transition hover:border-[#C9DDD0] hover:bg-[#F2F7F2]"
                                        >
                                            <div className="flex items-center justify-between gap-3">
                                                <span className="font-semibold text-[#1B1F23]">
                                                    {word.value}
                                                </span>

                                                <span className="text-xs text-[#85877F]">
                                                    {word.part_of_speech?.title ?? ""}
                                                </span>
                                            </div>

                                            <p className="mt-1 text-sm text-[#62665F]">
                                                {word.dictionary?.title ?? ""}
                                            </p>

                                            <p className="mt-1 text-sm text-[#315B4B]">
                                                {(word.translations ?? [])
                                                    .map((item) => item.value)
                                                    .slice(0, 3)
                                                    .join(" · ") ||
                                                    (word.meanings ?? [])
                                                        .map((item) => item.value)
                                                        .slice(0, 2)
                                                        .join(" · ")}
                                            </p>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    )}

                    {selectedWord && (
                        <div className="mt-5 rounded-2xl bg-[#F4F7F3] p-4">
                            <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="text-xs font-semibold uppercase tracking-wide text-[#1F6F5C]">
                                    {selectedWord.word.dictionary?.title ??
                                        "Selected dictionary"}
                                    {" · "}
                                    Word meaning
                                </p>

                                <span className="rounded-full bg-white px-3 py-1 text-xs font-medium text-[#315B4B]">
                                    {selectedWord.source === "my-words"
                                        ? "My Words"
                                        : "Dictionary"}
                                </span>
                            </div>

                            <h3 className="mt-2 text-xl font-semibold text-[#1B1F23]">
                                {selectedWord.term}
                            </h3>

                            {dictionaryTranslations.length > 0 ? (
                                <div className="mt-3 flex flex-wrap gap-2">
                                    {dictionaryTranslations.map((item) => (
                                        <span
                                            key={item.id}
                                            title={item.notes ?? ""}
                                            className="rounded-full bg-white px-3 py-1.5 text-sm font-medium text-[#315B4B]"
                                        >
                                            {item.value}
                                        </span>
                                    ))}
                                </div>
                            ) : (
                                <p className="mt-2 text-sm text-[#69716D]">
                                    Bu lug'atda ushbu so'z uchun tarjima
                                    kiritilmagan.
                                </p>
                            )}

                            {(selectedWord.word.meanings ?? []).map(
                                (meaning) => (
                                    <div
                                        key={meaning.id}
                                        className="mt-3"
                                    >
                                        <p className="text-sm text-[#30352F]">
                                            {meaning.value}
                                        </p>

                                        {(meaning.examples ?? [])
                                            .slice(0, 2)
                                            .map((example) => (
                                                <p
                                                    key={example.id}
                                                    className="mt-1 text-sm italic text-[#69716D]"
                                                >
                                                    {example.value}
                                                </p>
                                            ))}
                                    </div>
                                )
                            )}
                        </div>
                    )}

                    <label
                        className="mt-7 block text-sm font-semibold text-[#30352F]"
                        htmlFor="writing-sentence"
                    >
                        Write your sentence
                    </label>

                    <textarea
                        id="writing-sentence"
                        value={sentence}
                        onChange={(e) => {
                            setSentence(e.target.value);
                            setResult(null);
                        }}
                        rows={5}
                        maxLength={500}
                        placeholder={
                            selectedWord
                                ? `Write a sentence with "${selectedWord.term}"...`
                                : "Choose a word first..."
                        }
                        className="mt-2 w-full resize-y rounded-xl border border-[#D9D5C9] bg-[#FCFBF8] px-4 py-3 text-[#1B1F23] outline-none placeholder:text-[#9A9A91] focus:border-[#1F6F5C]"
                    />

                    <div className="mt-2 flex items-center justify-between text-xs text-[#85877F]">
                        <span>
                            Use the selected word in your own sentence.
                        </span>
                        <span>{sentence.length}/500</span>
                    </div>

                    {error && (
                        <p
                            role="alert"
                            className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-700"
                        >
                            {error}
                        </p>
                    )}

                    <button
                        type="button"
                        onClick={checkSentence}
                        disabled={
                            loading || !selectedWord || !sentence.trim()
                        }
                        className="mt-6 rounded-full bg-[#1F6F5C] px-7 py-3 font-semibold text-white transition hover:bg-[#185747] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {loading ? "Checking..." : "Check my sentence"}
                    </button>
                </section>

                {result && (
                    <section className="mt-6 rounded-3xl border border-[#E3DFD3] bg-white p-6 md:p-8">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <h2 className="text-2xl font-semibold text-[#1B1F23]">
                                Your result
                            </h2>

                            <span
                                className={`rounded-full px-3 py-1 text-sm font-semibold ${result.isCorrect
                                        ? "bg-[#E7F3EC] text-[#1F6F5C]"
                                        : "bg-[#FFF0E8] text-[#A34D26]"
                                    }`}
                            >
                                {result.isCorrect
                                    ? "Good job"
                                    : "Needs a correction"}
                            </span>
                        </div>

                        <div className="mt-5 grid gap-4 md:grid-cols-2">
                            <div className="rounded-2xl bg-[#FFF5F3] p-4">
                                <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
                                    Your sentence
                                </p>
                                <p className="mt-2 leading-7 text-[#9B3028]">
                                    {highlightChanges(
                                        result.original,
                                        result.corrected,
                                        "original"
                                    )}
                                </p>
                            </div>

                            <div className="rounded-2xl bg-[#EEF6F0] p-4">
                                <p className="text-xs font-semibold uppercase tracking-wide text-[#1F6F5C]">
                                    Suggested sentence
                                </p>
                                <p className="mt-2 leading-7 text-[#205D43]">
                                    {highlightChanges(
                                        result.original,
                                        result.corrected,
                                        "corrected"
                                    )}
                                </p>
                            </div>
                        </div>

                        <p className="mt-5 text-sm leading-6 text-[#4A4F55]">
                            {result.message}
                        </p>

                        {result.meaningWarning && (
                            <p
                                role="status"
                                className="mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm leading-6 text-amber-900"
                            >
                                {result.warning ||
                                    "AI taklifi gap ma'nosini o'zgartirgan bo'lishi mumkin. Taklifni o'zingiz nazarda tutgan ma'no bilan solishtiring."}
                            </p>
                        )}

                        {!!result.grammarExplanations?.length && (
                            <div className="mt-6">
                                <h3 className="text-lg font-semibold text-[#1B1F23]">
                                    Why was it corrected?
                                </h3>

                                <div className="mt-3 space-y-3">
                                    {result.grammarExplanations.map(
                                        (item, index) => (
                                            <article
                                                key={`${item.title}-${index}`}
                                                className="rounded-2xl border border-[#DCE7DE] bg-[#F7FAF7] p-4"
                                            >
                                                <h4 className="font-semibold text-[#1F6F5C]">
                                                    {item.title}
                                                </h4>

                                                <p className="mt-2 text-sm leading-6 text-[#4A4F55]">
                                                    {item.explanation}
                                                </p>

                                                <p className="mt-3 inline-block rounded-lg bg-white px-3 py-2 text-sm font-semibold text-[#315B4B]">
                                                    {item.rule}
                                                </p>

                                                {item.examples.length > 0 && (
                                                    <div className="mt-3">
                                                        <p className="text-xs font-semibold uppercase tracking-wide text-[#69716D]">
                                                            More examples
                                                        </p>

                                                        <ul className="mt-1 list-inside list-disc space-y-1 text-sm text-[#4A4F55]">
                                                            {item.examples.map(
                                                                (example) => (
                                                                    <li key={example}>
                                                                        {example}
                                                                    </li>
                                                                )
                                                            )}
                                                        </ul>
                                                    </div>
                                                )}
                                            </article>
                                        )
                                    )}
                                </div>
                            </div>
                        )}

                        {selectedWord && (
                            <div className="mt-5 rounded-2xl border border-[#E3DFD3] p-4">
                                <p className="text-xs font-semibold uppercase tracking-wide text-[#1F6F5C]">
                                    Vocabulary ·{" "}
                                    {selectedWord.word.dictionary?.title ??
                                        "Selected dictionary"}
                                </p>

                                <p className="mt-1 font-semibold text-[#1B1F23]">
                                    {selectedWord.term}
                                </p>

                                <p className="mt-1 text-sm text-[#4A4F55]">
                                    {dictionaryTranslations
                                        .map((item) => item.value)
                                        .join(" · ") ||
                                        "No translation available in this dictionary."}
                                </p>
                            </div>
                        )}

                        {result.changes.length > 0 && (
                            <div className="mt-4">
                                <p className="text-sm font-semibold text-[#30352F]">
                                    What changed
                                </p>

                                <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-[#62665F]">
                                    {result.changes.map((change, index) => (
                                        <li key={`${index}-${change}`}>
                                            {change}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        )}

                        <button
                            type="button"
                            onClick={() => {
                                setSentence(result.corrected);
                                setResult(null);
                            }}
                            className="mt-6 rounded-full border border-[#1F6F5C] px-5 py-2.5 text-sm font-semibold text-[#1F6F5C] hover:bg-[#F0F7F2]"
                        >
                            Use corrected sentence
                        </button>
                    </section>
                )}
            </div>
        </main>
    );
}
