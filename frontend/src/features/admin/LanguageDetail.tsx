import { useEffect, useState } from "react";
import axiosClient from "../api/axios";
import { listOf } from "./Lookup";

interface Language {
    id: number;
    title: string;
    native_title: string;
    short_code: string;
    is_rtl: boolean;
}

interface RelatedItem {
    id: number;
    title?: string;
    value?: string;
    source_language_id?: number;
    target_language_id?: number;
    language_id?: number;
}

const relatedSections = [
    { key: "parts-of-speech", resource: "parts-of-speech", label: "Parts of speech", field: "language_id" },
    { key: "pronunciation-categories", resource: "pronunciation-categories", label: "Pronunciation types", field: "language_id" },
    { key: "property-categories", resource: "property-categories", label: "Property categories", field: "language_id" },
    { key: "source-dictionaries", resource: "dictionaries", label: "Source dictionaries", field: "source_language_id" },
    { key: "target-dictionaries", resource: "dictionaries", label: "Target dictionaries", field: "target_language_id" },
];

export default function LanguageDetail({
    languageId,
    onBack,
    onOpenSection,
}: {
    languageId: number;
    onBack: () => void;
    onOpenSection: (resource: string, field: string, value: string) => void;
}) {
    const [language, setLanguage] = useState<Language | null>(null);
    const [counts, setCounts] = useState<Record<string, number>>({});
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;
        Promise.all([
            axiosClient.get(`/languages/${languageId}`),
            axiosClient.get("/parts-of-speech"),
            axiosClient.get("/pronunciation-categories"),
            axiosClient.get("/property-categories"),
            axiosClient.get("/dictionaries"),
        ]).then(([languageRes, partsRes, pronunciationRes, propertiesRes, dictionariesRes]) => {
            if (!active) return;
            const languageData = languageRes.data?.data ?? languageRes.data;
            setLanguage(languageData);
            const parts = listOf<RelatedItem>(partsRes.data);
            const pronunciations = listOf<RelatedItem>(pronunciationRes.data);
            const properties = listOf<RelatedItem>(propertiesRes.data);
            const dictionaries = listOf<RelatedItem>(dictionariesRes.data);
            setCounts({
                "parts-of-speech": parts.filter((item) => item.language_id === languageId).length,
                "pronunciation-categories": pronunciations.filter((item) => item.language_id === languageId).length,
                "property-categories": properties.filter((item) => item.language_id === languageId).length,
                "source-dictionaries": dictionaries.filter((item) => item.source_language_id === languageId).length,
                "target-dictionaries": dictionaries.filter((item) => item.target_language_id === languageId).length,
            });
        }).catch((err) => {
            if (active) setError(err.response?.data?.message || "Language details could not be loaded.");
        });
        return () => { active = false; };
    }, [languageId]);

    return (
        <section>
            <button type="button" onClick={onBack} className="mb-5 text-sm font-semibold text-[#1F6F5C]">← Back to Languages</button>
            {error && <p className="mb-4 rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            <div className="rounded-2xl border border-[#E3DFD3] bg-white p-6">
                <p className="text-sm font-medium text-[#1F6F5C]">LANGUAGE DETAILS</p>
                <h2 className="mt-1 text-3xl font-semibold text-[#1B1F23]">{language?.title ?? "Loading..."}</h2>
                {language && <p className="mt-2 text-sm text-[#4A4F55]">{language.native_title} · {language.short_code} · {language.is_rtl ? "Right to left" : "Left to right"}</p>}
            </div>
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                {relatedSections.map((section) => (
                    <button
                        key={section.key}
                        type="button"
                        onClick={() => onOpenSection(section.resource, section.field, String(languageId))}
                        className="rounded-2xl border border-[#E3DFD3] bg-white p-5 text-left transition hover:border-[#1F6F5C] hover:shadow-sm"
                    >
                        <p className="font-semibold text-[#1B1F23]">{section.label}</p>
                        <p className="mt-2 text-sm text-[#6F716D]">{counts[section.key] ?? "—"} records</p>
                        <p className="mt-4 text-sm font-semibold text-[#1F6F5C]">Open records →</p>
                    </button>
                ))}
            </div>
        </section>
    );
}
