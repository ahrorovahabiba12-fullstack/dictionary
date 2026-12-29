import { useEffect, useState } from "react";
import axiosClient from "../api/axios";

const box = "w-full rounded-xl border border-[#CFCABA] bg-white px-3 py-2.5 text-[#1B1F23] outline-none focus:border-[#1F6F5C]";

// /languages kabi javoblar ba'zan to'g'ridan-to'g'ri massiv, ba'zan { data: [] } ko'rinishida keladi
export const listOf = <T,>(body: unknown): T[] => (Array.isArray(body) ? body : (body as { data?: T[] })?.data ?? []);

export interface ILookup { endpoint: string; label: (item: Record<string, unknown>) => string; }

export const lookups: Record<string, ILookup> = {
    language_id: { endpoint: "/languages", label: (i) => String(i.title) },
    source_language_id: { endpoint: "/languages", label: (i) => String(i.title) },
    target_language_id: { endpoint: "/languages", label: (i) => String(i.title) },
    dictionary_id: { endpoint: "/dictionaries", label: (i) => String(i.title) },
    part_of_speech_id: { endpoint: "/parts-of-speech", label: (i) => String(i.title) }
};

// Kategoriya maydoni qaysi jadvalda turganiga qarab har xil ro'yxatga bog'lanadi
const categoryLookups: Record<string, ILookup> = {
    properties: { endpoint: "/property-categories", label: (i) => String(i.title) },
    pronunciations: { endpoint: "/pronunciation-categories", label: (i) => String(i.title) }
};

export const lookupFor = (name: string, resourceKey: string): ILookup | undefined =>
    name === "category_id" ? categoryLookups[resourceKey] : lookups[name];

// Tanlangan lug'at yoki so'zning manba tili (so'z turkumi va kategoriyalarni shu tilga moslash uchun)
function useSourceLanguage(kind: "dictionary" | "word" | null, id: string) {
    const [languageId, setLanguageId] = useState<number | null>(null);
    useEffect(() => {
        setLanguageId(null);
        if (!kind || !id) return;
        let active = true;
        const findLanguage = (dictionaryId: number) =>
            axiosClient.get("/dictionaries").then((res) => {
                const found = listOf<{ id: number; source_language_id: number }>(res.data).find((d) => d.id === dictionaryId);
                if (active && found) setLanguageId(found.source_language_id);
            });
        const job = kind === "dictionary"
            ? findLanguage(Number(id))
            : axiosClient.get(`/words/${id}`).then((res) => findLanguage(res.data.data.dictionary_id));
        job.catch(() => null);
        return () => { active = false; };
    }, [kind, id]);
    return languageId;
}

export function LookupSelect({ lookup, value, onChange, languageId }: { lookup: ILookup; value: string; onChange: (value: string) => void; languageId?: number | null }) {
    const [items, setItems] = useState<Record<string, unknown>[]>([]);
    const [languages, setLanguages] = useState<Record<number, string>>({});

    useEffect(() => {
        axiosClient.get(lookup.endpoint).then((res) => setItems(listOf(res.data))).catch(() => setItems([]));
        axiosClient.get("/languages").then((res) => setLanguages(Object.fromEntries(listOf<{ id: number; title: string }>(res.data).map((l) => [l.id, l.title])))).catch(() => null);
    }, [lookup.endpoint]);

    // Bir tilning ichida qolish: arabcha so'zga inglizcha turkum chiqmaydi
    const shown = languageId ? items.filter((item) => item.language_id === languageId) : items;

    // Variant bitta bo'lsa, o'zi tanlanadi
    useEffect(() => {
        if (!value && shown.length === 1) onChange(String(shown[0].id));
    }, [shown.length, value, onChange]);

    // Bir xil nom turli tillarda bo'lishi mumkin (Noun), shuning uchun til yoziladi
    const label = (item: Record<string, unknown>) => {
        const language = typeof item.language_id === "number" ? languages[item.language_id] : "";
        return language ? `${lookup.label(item)} (${language})` : lookup.label(item);
    };

    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={box}>
            <option value="">Select</option>
            {shown.map((item) => <option key={String(item.id)} value={String(item.id)}>{label(item)}</option>)}
        </select>
    );
}

