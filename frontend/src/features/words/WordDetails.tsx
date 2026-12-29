import { useEffect, useState, type ReactNode } from "react";
import { Link, useParams } from "react-router";
import axiosClient from "../api/axios";
import SaveWord from "../notebook/SaveWord";
import UserHeader from "../components/UserHeader";

interface IExample {
    id: number;
    value: string;
    usage?: string;
}

interface IRelationMeaning {
    id: number;
    value: string;
    word?: { id: number; value: string };
}

type LearningStatus = "new" | "learning" | "mastered";

interface IMeaning {
    id: number;
    short_value: string | null;
    value: string;
    notes?: string | null;
    cefr_level?: string | null;
    examples?: IExample[];
    meaningDomains?: { domain: { id: number; title: string } }[];
    meaningProperties?: {
        property: {
            id: number;
            value: string;
            category?: { title: string };
        };
    }[];
    collocations?: {
        id: number;
        value: string;
        notes?: string | null;
    }[];
    translations?: ITranslation[];
    sourceRelations?: {
        relation_type: string;
        target_meaning: IRelationMeaning;
    }[];
    targetRelations?: {
        relation_type: string;
        source_meaning: IRelationMeaning;
    }[];
}

interface IPronunciation {
    id: number;
    value: string;
    audio: string | null;
    category: {
        id: number;
        title: string;
        description?: string;
    };
}

interface IPartOfSpeech {
    id: number;
    title: string;
    short_title: string;
    description?: string;
}

interface IDictionary {
    id: number;
    title: string;
    description?: string;
    source_language_id: number;
    target_language_id: number;
    is_active: boolean;
    word_count: number;
}

interface ITranslation {
    id: number;
    dictionary_id: number;
    meaning_id: number;
    word_id: number;
    value: string;
    notes?: string | null;
    position: number;
}

interface IWord {
    id: number;
    value: string;
    dictionary_id: number;
    part_of_speech_id: number;
    part_of_speech: IPartOfSpeech;
    meanings: IMeaning[];
    pronunciations: IPronunciation[];
    dictionary: IDictionary;
    translations: ITranslation[];

    userWordProgresses?: {
        status: LearningStatus;
    }[];
}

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

const relationLabels: Record<string, string> = {
    synonym: "Synonyms",
    antonym: "Antonyms",
    hypernym: "Broader terms",
    hyponym: "Narrower terms",
    partMeronym: "Part of",
    memberMeronym: "Member of",
    substanceMeronym: "Made of",
    partHolonym: "Contains",
    memberHolonym: "Includes",
    substanceHolonym: "Substance relations",
    troponym: "Manner of",
    causeOf: "Causes",
    entails: "Entails",
    seeAlso: "See also",
};

function Section({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <section className="mb-8">
            <h2 className="mb-4 border-b border-[#E3DFD3] pb-3 text-xl font-semibold text-[#1B1F23]">
                {title}
            </h2>
            {children}
        </section>
    );
}

