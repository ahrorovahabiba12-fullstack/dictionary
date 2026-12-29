type SectionKey = "reference" | "content" | "properties" | "users" | "tools";

type CardItem = {
    key: string;
    title: string;
    description: string;
    action: "resource" | "tool";
};

const sections: Record<SectionKey, { eyebrow: string; title: string; description: string; items: CardItem[] }> = {
    reference: {
        eyebrow: "FOUNDATION",
        title: "Reference Data",
        description: "Manage all dictionary reference resources in one place.",
        items: [
            { key: "languages", title: "Languages", description: "Manage languages, native titles and writing directions.", action: "resource" },
            { key: "parts-of-speech", title: "Parts of Speech", description: "Manage nouns, verbs, adjectives and other word classes.", action: "resource" },
            { key: "dictionaries", title: "Dictionaries", description: "Manage source and target language dictionaries.", action: "resource" },
            { key: "pronunciation-categories", title: "Pronunciation Categories", description: "Manage pronunciation categories for each language.", action: "resource" },
            { key: "property-categories", title: "Property Categories", description: "Organize the categories used to describe words.", action: "resource" },
        ],
    },
    content: {
        eyebrow: "CORE FUNCTIONALITY",
        title: "Word Content",
        description: "Create and manage every part of dictionary content.",
        items: [
            { key: "words", title: "Words", description: "Manage dictionary entries and word information.", action: "resource" },
            { key: "meanings", title: "Meanings", description: "Manage definitions and meaning details.", action: "resource" },
            { key: "examples", title: "Examples", description: "Manage example sentences and their usage.", action: "resource" },
            { key: "translations", title: "Translations", description: "Manage translations connected to words and meanings.", action: "resource" },
            { key: "pronunciations", title: "Pronunciations", description: "Manage IPA values and pronunciation audio.", action: "resource" },
        ],
    },
    properties: {
        eyebrow: "WORD CLASSIFICATION",
        title: "Properties",
        description: "Organize and assign descriptive properties to dictionary words.",
        items: [
            { key: "property-categories", title: "Property Categories", description: "Manage groups such as difficulty, topic and grammar.", action: "resource" },
            { key: "properties", title: "Properties", description: "Manage values that belong to each property category.", action: "resource" },
        ],
    },
    users: {
        eyebrow: "ACCESS MANAGEMENT",
        title: "User Management",
        description: "Manage accounts, roles and access permissions.",
        items: [
            { key: "users", title: "Users", description: "View and manage registered user accounts.", action: "resource" },
            { key: "roles", title: "Roles & Permissions", description: "Manage roles and the permissions assigned to them.", action: "tool" },
        ],
    },
    tools: {
        eyebrow: "WORKSPACE TOOLS",
        title: "Application Tools",
        description: "Open the main Vocab tools and inspect application content.",
        items: [
            { key: "find-word", title: "Find Word", description: "Search for a word and quickly inspect its information.", action: "tool" },
            { key: "dictionary", title: "Dictionary", description: "Browse dictionary entries through the dictionary interface.", action: "tool" },
            { key: "word-lists", title: "Word Lists", description: "Browse word-list categories and their contents.", action: "tool" },
            { key: "my-words", title: "My Words", description: "Inspect words saved by users.", action: "tool" },
            { key: "games", title: "Games", description: "Open game tools and multiplayer activity.", action: "tool" },
        ],
    },
};

export default function AdminSectionHome({
    section,
    onOpenResource,
    onOpenTool,
}: {
    section: SectionKey;
    onOpenResource: (key: string) => void;
    onOpenTool: (key: string) => void;
}) {
    const config = sections[section];

    return (
        <section>
            <div className="mb-5">
                <p className="text-sm font-medium text-[#1F6F5C]">{config.eyebrow}</p>
                <h2 className="mt-1 text-3xl font-semibold text-[#1B1F23]">{config.title}</h2>
                <p className="mt-2 text-sm text-[#4A4F55]">Overview</p>
                <p className="mt-1 text-sm text-[#4A4F55]">{config.description}</p>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {config.items.map((item) => (
                    <button
                        key={item.key}
                        type="button"
                        onClick={() => item.action === "resource" ? onOpenResource(item.key) : onOpenTool(item.key)}
                        className="group min-h-40 rounded-2xl border border-[#E3DFD3] bg-white p-6 text-left transition hover:-translate-y-0.5 hover:border-[#1F6F5C] hover:shadow-sm"
                    >
                        <div className="flex h-full flex-col">
                            <h3 className="text-lg font-semibold text-[#1B1F23]">{item.title}</h3>
                            <p className="mt-2 text-sm leading-6 text-[#6F716D]">{item.description}</p>
                            <span className="mt-auto pt-5 text-sm font-semibold text-[#1F6F5C]">Open →</span>
                        </div>
                    </button>
                ))}
            </div>
        </section>
    );
}