// So'z turkumi lug'atning manba tiliga, kategoriya so'zning tiliga moslanadi
export function FieldLookup({ name, resourceKey, form, onChange }: { name: string; resourceKey: string; form: Record<string, unknown>; onChange: (value: string) => void }) {
    const lookup = lookupFor(name, resourceKey);
    const dependsOn = name === "part_of_speech_id" ? ({ kind: "dictionary", id: String(form.dictionary_id ?? "") } as const)
        : name === "category_id" && resourceKey === "pronunciations" ? ({ kind: "word", id: String(form.word_id ?? "") } as const)
        : { kind: null, id: "" } as const;
    const languageId = useSourceLanguage(dependsOn.kind, dependsOn.id);

    if (!lookup) return null;
    if (dependsOn.kind && !dependsOn.id) {
        return <p className="rounded-xl border border-dashed border-[#CFCABA] px-3 py-2.5 text-sm text-[#4A4F55]">{dependsOn.kind === "word" ? "Choose a word first" : "Choose a dictionary first"}</p>;
    }
    return <LookupSelect key={`${name}-${languageId ?? "all"}`} lookup={lookup} value={String(form[name] ?? "")} onChange={onChange} languageId={languageId} />;
}

// Minglab so'z bo'lishi mumkin, shuning uchun ro'yxat emas, qidiruv
export function WordPicker({ value, onChange }: { value: string; onChange: (value: string) => void }) {
    const [query, setQuery] = useState("");
    const [results, setResults] = useState<{ id: number; value: string }[]>([]);
    const [chosen, setChosen] = useState("");

    useEffect(() => {
        if (!value) { setChosen(""); return; }
        axiosClient.get(`/words/${value}`).then((res) => setChosen(res.data.data.value)).catch(() => setChosen(`#${value}`));
    }, [value]);

    useEffect(() => {
        setResults([]);
        if (!query.trim()) return;
        let active = true;
        const timer = setTimeout(() => {
            axiosClient.get("/words/search", { params: { q: query } }).then((res) => active && setResults(res.data.data)).catch(() => null);
        }, 300);
        return () => { active = false; clearTimeout(timer); };
    }, [query]);

    if (value) {
        return (
            <div className={`${box} flex items-center justify-between`}>
                <span>{chosen || "…"}</span>
                <button type="button" onClick={() => { onChange(""); setQuery(""); }} className="text-sm text-[#1F6F5C]">Change</button>
            </div>
        );
    }

    return (
        <div>
            <input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Type the first letters of a word" className={box} />
            {results.slice(0, 8).map((w) => (
                <button type="button" key={w.id} onClick={() => onChange(String(w.id))} className="block w-full border-b border-[#E3DFD3] px-3 py-2 text-left text-[#1B1F23] hover:bg-[#EFE9DC]">{w.value}</button>
            ))}
        </div>
    );
}

// Tanlangan so'zning ma'nolari; so'z bo'lmasa avval so'z tanlanadi
export function MeaningSelect({ wordId, value, onChange }: { wordId: string; value: string; onChange: (value: string) => void }) {
    const [meanings, setMeanings] = useState<{ id: number; value: string }[]>([]);
    useEffect(() => {
        setMeanings([]);
        if (!wordId) return;
        axiosClient.get(`/words/${wordId}`).then((res) => setMeanings(res.data.data.meanings ?? [])).catch(() => null);
    }, [wordId]);

    if (!wordId) return <p className="rounded-xl border border-dashed border-[#CFCABA] px-3 py-2.5 text-sm text-[#4A4F55]">Choose a word first</p>;
    return (
        <select value={value} onChange={(e) => onChange(e.target.value)} className={box}>
            <option value="">Select meaning</option>
            {meanings.map((m) => <option key={m.id} value={m.id}>{m.value.slice(0, 80)}</option>)}
        </select>
    );
}