export default function WordDetails() {
    const { id } = useParams();

    const [word, setWord] = useState<IWord | null>(null);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(true);

    const apiOrigin = new URL(
        axiosClient.defaults.baseURL ?? "http://localhost:3001/api/v1"
    ).origin;

    useEffect(() => {
        const controller = new AbortController();

        setWord(null);
        setError("");
        setLoading(true);

        axiosClient
            .get(`/words/${id}`, {
                signal: controller.signal,
            })
            .then((res) => {
                setWord(res.data.data);
            })
            .catch((err) => {
                if (err.code !== "ERR_CANCELED") {
                    setError(
                        err.response?.data?.message ||
                        "Could not load this word."
                    );
                }
            })
            .finally(() => {
                if (!controller.signal.aborted) {
                    setLoading(false);
                }
            });

        return () => controller.abort();
    }, [id]);

    const getAudioUrl = (audio: string) =>
        `${apiOrigin}/${audio.startsWith("uploads/")
            ? audio
            : `uploads/audio/${audio}`
        }`;

    const status: LearningStatus =
        word?.userWordProgresses?.[0]?.status ?? "new";

    const currentStatus = statusConfig[status];

    const relationGroups = new Map<
        string,
        { id: number; value: string }[]
    >();

    word?.meanings.forEach((meaning) => {
        const relations = [
            ...(meaning.sourceRelations ?? []).map((item) => ({
                type: item.relation_type,
                meaning: item.target_meaning,
            })),
            ...(meaning.targetRelations ?? []).map((item) => ({
                type: item.relation_type,
                meaning: item.source_meaning,
            })),
        ];

        relations.forEach(({ type, meaning: related }) => {
            const label = relationLabels[type] ?? type;
            const list = relationGroups.get(label) ?? [];

            const relatedId = related.word?.id ?? related.id;

            if (!list.some((item) => item.id === relatedId)) {
                list.push({
                    id: relatedId,
                    value: related.word?.value ?? related.value,
                });
            }

            relationGroups.set(label, list);
        });
    });

    return (
        <div className="min-h-screen bg-[#F5F5ED] px-4 pb-10 pt-[104px] sm:px-8">
            <UserHeader />

            {loading && (
                <p className="mx-auto max-w-6xl text-[#4A4F55]">
                    Loading word...
                </p>
            )}

            {error && (
                <p
                    role="alert"
                    className="mx-auto max-w-6xl rounded-xl border border-red-200 bg-red-50 p-4 text-red-700"
                >
                    {error}
                </p>
            )}

            {word && (
                <main className="mx-auto grid max-w-6xl gap-8 lg:grid-cols-3">
                    <div className="min-w-0 lg:col-span-2">
                        <header className="mb-8">
                            <p className="mb-3 text-sm font-medium text-[#4A4F55]">
                                {word.dictionary.title}
                            </p>

                            <div className="flex flex-wrap items-center gap-3">
                                <h1 className="text-5xl font-bold text-[#1B1F23] sm:text-6xl">
                                    {word.value.toLowerCase()}
                                </h1>

                                <span
                                    className={`rounded-full px-3 py-1.5 text-sm font-semibold ${currentStatus.className}`}
                                >
                                    {currentStatus.label}
                                </span>

                                <span className="text-xl italic text-[#4A4F55]">
                                    {word.part_of_speech.title.toLowerCase()}
                                </span>

                                <div className="ml-auto flex flex-wrap gap-2">
                                    {Array.from(
                                        new Set(
                                            word.meanings.flatMap((item) =>
                                                item.cefr_level
                                                    ? [item.cefr_level.toUpperCase()]
                                                    : []
                                            )
                                        )
                                    )
                                        .sort()
                                        .map((level) => (
                                            <span
                                                key={level}
                                                title="CEFR level"
                                                className="rounded-full border border-[#E3DFD3] bg-white px-4 py-2 text-lg font-bold text-[#1F6F5C]"
                                            >
                                                {level}
                                            </span>
                                        ))}
                                </div>
                            </div>

                            <div className="mt-5 flex flex-wrap gap-3">
                                {word.pronunciations.map((item) => (
                                    <div
                                        key={item.id}
                                        className="flex flex-wrap items-center gap-3 rounded-full border border-[#E3DFD3] bg-white px-4 py-3"
                                    >
                                        <span className="font-semibold text-[#1F6F5C]">
                                            {item.category.title}
                                        </span>

                                        <span className="text-[#1B1F23]">
                                            {item.value}
                                        </span>

                                        {item.audio && (
                                            <audio
                                                controls
                                                preload="none"
                                                className="h-8 w-36"
                                            >
                                                <source
                                                    src={getAudioUrl(item.audio)}
                                                />
                                            </audio>
                                        )}
                                    </div>
                                ))}
                            </div>
                        </header>

                        <Section title="Meanings">
                            {word.meanings.length ? (
                                word.meanings.map((meaning, index) => (
                                    <article
                                        key={meaning.id}
                                        className="mb-6 rounded-2xl border border-[#E3DFD3] bg-white p-5"
                                    >
                                        <div className="flex flex-wrap items-center gap-3">
                                            <span className="text-lg font-semibold text-[#1F6F5C]">
                                                {index + 1}
                                            </span>

                                            {meaning.short_value && (
                                                <h3 className="text-lg font-semibold text-[#1B1F23]">
                                                    {meaning.short_value}
                                                </h3>
                                            )}

                                            {meaning.cefr_level && (
                                                <span className="rounded-full bg-[#F5F0E5] px-2.5 py-1 text-xs font-semibold text-[#80652F]">
                                                    {meaning.cefr_level.toUpperCase()}
                                                </span>
                                            )}
                                        </div>

                                        <p className="mt-3 leading-7 text-[#1B1F23]">
                                            {meaning.value}
                                        </p>

                                        {meaning.notes && (
                                            <p className="mt-2 text-sm text-[#69716D]">
                                                {meaning.notes}
                                            </p>
                                        )}

                                        {!!meaning.examples?.length && (
                                            <div className="mt-4">
                                                <h4 className="mb-2 text-sm font-semibold text-[#4A4F55]">
                                                    Examples
                                                </h4>

                                                <ul className="space-y-2">
                                                    {meaning.examples.map((example) => (
                                                        <li
                                                            key={example.id}
                                                            className="border-l-2 border-[#A7C7B8] pl-3"
                                                        >
                                                            <p className="italic text-[#1B1F23]">
                                                                {example.value}
                                                            </p>

                                                            {example.usage && (
                                                                <p className="mt-1 text-xs text-[#69716D]">
                                                                    {example.usage}
                                                                </p>
                                                            )}
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}

                                        {!!meaning.translations?.length && (
                                            <div className="mt-4">
                                                <h4 className="mb-2 text-sm font-semibold text-[#4A4F55]">
                                                    Translations for this meaning
                                                </h4>

                                                <div className="flex flex-wrap gap-2">
                                                    {meaning.translations.map((translation) => (
                                                        <span
                                                            key={translation.id}
                                                            className="rounded-full bg-[#F0F3EF] px-3 py-1.5 text-sm text-[#426357]"
                                                        >
                                                            {translation.value}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {!!meaning.collocations?.length && (
                                            <div className="mt-4">
                                                <h4 className="mb-2 text-sm font-semibold text-[#4A4F55]">
                                                    Collocations
                                                </h4>

                                                <div className="flex flex-wrap gap-2">
                                                    {meaning.collocations.map((item) => (
                                                        <span
                                                            key={item.id}
                                                            title={item.notes ?? ""}
                                                            className="rounded-full border border-[#D9D4C8] px-3 py-1.5 text-sm text-[#4A4F55]"
                                                        >
                                                            {item.value}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {!!meaning.meaningDomains?.length && (
                                            <div className="mt-4">
                                                <h4 className="mb-2 text-sm font-semibold text-[#4A4F55]">
                                                    Domains
                                                </h4>

                                                <div className="flex flex-wrap gap-2">
                                                    {meaning.meaningDomains.map((item) => (
                                                        <span
                                                            key={item.domain.id}
                                                            className="rounded-full bg-[#F5F0E5] px-3 py-1.5 text-sm text-[#80652F]"
                                                        >
                                                            {item.domain.title}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}

                                        {!!meaning.meaningProperties?.length && (
                                            <div className="mt-4">
                                                <h4 className="mb-2 text-sm font-semibold text-[#4A4F55]">
                                                    Properties
                                                </h4>

                                                <div className="flex flex-wrap gap-2">
                                                    {meaning.meaningProperties.map((item) => (
                                                        <span
                                                            key={item.property.id}
                                                            title={item.property.category?.title ?? ""}
                                                            className="rounded-full bg-[#F0F3EF] px-3 py-1.5 text-sm text-[#426357]"
                                                        >
                                                            {item.property.value}
                                                        </span>
                                                    ))}
                                                </div>
                                            </div>
                                        )}
                                    </article>
                                ))
                            ) : (
                                <p className="text-[#69716D]">
                                    No meanings available yet.
                                </p>
                            )}
                        </Section>

                        <Section title="Translations">
                            {word.translations.length ? (
                                <div className="divide-y divide-[#E3DFD3] rounded-2xl border border-[#E3DFD3] bg-white px-5">
                                    {word.translations.map((item) => (
                                        <div key={item.id} className="py-4">
                                            <p className="font-semibold text-[#1F6F5C]">
                                                {item.value}
                                            </p>

                                            {item.notes && (
                                                <p className="mt-1 text-sm text-[#69716D]">
                                                    {item.notes}
                                                </p>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            ) : (
                                <p className="text-[#69716D]">
                                    No translations available yet.
                                </p>
                            )}
                        </Section>

                        {relationGroups.size > 0 && (
                            <Section title="Related words">
                                <div className="grid gap-4 sm:grid-cols-2">
                                    {Array.from(relationGroups.entries()).map(
                                        ([label, items]) => (
                                            <div
                                                key={label}
                                                className="rounded-2xl border border-[#E3DFD3] bg-white p-5"
                                            >
                                                <h3 className="mb-3 font-semibold text-[#1B1F23]">
                                                    {label}
                                                </h3>

                                                <div className="flex flex-wrap gap-2">
                                                    {items.map((item) => (
                                                        <Link
                                                            key={item.id}
                                                            to={`/words/${item.id}`}
                                                            className="rounded-full bg-[#F0F3EF] px-3 py-1.5 text-sm text-[#426357] hover:bg-[#E2EBE4]"
                                                        >
                                                            {item.value}
                                                        </Link>
                                                    ))}
                                                </div>
                                            </div>
                                        )
                                    )}
                                </div>
                            </Section>
                        )}
                    </div>

                    <aside className="space-y-5">
                        <div className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                            <h2 className="border-b border-[#E3DFD3] pb-3 text-xl font-semibold text-[#1B1F23]">
                                Word information
                            </h2>

                            <Info
                                label="Dictionary"
                                value={word.dictionary.title}
                            />

                            <Info
                                label="Part of speech"
                                value={`${word.part_of_speech.title} (${word.part_of_speech.short_title})`}
                            />

                            <Info
                                label="Learning status"
                                value={currentStatus.label}
                            />

                            <Info
                                label="Meanings"
                                value={String(word.meanings.length)}
                            />

                            <Info
                                label="Pronunciations"
                                value={`${word.pronunciations.length}${word.pronunciations.length
                                    ? ` · ${word.pronunciations.map((item) => item.category.title).join(", ")}`
                                    : ""
                                    }`}
                            />

                            <Info
                                label="CEFR levels"
                                value={
                                    Array.from(
                                        new Set(
                                            word.meanings
                                                .map((item) => item.cefr_level)
                                                .filter(Boolean)
                                        )
                                    )
                                        .map((item) => item?.toUpperCase())
                                        .join(", ") || "Not specified"
                                }
                            />
                        </div>

                        <div className="rounded-2xl border border-[#CFE0D5] bg-[#EEF6F0] p-5">
                            <div className="flex items-center gap-2 text-[#1F6F5C]">
                                <span aria-hidden="true" className="text-xl">✍</span>
                                <h2 className="text-lg font-semibold">Ready to use this word?</h2>
                            </div>
                            <p className="mt-2 text-sm leading-6 text-[#4A6258]">
                                Shu so‘z qatnashgan o‘z gapingizni yozing. AI grammatikani tekshiradi va xatolarni tushuntiradi.
                            </p>
                            <Link
                                to={`/writing-practice?wordId=${word.id}&dictionaryId=${word.dictionary_id}`}
                                className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-[#1F6F5C] px-5 py-3 text-sm font-semibold text-white transition hover:bg-[#185747]"
                            >
                                <span aria-hidden="true">✍</span> Practice Writing <span aria-hidden="true">→</span>
                            </Link>
                        </div>

                        <SaveWord key={word.id} wordId={word.id} />
                    </aside>
                </main>
            )}
        </div>
    );
}

function Info({
    label,
    value,
}: {
    label: string;
    value: string;
}) {
    return (
        <div className="border-b border-[#E3DFD3] py-3 last:border-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-[#69716D]">
                {label}
            </p>

            <p className="mt-1 text-base text-[#1B1F23]">
                {value}
            </p>
        </div>
    );
}
