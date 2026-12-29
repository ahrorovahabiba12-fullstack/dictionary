import { useCallback, useEffect, useState } from "react";
import axiosClient from "../api/axios";
import { WordPicker } from "./Lookup";

interface ITranslation { id: number; value: string; }
interface IExample { id: number; value: string; usage: string; }
interface IMeaning { id: number; value: string; cefr_level: string | null; translations: ITranslation[]; examples: IExample[]; }
interface IWordFull { id: number; value: string; dictionary_id: number; part_of_speech?: { title: string }; meanings: IMeaning[]; pronunciations?: { id: number; value: string }[]; }

const LEVELS = ["a1", "a2", "b1", "b2", "c1", "c2"];
const input = "w-full rounded-xl border border-[#CFCABA] bg-white px-3 py-2 text-[#1B1F23] outline-none focus:border-[#1F6F5C]";
const btn = "rounded-full bg-[#1F6F5C] px-4 py-2 text-sm font-semibold text-white";

function AddRow({ fields, onAdd, label }: { fields: string[]; onAdd: (values: string[]) => Promise<unknown>; label: string }) {
    const [values, setValues] = useState<string[]>(fields.map(() => ""));
    return (
        <div className="mt-2 flex flex-wrap gap-2">
            {fields.map((placeholder, i) => (
                <input key={placeholder} aria-label={placeholder} placeholder={placeholder} value={values[i]} onChange={(e) => setValues(values.map((v, j) => (j === i ? e.target.value : v)))} className={`${input} min-w-0 flex-1`} />
            ))}
            <button type="button" disabled={!values[0].trim()} onClick={() => onAdd(values.map((v) => v.trim())).then(() => setValues(fields.map(() => "")))} className={`${btn} disabled:opacity-50`}>{label}</button>
        </div>
    );
}

export default function WordWorkbench() {
    const [wordId, setWordId] = useState("");
    const [word, setWord] = useState<IWordFull | null>(null);
    const [error, setError] = useState("");
    const [newLevel, setNewLevel] = useState("");
    const [savedId, setSavedId] = useState<number | null>(null);

    // Daraja o'zgargach, shu ma'no yonida 2 soniya "Saved" ko'rinadi
    const saveLevel = (meaningId: number, level: string) => {
        setError("");
        axiosClient.patch(`/meanings/${meaningId}`, { cefr_level: level || null })
            .then(() => { setSavedId(meaningId); setTimeout(() => setSavedId((id) => (id === meaningId ? null : id)), 2000); return load(); })
            .catch((err) => setError(err.response?.data?.message || "Daraja saqlanmadi."));
    };

    const load = useCallback(() => {
        if (!wordId) { setWord(null); return Promise.resolve(); }
        return axiosClient.get(`/words/${wordId}`).then((res) => setWord(res.data.data)).catch(() => setError("So‘zni yuklab bo‘lmadi."));
    }, [wordId]);
    useEffect(() => { load(); }, [load]);

    // Har bir amal ro'yxatni qayta yuklaydi
    const run = (request: Promise<unknown>) => { setError(""); return request.then(load).catch((err) => setError(err.response?.data?.message || "Amal bajarilmadi.")); };
    const remove = (endpoint: string, id: number) => window.confirm("O‘chirilsinmi?") && run(axiosClient.delete(`${endpoint}/${id}`));

    return (
        <section className="rounded-2xl border border-[#E3DFD3] bg-white p-6">
            <h2 className="text-3xl font-semibold text-[#1B1F23]">Find word</h2>
            <p className="mt-1 text-[#4A4F55]">Choose a word, then add its meanings, translations and examples in one place.</p>
            <div className="mt-4 max-w-md"><WordPicker value={wordId} onChange={setWordId} /></div>
            {error && <p className="mt-4 rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}

            {word && (
                <div className="mt-6">
                    <h3 className="text-4xl font-semibold text-[#1B1F23]">{word.value} <span className="text-lg italic text-[#4A4F55]">{word.part_of_speech?.title}</span></h3>
                    {word.pronunciations?.length ? <p className="mt-1 text-[#4A4F55]">{word.pronunciations.map((p) => `/${p.value.replace(/^\/|\/$/g, "")}/`).join("  ")}</p> : null}

                    {word.meanings.map((meaning, index) => (
                        <div key={meaning.id} className="mt-5 rounded-xl border border-[#E3DFD3] p-4">
                            <div className="flex justify-between gap-3">
                                <p className="font-semibold text-[#1B1F23]">{index + 1}. {meaning.value} </p>
                                <div className="flex items-center gap-3">
                                    {savedId === meaning.id && <span role="status" className="text-sm text-[#1F6F5C]">Saved ✓</span>}
                                    <select aria-label="CEFR level" value={meaning.cefr_level ?? ""} onChange={(e) => saveLevel(meaning.id, e.target.value)} className="rounded-lg border border-[#CFCABA] bg-white px-2 py-1 text-sm text-[#1B1F23]">
                                        <option value="">Level</option>
                                        {LEVELS.map((level) => <option key={level} value={level}>{level.toUpperCase()}</option>)}
                                    </select>
                                    <button type="button" onClick={() => remove("/meanings", meaning.id)} className="text-sm text-red-700">Delete</button>
                                </div>
                            </div>

                            <p className="mt-3 text-sm font-semibold text-[#4A4F55]">Translations</p>
                            {meaning.translations.map((t) => (
                                <p key={t.id} className="flex justify-between text-[#1B1F23]">{t.value}<button type="button" onClick={() => remove("/translations", t.id)} className="text-sm text-red-700">Delete</button></p>
                            ))}
                            <AddRow fields={["Translation"]} label="Add translation" onAdd={([value]) => run(axiosClient.post("/translations", { dictionary_id: word.dictionary_id, word_id: word.id, meaning_id: meaning.id, value, normalized_value: value.toLowerCase() }))} />

                            <p className="mt-3 text-sm font-semibold text-[#4A4F55]">Examples</p>
                            {meaning.examples.map((e) => (
                                <p key={e.id} className="flex justify-between gap-3 text-[#1B1F23]"><span>{e.value} <i className="text-[#4A4F55]">{e.usage}</i></span><button type="button" onClick={() => remove("/examples", e.id)} className="text-sm text-red-700">Delete</button></p>
                            ))}
                            <AddRow fields={["Example sentence", "Usage / translation"]} label="Add example" onAdd={([value, usage]) => run(axiosClient.post("/examples", { meaning_id: meaning.id, value, usage: usage || value }))} />
                        </div>
                    ))}

                    <div className="mt-5 rounded-xl border border-dashed border-[#CFCABA] p-4">
                        <p className="font-semibold text-[#1B1F23]">New meaning</p>
                        <AddRow fields={["Meaning"]} label="Add meaning" onAdd={([value]) => run(axiosClient.post("/meanings", { word_id: word.id, value, ...(newLevel && { cefr_level: newLevel }) }))} />
                        <select aria-label="CEFR level" value={newLevel} onChange={(e) => setNewLevel(e.target.value)} className="mt-2 rounded-lg border border-[#CFCABA] bg-white px-2 py-1.5 text-sm text-[#1B1F23]">
                            <option value="">CEFR level (optional)</option>
                            {LEVELS.map((level) => <option key={level} value={level}>{level.toUpperCase()}</option>)}
                        </select>
                    </div>
                </div>
            )}
        </section>
    );
}
