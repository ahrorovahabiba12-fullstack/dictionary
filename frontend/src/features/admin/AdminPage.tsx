import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useOutlet } from "react-router";
import axiosClient from "../api/axios";

import ThemeToggle from "../components/ThemeToggle";
import RolePermissions from "./RolePermissions";
import ImageUpload from "./ImageUpload";
import WordWorkbench from "./WordWorkbench";
import Dashboard from "./Dashboard";
import UserManagement from "./UserManagement";
import { FieldLookup, MeaningSelect, WordPicker, lookupFor } from "./Lookup";
import WordExcelImport from "./WordExcelImport";
import LanguageDetail from "./LanguageDetail";
import AdminSectionHome from "./AdminSectionHome";

type FieldType =
    | "text"
    | "number"
    | "textarea"
    | "boolean"
    | "date"
    | "password"
    | "select"
    | "file"
    | "image";

interface IField {
    name: string;
    label: string;
    type?: FieldType;
    required?: boolean;
    options?: { label: string; value: string }[];
}

interface IResource {
    title: string;
    endpoint: string;
    fields: IField[];
}

interface IDataRow {
    id: number;
    [key: string]: unknown;
}

type Step = [string, string, Record<string, string>];

const flows: Record<
    string,
    (id: number, data: Record<string, unknown>) => Step[]
> = {
    languages: (id) => [
        ["+ Part of speech", "parts-of-speech", { language_id: String(id) }],
        ["+ Dictionary", "dictionaries", { source_language_id: String(id) }],
        ["+ Pronunciation category", "pronunciation-categories", { language_id: String(id) }],
        ["+ Property category", "property-categories", { language_id: String(id) }],
    ],
    "parts-of-speech": (_id, data) => [
        ["+ Dictionary", "dictionaries", { source_language_id: String(data.language_id) }],
    ],
    dictionaries: (id) => [
        ["+ Word", "words", { dictionary_id: String(id) }],
    ],
    words: (id) => [
        ["+ Meaning", "meanings", { word_id: String(id) }],
        ["+ Pronunciation", "pronunciations", { word_id: String(id) }],
    ],
    meanings: (id, data) => [
        ["+ Example", "examples", {
            meaning_id: String(id),
            pick_word: String(data.word_id),
        }],
        ["+ Translation", "translations", {
            word_id: String(data.word_id),
            meaning_id: String(id),
        }],
    ],
    "pronunciation-categories": (id) => [
        ["+ Pronunciation", "pronunciations", { category_id: String(id) }],
    ],
    "property-categories": (id) => [
        ["+ Property", "properties", { category_id: String(id) }],
    ],
};

const resources: Record<string, IResource> = {
    languages: {
        title: "Languages",
        endpoint: "/languages",
        fields: [
            { name: "title", label: "Title", required: true },
            { name: "native_title", label: "Native title", required: true },
            { name: "short_code", label: "Short code", required: true },
            { name: "is_rtl", label: "Right to left", type: "boolean" },
        ],
    },
    "parts-of-speech": {
        title: "Parts of speech",
        endpoint: "/parts-of-speech",
        fields: [
            { name: "language_id", label: "Language ID", type: "number", required: true },
            { name: "title", label: "Title", required: true },
            { name: "short_title", label: "Short title" },
            { name: "description", label: "Description", type: "textarea" },
            { name: "position", label: "Position", type: "number" },
        ],
    },
    "property-categories": {
        title: "Property categories",
        endpoint: "/property-categories",
        fields: [
            { name: "language_id", label: "Language ID", type: "number", required: true },
            { name: "title", label: "Title", required: true },
            { name: "description", label: "Description", type: "textarea" },
            { name: "is_mutually_exclusive", label: "Mutually exclusive", type: "boolean" },
            { name: "position", label: "Position", type: "number" },
        ],
    },
    properties: {
        title: "Properties",
        endpoint: "/properties",
        fields: [
            { name: "category_id", label: "Category ID", type: "number", required: true },
            { name: "value", label: "Value", required: true },
            { name: "description", label: "Description", type: "textarea" },
            { name: "position", label: "Position", type: "number" },
        ],
    },
    dictionaries: {
        title: "Dictionaries",
        endpoint: "/dictionaries",
        fields: [
            { name: "title", label: "Title", required: true },
            { name: "description", label: "Description", type: "textarea" },
            { name: "source_language_id", label: "Source language ID", type: "number", required: true },
            { name: "target_language_id", label: "Target language ID", type: "number", required: true },
        ],
    },
    words: {
        title: "Words",
        endpoint: "/words",
        fields: [
            { name: "dictionary_id", label: "Dictionary ID", type: "number", required: true },
            { name: "part_of_speech_id", label: "Part of speech ID", type: "number", required: true },
            { name: "value", label: "Word", required: true },
        ],
    },
    meanings: {
        title: "Meanings",
        endpoint: "/meanings",
        fields: [
            { name: "word_id", label: "Word ID", type: "number", required: true },
            { name: "short_value", label: "Short value" },
            { name: "value", label: "Meaning", type: "textarea", required: true },
            { name: "notes", label: "Notes", type: "textarea" },
            {
                name: "cefr_level",
                label: "CEFR level",
                type: "select",
                options: [
                    { label: "A1", value: "a1" },
                    { label: "A2", value: "a2" },
                    { label: "B1", value: "b1" },
                    { label: "B2", value: "b2" },
                    { label: "C1", value: "c1" },
                    { label: "C2", value: "c2" },
                ],
            },
            { name: "position", label: "Position", type: "number" },
        ],
    },
    examples: {
        title: "Examples",
        endpoint: "/examples",
        fields: [
            { name: "meaning_id", label: "Meaning ID", type: "number", required: true },
            { name: "value", label: "Example sentence", type: "textarea", required: true },
            { name: "usage", label: "Usage / translation", type: "textarea", required: true },
        ],
    },
    "pronunciation-categories": {
        title: "Pronunciation categories",
        endpoint: "/pronunciation-categories",
        fields: [
            { name: "language_id", label: "Language ID", type: "number", required: true },
            { name: "title", label: "Title", required: true },
            { name: "description", label: "Description", type: "textarea" },
            { name: "position", label: "Position", type: "number" },
        ],
    },
    pronunciations: {
        title: "Pronunciations",
        endpoint: "/pronunciations",
        fields: [
            { name: "word_id", label: "Word ID", type: "number", required: true },
            { name: "category_id", label: "Category ID", type: "number", required: true },
            { name: "value", label: "IPA value", required: true },
            { name: "audio", label: "Audio file (optional)", type: "file" },
        ],
    },
    translations: {
        title: "Translations",
        endpoint: "/translations",
        fields: [
            { name: "dictionary_id", label: "Dictionary ID", type: "number", required: true },
            { name: "word_id", label: "Word ID", type: "number", required: true },
            { name: "meaning_id", label: "Meaning ID", type: "number", required: true },
            { name: "value", label: "Translation", required: true },
            { name: "normalized_value", label: "Normalized value", required: true },
            { name: "notes", label: "Notes", type: "textarea" },
            { name: "position", label: "Position", type: "number" },
        ],
    },
    users: {
        title: "Users",
        endpoint: "/users",
        fields: [
            { name: "username", label: "Username", required: true },
            { name: "first_name", label: "First name", required: true },
            { name: "last_name", label: "Last name", required: true },
            {
                name: "gender",
                label: "Gender",
                type: "select",
                required: true,
                options: [
                    { label: "Male", value: "male" },
                    { label: "Female", value: "female" },
                ],
            },
            { name: "birth_date", label: "Birth date", type: "date", required: true },
            { name: "password", label: "Password", type: "password" },
            { name: "phone_number", label: "Phone number" },
            { name: "profile_image", label: "Profile image", type: "image" },
        ],
    },
};


