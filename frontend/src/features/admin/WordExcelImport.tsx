import { useMemo, useState } from "react";
import axiosClient from "../api/axios";

type ImportRow = {
    word: string;
    dictionary_id: number;
    part_of_speech_id: number;
    meaning?: string;
    short_value?: string;
    cefr_level?: string;
    translation?: string;
    example?: string;
    example_usage?: string;
};

const headers = ["word", "dictionary_id", "part_of_speech_id", "meaning", "short_value", "cefr_level", "translation", "example", "example_usage"];

function parseCsv(text: string): string[][] {
    const rows: string[][] = [];
    let row: string[] = [];
    let cell = "";
    let quoted = false;
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        if (char === '"' && quoted && text[i + 1] === '"') { cell += '"'; i++; }
        else if (char === '"') quoted = !quoted;
        else if (char === "," && !quoted) { row.push(cell.trim()); cell = ""; }
        else if ((char === "\n" || char === "\r") && !quoted) {
            if (char === "\r" && text[i + 1] === "\n") i++;
            row.push(cell.trim());
            if (row.some((value) => value !== "")) rows.push(row);
            row = []; cell = "";
        } else cell += char;
    }
    row.push(cell.trim());
    if (row.some((value) => value !== "")) rows.push(row);
    return rows;
}

function downloadTemplate() {
    const sample = [headers, ["apple", "1", "1", "olma", "meva", "a1", "olma", "I eat an apple.", "Example sentence"]];
    const csv = "\uFEFF" + sample.map((row) => row.map((value) => `"${String(value).replace(/"/g, '""')}"`).join(",")).join("\r\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    const link = document.createElement("a"); link.href = url; link.download = "vocab-words-template.csv"; link.click(); URL.revokeObjectURL(url);
}

export default function WordExcelImport({ onImported }: { onImported: () => void }) {
    const [rows, setRows] = useState<ImportRow[]>([]);
    const [fileName, setFileName] = useState("");
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");
    const [busy, setBusy] = useState(false);
    const preview = useMemo(() => rows.slice(0, 5), [rows]);

    const readFile = async (file?: File) => {
        setError(""); setMessage(""); setRows([]);
        if (!file) return;
        if (!file.name.toLowerCase().endsWith(".csv")) {
            setError("Hozircha Excel faylini CSV UTF-8 formatida saqlab, shu CSV faylni yuklang."); return;
        }
        const content = await file.text();
        const parsed = parseCsv(content.replace(/^\uFEFF/, ""));
        if (parsed.length < 2) { setError("Faylda sarlavha va kamida bitta ma’lumot qatori bo‘lishi kerak."); return; }
        const normalizedHeaders = parsed[0].map((v) => v.trim().toLowerCase());
        const missing = ["word", "dictionary_id", "part_of_speech_id"].filter((h) => !normalizedHeaders.includes(h));
        if (missing.length) { setError(`Majburiy ustunlar topilmadi: ${missing.join(", ")}`); return; }
        const mapped = parsed.slice(1).map((values) => Object.fromEntries(normalizedHeaders.map((header, index) => [header, values[index] ?? ""])));
        const invalid = mapped.findIndex((r) => !String(r.word ?? "").trim() || !Number.isInteger(Number(r.dictionary_id)) || !Number.isInteger(Number(r.part_of_speech_id)));
        if (invalid >= 0) { setError(`${invalid + 2}-qator: word, dictionary_id va part_of_speech_id to‘ldirilishi kerak.`); return; }
        if (mapped.length > 500) { setError("Bir importda maksimal 500 qator yuborish mumkin."); return; }
        setRows(mapped as unknown as ImportRow[]); setFileName(file.name);
    };

    const importRows = async () => {
        setBusy(true); setError(""); setMessage("");
        try {
            const response = await axiosClient.post("/words/import", { rows });
            const result = response.data?.data ?? response.data;
            setMessage(`Tayyor! Yangi so‘zlar: ${result.createdWords}, mavjud so‘zlar qayta ishlatildi: ${result.reusedWords}, ma’nolar: ${result.createdMeanings}, tarjimalar: ${result.createdTranslations}, misollar: ${result.createdExamples}.`);
            setRows([]); setFileName(""); onImported();
        } catch (err: any) {
            setError(err.response?.data?.message || "Import vaqtida xatolik yuz berdi.");
        } finally { setBusy(false); }
    };

    return (
        <section className="mb-5 rounded-2xl border border-[#B8D8CC] bg-white p-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                    <h3 className="text-lg font-semibold text-[#1B1F23]">Import words from Excel</h3>
                    <p className="mt-1 max-w-3xl text-sm text-[#4A4F55]">Ko‘p so‘zlarni Excel’da tayyorlab, bir martada bazaga yuklang. Excel faylini CSV UTF-8 formatida saqlang.</p>
                </div>
                <button type="button" onClick={downloadTemplate} className="rounded-xl border border-[#1F6F5C] px-4 py-2 text-sm font-semibold text-[#1F6F5C]">Download template</button>
            </div>
            <div className="mt-4 grid gap-3 md:grid-cols-[1fr_auto] md:items-end">
                <label className="block text-sm text-[#4A4F55]">Excel’dan saqlangan CSV fayl
                    <input type="file" accept=".csv,text/csv" onChange={(e) => readFile(e.target.files?.[0])} className="mt-2 block w-full rounded-xl border border-[#CFCABA] p-2 text-sm" />
                </label>
                <button type="button" disabled={!rows.length || busy} onClick={importRows} className="rounded-xl bg-[#1F6F5C] px-5 py-3 text-sm font-semibold text-white disabled:opacity-50">{busy ? "Import qilinmoqda..." : `Import ${rows.length || "words"}`}</button>
            </div>
            <p className="mt-2 text-xs text-[#777]">Ustunlar: word, dictionary_id, part_of_speech_id, meaning, short_value, cefr_level, translation, example, example_usage. ID qiymatlarini Admin paneldagi tegishli bo‘limlardan oling. Bitta so‘z uchun bir nechta ma’no kerak bo‘lsa, so‘zni alohida qatorda takrorlang.</p>
            {fileName && <p className="mt-3 text-sm font-medium text-[#1F6F5C]">{fileName} · {rows.length} qator tayyor</p>}
            {error && <p className="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error}</p>}
            {message && <p className="mt-3 rounded-lg bg-[#E3EFEA] p-3 text-sm text-[#1F6F5C]">{message}</p>}
            {preview.length > 0 && <div className="mt-3 overflow-x-auto"><p className="mb-2 text-sm font-semibold text-[#1B1F23]">Preview (birinchi 5 qator)</p><table className="min-w-full text-left text-xs"><thead><tr>{headers.map((h) => <th key={h} className="border-b p-2">{h}</th>)}</tr></thead><tbody>{preview.map((r, i) => <tr key={i}>{headers.map((h) => <td key={h} className="border-b p-2">{String((r as any)[h] ?? "")}</td>)}</tr>)}</tbody></table></div>}
        </section>
    );
}