export default function AdminPage() {
    const navigate = useNavigate();
    const outlet = useOutlet();
    const location = useLocation();
    const embedded = location.pathname.replace(/\/$/, "") !== "/admin";

    const [showRoles, setShowRoles] = useState(false);
    const [showDashboard, setShowDashboard] = useState(true);
    const [showFind, setShowFind] = useState(false);
    const [showReferenceHome, setShowReferenceHome] = useState(false);
    const [sectionHome, setSectionHome] = useState<"reference" | "content" | "properties" | "users" | "tools">("reference");
    const [formOpen, setFormOpen] = useState(false);
    const [selectedLanguage, setSelectedLanguage] = useState<number | null>(null);
    const [selectedRecord, setSelectedRecord] = useState<{ key: string; row: IDataRow } | null>(null);
    const [autoFields, setAutoFields] = useState<string[]>([]);


    const [meta, setMeta] = useState({ total: 0, totalPages: 1 });
    const [limit, setLimit] = useState(20);
    const [sortBy, setSortBy] = useState("id");
    const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

    const [next, setNext] = useState<
        { label: string; key: string; prefill: Record<string, string> }[]
    >([]);

    const pending = useRef<Record<string, string>>({});
    const pendingFilter = useRef<{ field: string; value: string } | null>(null);

    const [activeKey, setActiveKey] = useState("languages");
    const [rows, setRows] = useState<IDataRow[]>([]);
    const [form, setForm] = useState<Record<string, string | boolean | File>>({});
    const [editingId, setEditingId] = useState<number | null>(null);
    const [loading, setLoading] = useState(false);
    const [saving, setSaving] = useState(false);
    const [error, setError] = useState("");
    const [message, setMessage] = useState("");

    const [search, setSearch] = useState("");
    const [filterField, setFilterField] = useState("");
    const [filterValue, setFilterValue] = useState("");
    const [page, setPage] = useState(1);

    const activeResource = resources[activeKey];

    const cell = (row: IDataRow, name: string) => String(row[name] ?? "—");

    const filterFields = activeResource.fields.filter(
        (field) =>
            field.type === "select" ||
            field.type === "boolean" ||
            field.name.endsWith("_id")
    );

    const filterValues = filterField
        ? Array.from(new Set(rows.map((row) => cell(row, filterField)))).sort()
        : [];

    const found = rows;
    const pages = Math.max(1, meta.totalPages);
    const current = Math.min(page, pages);


    const openSectionHome = (section: "reference" | "content" | "properties" | "users" | "tools") => {
        navigate("/admin");
        setShowDashboard(false);
        setShowRoles(false);
        setShowFind(false);
        setShowReferenceHome(true);
        setSectionHome(section);
        setSelectedLanguage(null);
        setSelectedRecord(null);
        setFormOpen(false);
    };

    const selectResource = (key: string) => {
        navigate("/admin");
        setFormOpen(false);
        setShowDashboard(false);
        setShowRoles(false);
        setShowFind(false);
        setShowReferenceHome(false);
        setSelectedLanguage(null);
        setSelectedRecord(null);
        setActiveKey(key);
        setPage(1);
    };

    // Return from a resource list to the section cards that opened it.
    const backToSectionHome = () => {
        setFormOpen(false);
        setSelectedLanguage(null);
        setSelectedRecord(null);
        setShowDashboard(false);
        setShowRoles(false);
        setShowFind(false);
        setShowReferenceHome(true);
    };

    const openDashboard = () => {
        navigate("/admin");
        setShowDashboard(true);
        setShowRoles(false);
        setShowFind(false);
        setShowReferenceHome(false);
        setSelectedLanguage(null);
        setSelectedRecord(null);
        setFormOpen(false);
    };

    const openRoles = () => {
        navigate("/admin");
        setShowDashboard(false);
        setShowRoles(true);
        setShowFind(false);
        setShowReferenceHome(false);
        setSelectedLanguage(null);
        setSelectedRecord(null);
        setFormOpen(false);
    };

    const openFind = () => {
        navigate("/admin");
        setShowDashboard(false);
        setShowRoles(false);
        setShowFind(true);
        setShowReferenceHome(false);
        setSelectedLanguage(null);
        setSelectedRecord(null);
        setFormOpen(false);
    };

    const loadRows = () => {
        setLoading(true);
        setError("");

        const params: Record<string, string | number> = {
            page,
            limit,
            sortBy,
            sortOrder,
        };

        if (search.trim()) params.search = search.trim();
        if (filterField && filterValue) params[filterField] = filterValue;

        axiosClient
            .get(`/admin/resources/${activeKey}`, { params })
            .then((res) => {
                const body = res.data;
                setRows(Array.isArray(body?.data) ? body.data : []);

                const total = Number(body?.meta?.total || 0);
                const totalPages = Math.max(
                    1,
                    Number(body?.meta?.totalPages || 1)
                );

                setMeta({ total, totalPages });

                if (page > totalPages && total > 0) {
                    setPage(totalPages);
                }
            })
            .catch((err) => {
                setError(
                    err.response?.data?.message ||
                    "Ma’lumotlarni yuklab bo‘lmadi."
                );
                setRows([]);
                setMeta({ total: 0, totalPages: 1 });
            })
            .finally(() => setLoading(false));
    };

    useEffect(() => {
        const prefilled = pending.current;
        setForm(prefilled);
        setAutoFields(Object.keys(prefilled).filter((field) => !["source_language_id", "target_language_id"].includes(field)));
        pending.current = {};
        setNext([]);
        setSearch("");
        const filter = pendingFilter.current;
        pendingFilter.current = null;
        setFilterField(filter?.field ?? "");
        setFilterValue(filter?.value ?? "");
        setPage(1);
        setEditingId(null);
        setMessage("");
        setError("");
    }, [activeKey]);

    useEffect(() => {
        loadRows();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [
        activeKey,
        page,
        limit,
        search,
        filterField,
        filterValue,
        sortBy,
        sortOrder,
    ]);

    const resetForm = () => {
        setForm({});
        setAutoFields([]);
        setEditingId(null);
        setFormOpen(false);
    };

    const editRow = (row: IDataRow) => {
        const nextForm: Record<string, string | boolean | File> = {};

        activeResource.fields.forEach((field) => {
            const value = row[field.name];

            nextForm[field.name] =
                field.type === "boolean"
                    ? Boolean(value)
                    : field.type === "file" ||
                        value === null ||
                        value === undefined
                        ? ""
                        : field.type === "date"
                            ? String(value).slice(0, 10)
                            : String(value);
        });

        setForm(nextForm);
        setAutoFields([]);
        setEditingId(row.id);
        setFormOpen(true);
        setMessage("");
    };

    const submitForm = () => {
        const payload: Record<string, unknown> = {};

        for (const field of activeResource.fields) {
            const value = form[field.name];

            if (field.type === "file") continue;

            if (field.required && (value === undefined || value === "")) {
                setError(`${field.label} maydoni majburiy.`);
                return;
            }

            if (value === undefined || value === "") continue;

            if (field.type === "number") {
                const numberValue = Number(value);

                if (!Number.isFinite(numberValue)) {
                    setError(`${field.label} raqam bo‘lishi kerak.`);
                    return;
                }

                payload[field.name] = numberValue;
            } else if (field.type === "boolean") {
                payload[field.name] = Boolean(value);
            } else {
                payload[field.name] = value;
            }
        }

        if (activeKey === "users" && !editingId && !payload.password) {
            setError("Yangi foydalanuvchi uchun parol kiriting.");
            return;
        }

        setSaving(true);
        setError("");
        setMessage("");

        const audioFile =
            activeKey === "pronunciations" && form.audio instanceof File
                ? form.audio
                : null;

        let request;

        if (audioFile) {
            const formData = new FormData();

            Object.entries(payload).forEach(([key, value]) => {
                formData.append(key, String(value));
            });

            formData.append("audio", audioFile);

            request = editingId
                ? axiosClient.patch(
                    `${activeResource.endpoint}/${editingId}`,
                    formData
                )
                : axiosClient.post(activeResource.endpoint, formData);
        } else {
            request = editingId
                ? axiosClient.patch(
                    `${activeResource.endpoint}/${editingId}`,
                    payload
                )
                : axiosClient.post(activeResource.endpoint, payload);
        }

        request
            .then((res) => {
                const created = Number(
                    res.data?.data?.id ?? res.data?.id
                );

                const steps =
                    !editingId && created && flows[activeKey]
                        ? flows[activeKey](created, payload)
                        : [];

                setNext(
                    steps
                        .filter(([, key]) => resources[key])
                        .map(([label, key, prefill]) => ({
                            label,
                            key,
                            prefill,
                        }))
                );

                setMessage(
                    editingId
                        ? "Ma’lumot yangilandi."
                        : "Yangi yozuv qo‘shildi."
                );

                resetForm();

                if (
                    !editingId &&
                    activeKey === "parts-of-speech" &&
                    payload.language_id
                ) {
                    setForm({
                        language_id: String(payload.language_id),
                    });
                }

                loadRows();
            })
            .catch((err) => {
                setError(
                    err.response?.data?.message ||
                    "Saqlashda xatolik yuz berdi."
                );
            })
            .finally(() => setSaving(false));
    };

    const deleteRow = (id: number) => {
        if (!window.confirm("Ushbu yozuvni o‘chirishni xohlaysizmi?")) {
            return;
        }

        setError("");
        setMessage("");

        axiosClient
            .delete(`${activeResource.endpoint}/${id}`)
            .then(() => {
                setMessage("Yozuv o‘chirildi.");

                if (editingId === id) {
                    resetForm();
                }

                loadRows();
            })
            .catch((err) => {
                setError(
                    err.response?.data?.message ||
                    "O‘chirishda xatolik yuz berdi."
                );
            });
    };

    const navButtonClass = (active: boolean) =>
        `flex w-full items-center justify-between rounded-xl px-3 py-2.5 text-left text-sm transition ${active
            ? "bg-[#E3EFEA] font-semibold text-[#1F6F5C]"
            : "text-[#4A4F55] hover:bg-[#F6F4EE]"
        }`;


    const renderResourceGroup = (
        title: string,
        group: "content" | "properties"
    ) => (
        <button
            type="button"
            onClick={() => openSectionHome(group)}
            className={navButtonClass(showReferenceHome && sectionHome === group)}
        >
            <span>{title}</span>
            <span className="text-xs">→</span>
        </button>
    );

    return (
        <div className="min-h-screen bg-[#F6F4EE]">
            <header className="flex flex-wrap items-center justify-between gap-4 border-b border-[#E3DFD3] bg-white px-6 py-5 md:px-10">
                <div>
                    <p className="text-sm font-semibold uppercase tracking-[0.2em] text-[#1F6F5C]">
                        VOCAB
                    </p>
                    <h1 className="mt-1 text-2xl font-semibold text-[#1B1F23]">
                        Admin panel
                    </h1>
                </div>

                <div className="flex items-center gap-3">
                    <ThemeToggle />

                    <button
                        onClick={() => {
                            localStorage.removeItem("isAuthenticated");
                            localStorage.removeItem("role");

                            axiosClient
                                .post("/auth/signout")
                                .then(() => window.location.assign("/admin/signin"))
                                .catch(() => window.location.assign("/admin/signin"));
                        }}
                        className="rounded-full border border-[#CFCABA] px-5 py-2.5 text-sm text-[#1B1F23]"
                    >
                        Sign out
                    </button>
                </div>
            </header>

            <div className="mx-auto grid max-w-[1500px] gap-6 p-5 md:grid-cols-[250px_minmax(0,1fr)] md:p-8">
                <aside className="rounded-2xl border border-[#E3DFD3] bg-white p-3 md:sticky md:top-4 md:max-h-[calc(100vh-2rem)] md:self-start md:overflow-visible">
                    <div className="mb-3 px-3 py-2">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#8A8D8F]">
                            Workspace
                        </p>
                    </div>

                    <nav className="space-y-2">
                        <button
                            type="button"
                            onClick={openDashboard}
                            className={navButtonClass(
                                showDashboard && !embedded
                            )}
                        >
                            <span>Dashboard</span>
                        </button>

                        <div className="px-3 pt-4">
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#8A8D8F]">
                                Dictionary management
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => openSectionHome("reference")}
                            className={navButtonClass(showReferenceHome && sectionHome === "reference")}
                        >
                            <span>Reference data</span>
                            <span className="text-xs">→</span>
                        </button>

                        {renderResourceGroup("Word content", "content")}

                        {renderResourceGroup("Properties", "properties")}

                        <div className="px-3 pt-4">
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#8A8D8F]">
                                Administration
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => openSectionHome("users")}
                            className={navButtonClass(showReferenceHome && sectionHome === "users")}
                        >
                            <span>User management</span>
                            <span className="text-xs">→</span>
                        </button>

                        <div className="px-3 pt-4">
                            <p className="text-xs font-semibold uppercase tracking-wider text-[#8A8D8F]">
                                Tools
                            </p>
                        </div>

                        <button
                            type="button"
                            onClick={() => openSectionHome("tools")}
                            className={navButtonClass(showReferenceHome && sectionHome === "tools")}
                        >
                            <span>Application tools</span>
                            <span className="text-xs">→</span>
                        </button>
                    </nav>
                </aside>

                <main className="min-w-0">
                    {embedded ? (
                        <div className="admin-embed">{outlet}</div>
                    ) : showDashboard ? (
                        <Dashboard
                            onNavigate={(key) => {
                                setShowDashboard(false);

                                if (key === "roles") {
                                    setShowRoles(true);
                                    return;
                                }

                                setShowRoles(false);
                                setShowFind(false);
                                setActiveKey(key);
                                setPage(1);
                            }}
                        />
                    ) : showReferenceHome ? (
                        <AdminSectionHome
                            section={sectionHome}
                            onOpenResource={selectResource}
                            onOpenTool={(key) => {
                                if (key === "roles") {
                                    openRoles();
                                } else if (key === "find-word") {
                                    openFind();
                                } else {
                                    const paths: Record<string, string> = {
                                        dictionary: "/admin/words",
                                        "word-lists": "/admin/word-list-categories",
                                        "my-words": "/admin/my-words",
                                        games: "/admin/games",
                                    };
                                    const path = paths[key];
                                    if (path) {
                                        setShowReferenceHome(false);
                                        navigate(path);
                                    }
                                }
                            }}
                        />
                    ) : selectedLanguage !== null ? (
                        <LanguageDetail
                            languageId={selectedLanguage}
                            onBack={() => setSelectedLanguage(null)}
                            onOpenSection={(key, field, value) => {
                                setSelectedLanguage(null);
                                setFormOpen(false);
                                setShowDashboard(false);
                                setShowRoles(false);
                                setShowFind(false);
                                setShowReferenceHome(false);
                                pending.current = { [field]: value };
                                pendingFilter.current = { field, value };
                                setActiveKey(key);
                                setPage(1);
                            }}
                        />
                    ) : selectedRecord !== null ? (
                        <section>
                            <button type="button" onClick={() => setSelectedRecord(null)} className="mb-5 text-sm font-semibold text-[#1F6F5C]">← Back to {activeResource.title}</button>
                            <div className="rounded-2xl border border-[#E3DFD3] bg-white p-6">
                                <p className="text-sm font-medium text-[#1F6F5C]">RECORD DETAILS</p>
                                <h2 className="mt-1 text-3xl font-semibold text-[#1B1F23]">{String(selectedRecord.row.title ?? selectedRecord.row.value ?? selectedRecord.row.id)}</h2>
                                <p className="mt-2 text-sm text-[#4A4F55]">{activeResource.title} · #{selectedRecord.row.id}</p>
                            </div>
                            <div className="mt-5 grid gap-4 sm:grid-cols-2">
                                {(flows[selectedRecord.key]?.(selectedRecord.row.id, selectedRecord.row) ?? []).filter(([, key]) => resources[key]).map(([label, key, prefill]) => (
                                    <button
                                        key={`${key}-${label}`}
                                        type="button"
                                        onClick={() => {
                                            pending.current = prefill;
                                            const filter = Object.entries(prefill).find(([field]) => field.endsWith("_id"));
                                            pendingFilter.current = filter ? { field: filter[0], value: filter[1] } : null;
                                            setSelectedRecord(null);
                                            setFormOpen(false);
                                            setActiveKey(key);
                                            setPage(1);
                                        }}
                                        className="rounded-2xl border border-[#E3DFD3] bg-white p-5 text-left transition hover:border-[#1F6F5C] hover:shadow-sm"
                                    >
                                        <p className="font-semibold text-[#1B1F23]">{label.replace(/^\+ /, "")}</p>
                                        <p className="mt-2 text-sm text-[#6F716D]">Open related records</p>
                                        <p className="mt-4 text-sm font-semibold text-[#1F6F5C]">Open section →</p>
                                    </button>
                                ))}
                            </div>
                        </section>
                    ) : showRoles ? (
                        <RolePermissions />
                    ) : showFind ? (
                        <WordWorkbench />
                    ) : activeKey === "users" ? (
                        <UserManagement />
                    ) : (
                        <>
                            <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
                                <div>
                                    <button
                                        type="button"
                                        onClick={() => {
                                            setShowDashboard(false);
                                            setShowRoles(false);
                                            setShowFind(false);
                                            setShowReferenceHome(true);
                                            setSelectedLanguage(null);
                                            setSelectedRecord(null);
                                            setFormOpen(false);
                                        }}
                                        className="mb-4 inline-flex items-center gap-2 rounded-lg border border-[#E3DFD3] bg-white px-4 py-2 text-sm font-medium text-[#4A4F55] transition hover:border-[#1F6F5C] hover:text-[#1F6F5C]"
                                    >
                                        <span>←</span> Back to {{ reference: "Reference Data", content: "Word Content", properties: "Properties", users: "User Management", tools: "Application Tools" }[sectionHome]}
                                    </button>
                                    <p className="text-sm font-medium text-[#1F6F5C]">
                                        DATA MANAGEMENT
                                    </p>
                                    <h2 className="mt-1 text-3xl font-semibold text-[#1B1F23]">
                                        {activeResource.title}
                                    </h2>
                                    <p className="mt-1 text-sm text-[#4A4F55]">
                                        {meta.total.toLocaleString()} records
                                    </p>
                                </div>

                                <button
                                    onClick={() => {
                                        resetForm();
                                        setFormOpen(true);
                                        setError("");
                                        setMessage("");
                                    }}
                                    className="rounded-full bg-[#1F6F5C] px-5 py-3 text-sm font-semibold text-white"
                                >
                                    Add new
                                </button>
                            </div>

                            {activeKey === "words" && (
                                <WordExcelImport onImported={loadRows} />
                            )}

                            {next.length > 0 && (
                                <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-[#CFCABA] bg-white p-3">
                                    <span className="text-sm text-[#4A4F55]">
                                        Next step:
                                    </span>

                                    {next.map((step) => (
                                        <button
                                            key={step.key}
                                            type="button"
                                            onClick={() => {
                                                if (step.key === activeKey) {
                                                    setForm(step.prefill);
                                                    setAutoFields(Object.keys(step.prefill).filter((field) => !["source_language_id", "target_language_id"].includes(field)));
                                                    setEditingId(null);
                                                    setFormOpen(true);
                                                    setNext([]);
                                                    return;
                                                }

                                                pending.current = step.prefill;
                                                setFormOpen(true);
                                                setActiveKey(step.key);
                                            }}
                                            className="rounded-full border border-[#1F6F5C] px-4 py-1.5 text-sm font-semibold text-[#1F6F5C]"
                                        >
                                            {step.label}
                                        </button>
                                    ))}
                                </div>
                            )}

                            {(error || message) && (
                                <div
                                    className={`mb-4 rounded-xl border px-4 py-3 text-sm ${error
                                        ? "border-red-200 bg-red-50 text-red-700"
                                        : "border-[#B8D8CC] bg-[#E3EFEA] text-[#1F6F5C]"
                                        }`}
                                >
                                    {error || message}
                                </div>
                            )}

                            {formOpen && (
                                <>
                                    <button
                                        type="button"
                                        aria-label="Close form panel"
                                        onClick={resetForm}
                                        className="fixed inset-0 z-40 bg-black/20"
                                    />
                                    <section className="fixed right-0 top-0 z-50 h-full w-full max-w-xl overflow-y-auto border-l border-[#E3DFD3] bg-white p-5 shadow-2xl">
                                        <div className="mb-4 flex items-center justify-between gap-3">
                                            <h3 className="text-lg font-semibold text-[#1B1F23]">
                                                {editingId
                                                    ? `Edit #${editingId}`
                                                    : "Create record"}
                                            </h3>

                                            <button
                                                onClick={resetForm}
                                                className="text-sm text-[#4A4F55] underline"
                                            >
                                                Close
                                            </button>
                                        </div>

                                        <div className="grid gap-4 md:grid-cols-2">
                                            {activeResource.fields.map((field) => {
                                                const lookup = lookupFor(
                                                    field.name,
                                                    activeKey
                                                );

                                                const custom =
                                                    field.type === "image" ||
                                                    field.name === "word_id" ||
                                                    field.name === "meaning_id" ||
                                                    Boolean(lookup);

                                                return custom ? (
                                                    <div key={field.name}>
                                                        <span className="mb-1.5 block text-sm font-medium text-[#4A4F55]">
                                                            {field.label.replace(/ ID$/, "")}
                                                            {field.required && !editingId
                                                                ? " *"
                                                                : ""}
                                                        </span>

                                                        {autoFields.includes(field.name) ? (
                                                            <div className="rounded-xl border border-dashed border-[#CFCABA] bg-[#FAF9F6] px-3 py-2.5 text-sm text-[#6F716D]">
                                                                Linked automatically · #{String(form[field.name] ?? "")}
                                                            </div>
                                                        ) : field.type === "image" ? (
                                                            <ImageUpload
                                                                value={String(
                                                                    form[field.name] ?? ""
                                                                )}
                                                                onChange={(value) =>
                                                                    setForm({
                                                                        ...form,
                                                                        [field.name]: value,
                                                                    })
                                                                }
                                                            />
                                                        ) : field.name === "word_id" ? (
                                                            <WordPicker
                                                                value={String(
                                                                    form[field.name] ?? ""
                                                                )}
                                                                onChange={(value) =>
                                                                    setForm({
                                                                        ...form,
                                                                        word_id: value,
                                                                        meaning_id: "",
                                                                    })
                                                                }
                                                            />
                                                        ) : field.name === "meaning_id" ? (
                                                            <div className="space-y-2">
                                                                {!activeResource.fields.some(
                                                                    (item) =>
                                                                        item.name === "word_id"
                                                                ) && (
                                                                        <WordPicker
                                                                            value={String(
                                                                                form.pick_word ?? ""
                                                                            )}
                                                                            onChange={(value) =>
                                                                                setForm({
                                                                                    ...form,
                                                                                    pick_word: value,
                                                                                    meaning_id: "",
                                                                                })
                                                                            }
                                                                        />
                                                                    )}

                                                                <MeaningSelect
                                                                    wordId={String(
                                                                        activeResource.fields.some(
                                                                            (item) =>
                                                                                item.name === "word_id"
                                                                        )
                                                                            ? form.word_id ?? ""
                                                                            : form.pick_word ?? ""
                                                                    )}
                                                                    value={String(
                                                                        form.meaning_id ?? ""
                                                                    )}
                                                                    onChange={(value) =>
                                                                        setForm({
                                                                            ...form,
                                                                            meaning_id: value,
                                                                        })
                                                                    }
                                                                />
                                                            </div>
                                                        ) : (
                                                            <FieldLookup
                                                                name={field.name}
                                                                resourceKey={activeKey}
                                                                form={form}
                                                                onChange={(value) =>
                                                                    setForm({
                                                                        ...form,
                                                                        [field.name]: value,
                                                                        ...(field.name === "dictionary_id"
                                                                            ? { part_of_speech_id: "" }
                                                                            : {}),
                                                                    })
                                                                }
                                                            />
                                                        )}
                                                    </div>
                                                ) : (
                                                    <label
                                                        key={field.name}
                                                        className={`block ${field.type === "textarea"
                                                            ? "md:col-span-2"
                                                            : ""
                                                            }`}
                                                    >
                                                        <span className="mb-1.5 block text-sm font-medium text-[#4A4F55]">
                                                            {field.label}
                                                            {field.required && !editingId
                                                                ? " *"
                                                                : ""}
                                                        </span>

                                                        {field.type === "boolean" ? (
                                                            <input
                                                                type="checkbox"
                                                                checked={Boolean(
                                                                    form[field.name]
                                                                )}
                                                                onChange={(event) =>
                                                                    setForm({
                                                                        ...form,
                                                                        [field.name]:
                                                                            event.target.checked,
                                                                    })
                                                                }
                                                                className="h-5 w-5 accent-[#1F6F5C]"
                                                            />
                                                        ) : field.type === "file" ? (
                                                            <input
                                                                type="file"
                                                                accept="audio/*"
                                                                onChange={(event) =>
                                                                    setForm({
                                                                        ...form,
                                                                        [field.name]:
                                                                            event.target.files?.[0] || "",
                                                                    })
                                                                }
                                                                className="w-full rounded-xl border border-[#CFCABA] bg-white px-3 py-2.5 text-[#1B1F23]"
                                                            />
                                                        ) : field.type === "textarea" ? (
                                                            <textarea
                                                                value={String(
                                                                    form[field.name] ?? ""
                                                                )}
                                                                onChange={(event) =>
                                                                    setForm({
                                                                        ...form,
                                                                        [field.name]:
                                                                            event.target.value,
                                                                    })
                                                                }
                                                                rows={3}
                                                                className="w-full rounded-xl border border-[#CFCABA] px-3 py-2.5 text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                                                            />
                                                        ) : field.type === "select" ? (
                                                            <select
                                                                value={String(
                                                                    form[field.name] ?? ""
                                                                )}
                                                                onChange={(event) =>
                                                                    setForm({
                                                                        ...form,
                                                                        [field.name]:
                                                                            event.target.value,
                                                                    })
                                                                }
                                                                className="w-full rounded-xl border border-[#CFCABA] bg-white px-3 py-2.5 text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                                                            >
                                                                <option value="">
                                                                    Select
                                                                </option>
                                                                {field.options?.map(
                                                                    (option) => (
                                                                        <option
                                                                            key={option.value}
                                                                            value={option.value}
                                                                        >
                                                                            {option.label}
                                                                        </option>
                                                                    )
                                                                )}
                                                            </select>
                                                        ) : (
                                                            <input
                                                                type={field.type || "text"}
                                                                value={String(
                                                                    form[field.name] ?? ""
                                                                )}
                                                                onChange={(event) =>
                                                                    setForm({
                                                                        ...form,
                                                                        [field.name]:
                                                                            event.target.value,
                                                                    })
                                                                }
                                                                placeholder={
                                                                    field.name === "password" &&
                                                                        editingId
                                                                        ? "Leave blank to keep current password"
                                                                        : ""
                                                                }
                                                                className="w-full rounded-xl border border-[#CFCABA] px-3 py-2.5 text-[#1B1F23] outline-none focus:border-[#1F6F5C]"
                                                            />
                                                        )}
                                                    </label>
                                                );
                                            })}
                                        </div>

                                        <button
                                            onClick={submitForm}
                                            disabled={saving}
                                            className="mt-5 rounded-full bg-[#1F6F5C] px-6 py-3 text-sm font-semibold text-white disabled:opacity-60"
                                        >
                                            {saving
                                                ? "Saving..."
                                                : editingId
                                                    ? "Save changes"
                                                    : "Create"}
                                        </button>
                                    </section>
                                </>
                            )}

                            <section className="overflow-hidden rounded-2xl border border-[#E3DFD3] bg-white">
                                <div className="border-b border-[#E3DFD3] bg-[#EFE9DC] px-5 py-3">
                                    <h3 className="font-semibold text-[#1B1F23]">
                                        Records
                                    </h3>
                                </div>

                                <div className="flex flex-wrap gap-2 p-4">
                                    <input
                                        type="search"
                                        aria-label="Search records"
                                        placeholder="Search..."
                                        value={search}
                                        onChange={(event) => {
                                            setSearch(event.target.value);
                                            setPage(1);
                                        }}
                                        className="min-w-0 flex-1 rounded-xl border border-[#CFCABA] bg-white px-4 py-2 text-[#1B1F23]"
                                    />

                                    {filterFields.length > 0 && (
                                        <select
                                            aria-label="Filter by"
                                            value={filterField}
                                            onChange={(event) => {
                                                setFilterField(event.target.value);
                                                setFilterValue("");
                                                setPage(1);
                                            }}
                                            className="rounded-xl border border-[#CFCABA] bg-white px-3 py-2 text-[#1B1F23]"
                                        >
                                            <option value="">No filter</option>
                                            {filterFields.map((field) => (
                                                <option
                                                    key={field.name}
                                                    value={field.name}
                                                >
                                                    {field.label}
                                                </option>
                                            ))}
                                        </select>
                                    )}

                                    {filterField && (
                                        <select
                                            aria-label="Filter value"
                                            value={filterValue}
                                            onChange={(event) => {
                                                setFilterValue(event.target.value);
                                                setPage(1);
                                            }}
                                            className="rounded-xl border border-[#CFCABA] bg-white px-3 py-2 text-[#1B1F23]"
                                        >
                                            <option value="">All</option>
                                            {filterValues.map((value) => (
                                                <option key={value} value={value}>
                                                    {value}
                                                </option>
                                            ))}
                                        </select>
                                    )}

                                    <select
                                        aria-label="Sort field"
                                        value={sortBy}
                                        onChange={(event) => {
                                            setSortBy(event.target.value);
                                            setPage(1);
                                        }}
                                        className="rounded-xl border border-[#CFCABA] bg-white px-3 py-2 text-sm"
                                    >
                                        <option value="id">ID</option>
                                        {activeResource.fields
                                            .filter((field) =>
                                                [
                                                    "title",
                                                    "value",
                                                    "username",
                                                    "first_name",
                                                    "last_name",
                                                    "position",
                                                    "word_count",
                                                    "cefr_level",
                                                    "short_code",
                                                ].includes(field.name)
                                            )
                                            .map((field) => (
                                                <option
                                                    key={field.name}
                                                    value={field.name}
                                                >
                                                    {field.label}
                                                </option>
                                            ))}
                                    </select>

                                    <select
                                        aria-label="Sort order"
                                        value={sortOrder}
                                        onChange={(event) => {
                                            setSortOrder(
                                                event.target.value as "asc" | "desc"
                                            );
                                            setPage(1);
                                        }}
                                        className="rounded-xl border border-[#CFCABA] bg-white px-3 py-2 text-sm"
                                    >
                                        <option value="asc">Ascending</option>
                                        <option value="desc">Descending</option>
                                    </select>

                                    <select
                                        aria-label="Rows per page"
                                        value={limit}
                                        onChange={(event) => {
                                            setLimit(Number(event.target.value));
                                            setPage(1);
                                        }}
                                        className="rounded-xl border border-[#CFCABA] bg-white px-3 py-2 text-sm"
                                    >
                                        <option value={10}>10 / page</option>
                                        <option value={20}>20 / page</option>
                                        <option value={50}>50 / page</option>
                                        <option value={100}>100 / page</option>
                                    </select>

                                    {(search || filterField || filterValue) && (
                                        <button
                                            onClick={() => {
                                                setSearch("");
                                                setFilterField("");
                                                setFilterValue("");
                                                setPage(1);
                                            }}
                                            className="rounded-xl border border-[#CFCABA] px-3 py-2 text-sm text-[#4A4F55]"
                                        >
                                            Clear filters
                                        </button>
                                    )}
                                </div>

                                {loading ? (
                                    <p className="p-6 text-sm text-[#4A4F55]">
                                        Loading...
                                    </p>
                                ) : found.length === 0 ? (
                                    <p className="p-6 text-sm text-[#4A4F55]">
                                        No records found.
                                    </p>
                                ) : (
                                    <div className="overflow-x-auto">
                                        <table className="w-full min-w-[650px] text-left text-sm">
                                            <thead className="text-[#4A4F55]">
                                                <tr>
                                                    <th className="px-5 py-3">
                                                        ID
                                                    </th>
                                                    <th className="px-5 py-3">
                                                        Record
                                                    </th>
                                                    <th className="px-5 py-3 text-right">
                                                        Actions
                                                    </th>
                                                </tr>
                                            </thead>

                                            <tbody>
                                                {found.map((row) => {
                                                    const summary =
                                                        activeResource.fields
                                                            .slice(0, 3)
                                                            .map(
                                                                (field) =>
                                                                    `${field.label}: ${String(
                                                                        row[field.name] ?? "—"
                                                                    )}`
                                                            )
                                                            .join(" · ");

                                                    return (
                                                        <tr
                                                            key={row.id}
                                                            className="border-t border-[#E3DFD3]"
                                                        >
                                                            <td className="px-5 py-4 font-medium text-[#1B1F23]">
                                                                {row.id}
                                                            </td>

                                                            <td className="max-w-[650px] px-5 py-4 text-[#4A4F55]">
                                                                {activeKey === "languages" ? (
                                                                    <button type="button" onClick={() => setSelectedLanguage(row.id)} className="text-left hover:text-[#1F6F5C]">
                                                                        {summary}
                                                                    </button>
                                                                ) : summary}
                                                            </td>

                                                            <td className="px-5 py-4">
                                                                <div className="flex justify-end gap-2">
                                                                    {activeKey === "languages" && (
                                                                        <button
                                                                            onClick={() => setSelectedLanguage(row.id)}
                                                                            className="rounded-lg border border-[#CFCABA] px-3 py-2 text-[#1F6F5C]"
                                                                        >
                                                                            View
                                                                        </button>
                                                                    )}
                                                                    {activeKey !== "languages" && flows[activeKey] && (
                                                                        <button
                                                                            onClick={() => setSelectedRecord({ key: activeKey, row })}
                                                                            className="rounded-lg border border-[#CFCABA] px-3 py-2 text-[#1F6F5C]"
                                                                        >
                                                                            Open
                                                                        </button>
                                                                    )}

                                                                    <button
                                                                        onClick={() =>
                                                                            editRow(row)
                                                                        }
                                                                        className="rounded-lg border border-[#CFCABA] px-3 py-2 text-[#1B1F23]"
                                                                    >
                                                                        Edit
                                                                    </button>

                                                                    <button
                                                                        onClick={() =>
                                                                            deleteRow(row.id)
                                                                        }
                                                                        className="rounded-lg border border-red-200 px-3 py-2 text-red-700"
                                                                    >
                                                                        Delete
                                                                    </button>
                                                                </div>
                                                            </td>
                                                        </tr>
                                                    );
                                                })}
                                            </tbody>
                                        </table>
                                    </div>
                                )}

                                {!loading && (
                                    <div className="flex items-center justify-between border-t border-[#E3DFD3] p-4 text-sm text-[#4A4F55]">
                                        <button
                                            onClick={() => setPage(current - 1)}
                                            disabled={current <= 1}
                                            className="disabled:opacity-40"
                                        >
                                            Previous
                                        </button>

                                        <span>
                                            Page {current} / {pages} ·{" "}
                                            {meta.total.toLocaleString()} records
                                        </span>

                                        <button
                                            onClick={() => setPage(current + 1)}
                                            disabled={current >= pages}
                                            className="disabled:opacity-40"
                                        >
                                            Next
                                        </button>
                                    </div>
                                )}
                            </section>
                        </>
                    )}
                </main>
            </div>
        </div>
    );
}