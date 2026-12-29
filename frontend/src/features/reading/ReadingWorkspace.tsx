import type { ReactNode } from "react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BookOpen,
  BookmarkPlus,
  ChevronLeft,
  Highlighter,
  Library,
  LockKeyhole,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import UserHeader from "../components/UserHeader";
import axiosClient from "../api/axios";

type Marker = { id: string; name: string; color: string };
type Collection = {
  id: string;
  name: string;
  description?: string | null;
  color: string;
  _count?: { annotations: number };
  annotations?: {
    id: string;
    selectedText: string;
    note?: string | null;
    startOffset: number;
    endOffset: number;
    document: { id: string; title: string };
    section: { content: string };
  }[];
};
type Section = { id: string; content: string; title?: string | null; position: number };
type ReadingDoc = {
  id: string;
  title: string;
  description?: string | null;
  type: "QUICK" | "ARTICLE" | "BOOK";
  source: "ADMIN" | "USER";
  isPublished: boolean;
  chapters: { id: string; title: string; sections: Section[] }[];
  annotations?: Annotation[];
  progress?: { sectionId: string | null; offset: number }[];
  questions?: ReadingQuestion[];
};
type Annotation = {
  id: string;
  sectionId: string;
  selectedText: string;
  startOffset: number;
  endOffset: number;
  note?: string | null;
  marker?: Marker | null;
  markerId?: string | null;
  collection?: Collection | null;
  collectionId?: string | null;
  createdAt?: string | Date;
};
type ReadingQuestion = { id: string; prompt: string; options: string[]; position: number };
type ComprehensionResult = { score: number; total: number; results: { questionId: string; selectedIndex: number; correctIndex: number; correct: boolean; explanation?: string | null }[] };
type DraftReadingQuestion = { prompt: string; options: string[]; correctIndex: number; explanation?: string };
type MarkedAnnotation = {
  annotation: Annotation;
  marker: Marker;
  document: { id: string; title: string };
  sectionContent: string;
};
type MarkerGroup = { marker: Marker; count: number };

const unwrap = (value: any) => value?.data?.data ?? value?.data ?? value;
const errorText = (error: any) =>
  error?.response?.data?.message || "Something went wrong. Please try again.";

const MARKER_PAGE_SIZE = 25;

type MarkerSortMode = "recent" | "oldest" | "az" | "za";

export default function ReadingWorkspace({ adminMode = false }: { adminMode?: boolean }) {
  const [library, setLibrary] = useState<ReadingDoc[]>([]);
  const [mine, setMine] = useState<ReadingDoc[]>([]);
  const [markers, setMarkers] = useState<Marker[]>([]);
  const [collections, setCollections] = useState<Collection[]>([]);
  const [markerItems, setMarkerItems] = useState<MarkedAnnotation[]>([]);
  const [markerGroups, setMarkerGroups] = useState<MarkerGroup[]>([]);
  const [markerItemsLoading, setMarkerItemsLoading] = useState(false);
  const [markerTotal, setMarkerTotal] = useState(0);
  const [markerPageCount, setMarkerPageCount] = useState(1);
  const [selectedMarkerId, setSelectedMarkerId] = useState<string | null>(null);
  const [markerSearch, setMarkerSearch] = useState("");
  const [markerSort, setMarkerSort] = useState<MarkerSortMode>("recent");
  const [markerPage, setMarkerPage] = useState(1);
  const [chosenCollection, setChosenCollection] = useState("");
  const [newCollectionName, setNewCollectionName] = useState("");
  const [newCollectionColor, setNewCollectionColor] = useState("#1F6F5C");
  const [activeTab, setActiveTab] = useState<"library" | "mine" | "collections">("library");
  const [activeDoc, setActiveDoc] = useState<ReadingDoc | null>(null);
  const [activeSectionId, setActiveSectionId] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [content, setContent] = useState("");
  const [draftQuestionPrompt, setDraftQuestionPrompt] = useState("");
  const [draftQuestionOptions, setDraftQuestionOptions] = useState("");
  const [draftCorrectIndex, setDraftCorrectIndex] = useState("0");
  const [draftQuestionExplanation, setDraftQuestionExplanation] = useState("");
  const [draftQuestions, setDraftQuestions] = useState<DraftReadingQuestion[]>([]);
  const [showComprehension, setShowComprehension] = useState(false);
  const [comprehensionAnswers, setComprehensionAnswers] = useState<Record<string, number>>({});
  const [comprehensionSubmitted, setComprehensionSubmitted] = useState(false);
  const [comprehensionResult, setComprehensionResult] = useState<ComprehensionResult | null>(null);
  const [comprehensionSubmitting, setComprehensionSubmitting] = useState(false);
  const [docType, setDocType] = useState<"QUICK" | "ARTICLE" | "BOOK">("QUICK");
  const [isPublished, setIsPublished] = useState(true);
  const [selectedText, setSelectedText] = useState("");
  const [selectionOffsets, setSelectionOffsets] = useState<{ start: number; end: number } | null>(null);
  const [chosenMarker, setChosenMarker] = useState("");
  const [note, setNote] = useState("");
  const [newMarkerName, setNewMarkerName] = useState("");
  const [newMarkerColor, setNewMarkerColor] = useState("#FDE68A");
  const [showMarkerSettings, setShowMarkerSettings] = useState(false);
  const [wordMatches, setWordMatches] = useState<any[]>([]);
  const [lookingUp, setLookingUp] = useState(false);
  const [restoreScrollTop, setRestoreScrollTop] = useState(0);
  const contentRef = useRef<HTMLDivElement>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const requests = adminMode
        ? [axiosClient.get("/reading/admin/library"), axiosClient.get("/reading/markers")]
        : [
            axiosClient.get("/reading/library"),
            axiosClient.get("/reading/mine"),
            axiosClient.get("/reading/markers"),
            axiosClient.get("/reading/collections"),
          ];
      const responses = await Promise.all(requests);

      if (adminMode) {
        setLibrary(unwrap(responses[0]) || []);
        setMarkers(unwrap(responses[1]) || []);
      } else {
        setLibrary(unwrap(responses[0]) || []);
        setMine(unwrap(responses[1]) || []);
        setMarkers(unwrap(responses[2]) || []);
        setCollections(unwrap(responses[3]) || []);
      }
    } catch (e) {
      setError(errorText(e));
    } finally {
      setLoading(false);
    }
  }, [adminMode]);

  // Marker notebook data is loaded through database pagination, not by opening every reading document.
  const loadMarkerSummary = useCallback(async () => {
    try {
      const response = await axiosClient.get("/reading/marker-annotations/summary");
      setMarkerGroups(unwrap(response) || []);
    } catch (e) {
      setError(errorText(e));
    }
  }, []);

  const loadMarkerAnnotations = useCallback(async () => {
    if (!selectedMarkerId) {
      setMarkerItems([]);
      setMarkerTotal(0);
      setMarkerPageCount(1);
      return;
    }
    setMarkerItemsLoading(true);
    try {
      const response = await axiosClient.get("/reading/marker-annotations", {
        params: { markerId: selectedMarkerId, page: markerPage, limit: MARKER_PAGE_SIZE, search: markerSearch, sort: markerSort },
      });
      const result = unwrap(response);
      setMarkerItems(result?.items || []);
      setMarkerTotal(result?.total || 0);
      setMarkerPageCount(result?.pageCount || 1);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setMarkerItemsLoading(false);
    }
  }, [selectedMarkerId, markerPage, markerSearch, markerSort]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => {
    if (!adminMode && activeTab === "collections" && !selectedMarkerId) {
      void loadMarkerSummary();
    }
  }, [activeTab, adminMode, selectedMarkerId, loadMarkerSummary]);

  useEffect(() => {
    if (!adminMode && activeTab === "collections" && selectedMarkerId) {
      const timer = window.setTimeout(() => { void loadMarkerAnnotations(); }, 180);
      return () => window.clearTimeout(timer);
    }
    return undefined;
  }, [activeTab, adminMode, selectedMarkerId, loadMarkerAnnotations]);

  useEffect(() => () => {
    if (saveTimer.current) clearTimeout(saveTimer.current);
  }, []);

  const allSections = useMemo(
    () => activeDoc?.chapters.flatMap((chapter) => chapter.sections) ?? [],
    [activeDoc],
  );
  const activeSection = allSections.find((section) => section.id === activeSectionId) ?? allSections[0];
  const annotations = (activeDoc?.annotations ?? []).filter(
    (item) => item.sectionId === activeSection?.id,
  );

  const selectedMarkerGroup = markerGroups.find((group) => group.marker.id === selectedMarkerId) ?? null;
  const markerPageItems = markerItems;

  const openDocument = async (doc: Pick<ReadingDoc, "id" | "title">) => {
    try {
      const response = await axiosClient.get(adminMode ? `/reading/admin/${doc.id}` : `/reading/${doc.id}`);
      const full = unwrap(response) as ReadingDoc;
      setActiveDoc(full);
      const sections = full.chapters.flatMap((chapter) => chapter.sections);
      const saved = full.progress?.[0];
      setActiveSectionId(
        saved?.sectionId && sections.some((section) => section.id === saved.sectionId)
          ? saved.sectionId
          : sections[0]?.id ?? "",
      );
      setRestoreScrollTop(saved?.offset ?? 0);
      setSelectedText("");
      setSelectionOffsets(null);
      setWordMatches([]);
      setShowComprehension(false);
      setComprehensionAnswers({});
      setComprehensionSubmitted(false);
      setComprehensionResult(null);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const closeReader = () => {
    setActiveDoc(null);
    setSelectedText("");
    setSelectionOffsets(null);
    void load();
    if (activeTab === "collections") void loadMarkerSummary();
  };

  const addDraftQuestion = () => {
    const prompt = draftQuestionPrompt.trim();
    const options = draftQuestionOptions.split(/\r?\n/).map((option) => option.trim()).filter(Boolean);
    const correctIndex = Number(draftCorrectIndex);
    if (draftQuestions.length >= 30) {
      setError('You can add up to 30 questions to one reading.');
      return;
    }
    if (!prompt || options.length < 2 || options.length > 5 || !Number.isInteger(correctIndex) || correctIndex < 0 || correctIndex >= options.length) {
      setError("Add a question, 2–5 answer options on separate lines, and choose the correct option.");
      return;
    }
    setDraftQuestions((old) => [...old, { prompt, options, correctIndex, explanation: draftQuestionExplanation.trim() }]);
    setDraftQuestionPrompt("");
    setDraftQuestionOptions("");
    setDraftCorrectIndex("0");
    setDraftQuestionExplanation("");
    setError("");
  };

  const createDocument = async () => {
    if (!title.trim() || !content.trim()) return;
    try {
      const endpoint = adminMode ? "/reading/admin" : "/reading/mine";
      await axiosClient.post(endpoint, {
        title: title.trim(),
        description,
        content,
        type: docType,
        isPublished,
        questions: draftQuestions,
      });
      setTitle("");
      setDescription("");
      setContent("");
      setDraftQuestions([]);
      setDraftQuestionPrompt("");
      setDraftQuestionOptions("");
      setDraftCorrectIndex("0");
      setDraftQuestionExplanation("");
      setError("");
      if (!adminMode) setActiveTab("mine");
      setShowCreate(false);
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const togglePublish = async (doc: ReadingDoc) => {
    try {
      await axiosClient.patch(`/reading/admin/${doc.id}`, { isPublished: !doc.isPublished });
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const deleteDocument = async (doc: ReadingDoc) => {
    if (!window.confirm(`Delete "${doc.title}"?`)) return;
    try {
      await axiosClient.delete(adminMode ? `/reading/admin/${doc.id}` : `/reading/mine/${doc.id}`);
      await load();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const createMarker = async () => {
    if (!newMarkerName.trim()) return;
    try {
      const response = await axiosClient.post("/reading/markers", {
        name: newMarkerName.trim(),
        color: newMarkerColor,
      });
      setMarkers((old) => [...old, unwrap(response)]);
      setNewMarkerName("");
    } catch (e) {
      setError(errorText(e));
    }
  };

  const editMarker = async (marker: Marker) => {
    const name = window.prompt("Marker meaning", marker.name);
    if (name === null || !name.trim()) return;
    const color = window.prompt("Marker color (hex, for example #FDE68A)", marker.color);
    if (color === null) return;
    try {
      const response = await axiosClient.patch(`/reading/markers/${marker.id}`, {
        name: name.trim(),
        color,
      });
      const updated = unwrap(response);
      setMarkers((old) => old.map((item) => item.id === marker.id ? updated : item));
    } catch (e) {
      setError(errorText(e));
    }
  };

  const deleteMarker = async (id: string) => {
    try {
      await axiosClient.delete(`/reading/markers/${id}`);
      setMarkers((old) => old.filter((marker) => marker.id !== id));
      setMarkerGroups((old) => old.filter((group) => group.marker.id !== id));
      setMarkerItems((old) => old.filter((item) => item.marker.id !== id));
      if (chosenMarker === id) setChosenMarker("");
      if (selectedMarkerId === id) setSelectedMarkerId(null);
    } catch (e) {
      setError(errorText(e));
    }
  };

  const handleSelection = () => {
    const selection = window.getSelection();
    const root = contentRef.current;
    if (!selection || selection.isCollapsed || !root || !activeSection) return;

    const text = selection.toString().trim();
    if (!text) return;

    const range = selection.getRangeAt(0);
    if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;

    const before = range.cloneRange();
    before.selectNodeContents(root);
    before.setEnd(range.startContainer, range.startOffset);
    const start = before.toString().length;
    const rawSelected = range.toString();
    const selected = rawSelected.trim();
    const leading = rawSelected.indexOf(selected);
    const trimmedStart = start + Math.max(0, leading);

    setSelectedText(selected);
    setSelectionOffsets({ start: trimmedStart, end: trimmedStart + selected.length });
    setChosenMarker(markers[0]?.id ?? "");
    setChosenCollection(collections[0]?.id ?? "");
    setNote("");
    setWordMatches([]);
  };

  const lookupSelectedWord = async () => {
    if (!selectedText.trim()) return;
    setLookingUp(true);
    try {
      const response = await axiosClient.get("/words/search", {
        params: { q: selectedText.trim().split(/\s+/)[0] },
      });
      const result = unwrap(response);
      setWordMatches(Array.isArray(result) ? result : result?.items ?? result?.words ?? []);
    } catch {
      setWordMatches([]);
    } finally {
      setLookingUp(false);
    }
  };

  const saveAnnotation = async () => {
    if (!activeDoc || !activeSection || !selectionOffsets || !selectedText) return;
    try {
      await axiosClient.post(`/reading/${activeDoc.id}/annotations`, {
        sectionId: activeSection.id,
        selectedText,
        startOffset: selectionOffsets.start,
        endOffset: selectionOffsets.end,
        markerId: chosenMarker || null,
        collectionId: chosenCollection || null,
        note: note.trim() || null,
      });
      const response = await axiosClient.get(`/reading/${activeDoc.id}`);
      setActiveDoc(unwrap(response));
      setSelectedText("");
      setSelectionOffsets(null);
      window.getSelection()?.removeAllRanges();
    } catch (e) {
      setError(errorText(e));
    }
  };

  const removeAnnotation = async (annotationId: string) => {
    if (!activeDoc) return;
    try {
      await axiosClient.delete(`/reading/${activeDoc.id}/annotations/${annotationId}`);
      const response = await axiosClient.get(`/reading/${activeDoc.id}`);
      setActiveDoc(unwrap(response));
    } catch (e) {
      setError(errorText(e));
    }
  };

  useEffect(() => {
    if (contentRef.current && restoreScrollTop > 0) {
      contentRef.current.scrollTop = restoreScrollTop;
      setRestoreScrollTop(0);
    }
  }, [activeSectionId, activeDoc, restoreScrollTop]);

  const saveProgress = (sectionId: string, offset = 0) => {
    if (!activeDoc) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      axiosClient.post(`/reading/${activeDoc.id}/progress`, { sectionId, offset }).catch(() => undefined);
    }, 500);
  };

  const comprehensionScore = comprehensionResult?.score ?? 0;

  const submitComprehension = async () => {
    if (!activeDoc || comprehensionSubmitting) return;
    setComprehensionSubmitting(true);
    setError('');
    try {
      const response = await axiosClient.post(`/reading/${activeDoc.id}/comprehension/submit`, {
        answers: (activeDoc.questions ?? []).map((question) => ({
          questionId: question.id,
          answerIndex: comprehensionAnswers[question.id],
        })),
      });
      const result = unwrap(response) as ComprehensionResult;
      setComprehensionResult(result);
      setComprehensionSubmitted(true);
    } catch (e) {
      setError(errorText(e));
    } finally {
      setComprehensionSubmitting(false);
    }
  };

  const renderHighlightedText = () => {
    if (!activeSection) return null;
    const sorted = [...annotations].sort((a, b) => a.startOffset - b.startOffset);
    const nodes: ReactNode[] = [];
    let cursor = 0;

    sorted.forEach((annotation) => {
      if (annotation.startOffset < cursor || annotation.endOffset > activeSection.content.length) return;
      if (annotation.startOffset > cursor) {
        nodes.push(activeSection.content.slice(cursor, annotation.startOffset));
      }
      nodes.push(
        <mark
          key={annotation.id}
          title={annotation.marker?.name || annotation.collection?.name || "Saved highlight"}
          style={{
            backgroundColor: annotation.marker?.color || annotation.collection?.color || "#FDE68A",
            borderRadius: 3,
            padding: "0 1px",
          }}
        >
          {activeSection.content.slice(annotation.startOffset, annotation.endOffset)}
        </mark>,
      );
      cursor = annotation.endOffset;
    });

    if (cursor < activeSection.content.length) {
      nodes.push(activeSection.content.slice(cursor));
    }
    return nodes;
  };

  const docs = adminMode ? library : activeTab === "library" ? library : mine;

  const createCollection = async () => {
    if (!newCollectionName.trim()) return;
    try {
      const response = await axiosClient.post("/reading/collections", {
        name: newCollectionName.trim(),
        color: newCollectionColor,
      });
      const created = unwrap(response);
      setCollections((old) => [created, ...old]);
      setChosenCollection(created.id);
      setNewCollectionName("");
    } catch (e) {
      setError(errorText(e));
    }
  };

  const renameCollection = async (collection: Collection) => {
    const name = window.prompt("Collection name", collection.name);
    if (name === null || !name.trim()) return;
    try {
      const response = await axiosClient.patch(`/reading/collections/${collection.id}`, {
        name: name.trim(),
      });
      const updated = unwrap(response);
      setCollections((old) => old.map((item) => item.id === collection.id ? updated : item));
    } catch (e) {
      setError(errorText(e));
    }
  };

  const deleteCollection = async (id: string) => {
    if (!window.confirm("Delete this collection? Saved highlights will remain, but will no longer belong to this collection.")) return;
    try {
      await axiosClient.delete(`/reading/collections/${id}`);
      setCollections((old) => old.filter((item) => item.id !== id));
      if (chosenCollection === id) setChosenCollection("");
    } catch (e) {
      setError(errorText(e));
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F4EE] text-[#1B1F23]">
      {!adminMode && <UserHeader />}
      <main className={`${adminMode ? "pt-5" : "pt-24 pb-24"} mx-auto max-w-7xl px-4 md:px-8`}>
        {activeDoc ? (
          <div className={`grid gap-5 ${adminMode ? "grid-cols-1" : "xl:grid-cols-[minmax(0,1fr)_360px]"}`}>
            <section className="min-w-0">
              <button onClick={closeReader} className="mb-4 inline-flex items-center gap-2 text-sm font-semibold text-[#1F6F5C]">
                <ChevronLeft size={17} /> Back to Reading Library
              </button>
              <div className="rounded-3xl border border-[#E3DFD3] bg-white p-5 shadow-sm md:p-9">
                <div className="mb-7 flex flex-wrap items-start justify-between gap-3 border-b border-[#EEEAE0] pb-5">
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-[.18em] text-[#1F6F5C]">
                      {activeDoc.type} · {activeDoc.source === "ADMIN" ? "VOCAB LIBRARY" : "MY READING"}
                    </p>
                    <h1 className="mt-2 text-3xl font-semibold">{activeDoc.title}</h1>
                    {activeDoc.description && <p className="mt-2 max-w-2xl text-sm text-[#6F716D]">{activeDoc.description}</p>}
                  </div>
                  {!adminMode && (
                    <button
                      onClick={() => setShowMarkerSettings((value) => !value)}
                      className="inline-flex items-center gap-2 rounded-xl border border-[#E3DFD3] px-3 py-2 text-sm"
                    >
                      <Highlighter size={16} /> My markers
                    </button>
                  )}
                </div>
                {allSections.length > 1 && (
                  <div className="mb-5 flex flex-wrap gap-2">
                    {allSections.map((section, index) => (
                      <button
                        key={section.id}
                        onClick={() => {
                          setActiveSectionId(section.id);
                          saveProgress(section.id, 0);
                          if (contentRef.current) contentRef.current.scrollTop = 0;
                        }}
                        className={`rounded-full px-3 py-1.5 text-xs ${activeSection?.id === section.id ? "bg-[#1F6F5C] text-white" : "bg-[#F1F0E9] text-[#4A4F55]"}`}
                      >
                        {section.title || `Part ${index + 1}`}
                      </button>
                    ))}
                  </div>
                )}
                {activeSection && (
                  <div
                    ref={contentRef}
                    onMouseUp={handleSelection}
                    onTouchEnd={handleSelection}
                    className="reading-content max-h-[70vh] min-h-[360px] overflow-y-auto whitespace-pre-wrap text-[17px] leading-[2] text-[#303630] selection:bg-[#D6E9DF]"
                    onScroll={(event) => activeSection && saveProgress(activeSection.id, event.currentTarget.scrollTop)}
                  >
                    {renderHighlightedText()}
                  </div>
                )}
              </div>
              {!adminMode && (activeDoc.questions?.length ?? 0) > 0 && (
                <section className="mt-5 rounded-2xl border border-[#D8E5DC] bg-white p-5 shadow-sm">
                  <div className="flex flex-wrap items-center justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-wider text-[#1F6F5C]">Check your understanding</p><h2 className="mt-1 text-xl font-semibold">Reading comprehension</h2><p className="mt-1 text-sm text-[#6F716D]">{activeDoc.questions?.length} questions about this reading.</p></div><button type="button" onClick={() => { setShowComprehension((value) => !value); setComprehensionAnswers({}); setComprehensionSubmitted(false); setComprehensionResult(null); }} className="rounded-xl bg-[#1F6F5C] px-4 py-2.5 text-sm font-semibold text-white">{showComprehension ? "Close test" : "Take the test"}</button></div>
                  {showComprehension && <div className="mt-5 space-y-4">
                    {(activeDoc.questions ?? []).map((question, questionIndex) => {
                      const questionResult = comprehensionResult?.results.find((item) => item.questionId === question.id);
                      return (
                        <div key={question.id} className="rounded-xl border border-[#ECE9E1] p-4">
                          <p className="text-xs font-semibold text-[#1F6F5C]">QUESTION {questionIndex + 1}</p>
                          <h3 className="mt-2 font-medium">{question.prompt}</h3>
                          <div className="mt-3 grid gap-2 sm:grid-cols-2">
                            {question.options.map((option, optionIndex) => {
                              const chosen = comprehensionAnswers[question.id] === optionIndex;
                              const correct = questionResult?.correctIndex === optionIndex;
                              const style = comprehensionSubmitted
                                ? (correct ? "border-[#1F6F5C] bg-[#EAF2ED] text-[#1F6F5C]" : chosen ? "border-red-300 bg-red-50 text-red-700" : "border-[#E3DFD3]")
                                : (chosen ? "border-[#1F6F5C] bg-[#EAF2ED] text-[#1F6F5C]" : "border-[#E3DFD3] hover:border-[#AFC8B8]");
                              return (
                                <button
                                  key={`${question.id}-${optionIndex}`}
                                  type="button"
                                  disabled={comprehensionSubmitted}
                                  onClick={() => setComprehensionAnswers((old) => ({ ...old, [question.id]: optionIndex }))}
                                  className={`rounded-lg border px-3 py-2.5 text-left text-sm ${style}`}
                                >
                                  {option}
                                </button>
                              );
                            })}
                          </div>
                          {comprehensionSubmitted && questionResult?.explanation && (
                            <p className="mt-3 text-xs leading-5 text-[#6F716D]">{questionResult.explanation}</p>
                          )}
                        </div>
                      );
                    })}
                    {comprehensionSubmitted ? <div className="rounded-xl bg-[#F0F8F3] p-4"><p className="font-semibold text-[#1F6F5C]">Your result: {comprehensionScore} / {activeDoc.questions?.length}</p><button onClick={() => { setComprehensionAnswers({}); setComprehensionSubmitted(false); setComprehensionResult(null); }} className="mt-2 text-sm font-semibold text-[#1F6F5C]">Try again</button></div> : <button disabled={comprehensionSubmitting || (activeDoc.questions ?? []).some((question) => comprehensionAnswers[question.id] === undefined)} onClick={() => void submitComprehension()} className="rounded-xl bg-[#1F6F5C] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">{comprehensionSubmitting ? "Checking…" : "Check answers"}</button>}
                  </div>}
                </section>
              )}
            </section>

            {!adminMode && (
              <aside className="space-y-4 xl:sticky xl:top-24 xl:max-h-[calc(100vh-7rem)] xl:self-start xl:overflow-y-auto xl:pr-1">
                {selectedText && (
                  <div className="rounded-2xl border border-[#C9DCD1] bg-[#F7FBF8] p-4 shadow-sm">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-wide text-[#1F6F5C]">Selected text</p>
                        <p className="mt-1 max-h-24 overflow-y-auto break-words text-sm font-medium">“{selectedText}”</p>
                      </div>
                      <button
                        onClick={() => {
                          setSelectedText("");
                          setSelectionOffsets(null);
                          window.getSelection()?.removeAllRanges();
                        }}
                        aria-label="Close selection"
                        className="rounded-lg p-1 text-[#6F716D] hover:bg-white"
                      >
                        <X size={18} />
                      </button>
                    </div>

                    <div className="mt-4 space-y-3">
                      <label className="block text-xs font-semibold text-[#4A4F55]">Marker category</label>
                      <select
                        value={chosenMarker}
                        onChange={(event) => setChosenMarker(event.target.value)}
                        className="w-full rounded-xl border border-[#D9DED8] bg-white px-3 py-2.5 text-sm"
                      >
                        <option value="">No marker</option>
                        {markers.map((marker) => <option key={marker.id} value={marker.id}>{marker.name}</option>)}
                      </select>

                      <label className="block text-xs font-semibold text-[#4A4F55]">Collection</label>
                      <select
                        value={chosenCollection}
                        onChange={(event) => setChosenCollection(event.target.value)}
                        className="w-full rounded-xl border border-[#D9DED8] bg-white px-3 py-2.5 text-sm"
                      >
                        <option value="">No collection</option>
                        {collections.map((collection) => <option key={collection.id} value={collection.id}>{collection.name}</option>)}
                      </select>

                      <div className="rounded-xl border border-[#D8E5DC] bg-white p-3">
                        <p className="mb-2 text-xs font-semibold text-[#1F6F5C]">Create a new collection</p>
                        <div className="flex items-center gap-2">
                          <input
                            value={newCollectionName}
                            onChange={(event) => setNewCollectionName(event.target.value)}
                            maxLength={80}
                            placeholder="e.g. IELTS Vocabulary"
                            className="min-w-0 flex-1 rounded-lg border border-[#D9DED8] px-3 py-2 text-sm"
                          />
                          <input
                            type="color"
                            value={newCollectionColor}
                            onChange={(event) => setNewCollectionColor(event.target.value)}
                            className="h-10 w-11 shrink-0 cursor-pointer rounded-lg border border-[#D9DED8] p-1"
                            title="Collection color"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={createCollection}
                          disabled={!newCollectionName.trim()}
                          className="mt-2 w-full rounded-lg bg-[#1F6F5C] px-3 py-2 text-sm font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          <Plus size={15} className="mr-1 inline" /> Create collection
                        </button>
                      </div>

                      <input
                        value={note}
                        onChange={(event) => setNote(event.target.value)}
                        placeholder="Add a personal note (optional)"
                        className="w-full rounded-xl border border-[#D9DED8] bg-white px-3 py-2.5 text-sm"
                      />
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          onClick={saveAnnotation}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F6F5C] px-2 py-2.5 text-xs font-semibold text-white"
                        >
                          <BookmarkPlus size={15} /> Save highlight
                        </button>
                        <button
                          onClick={lookupSelectedWord}
                          className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#D9DED8] bg-white px-2 py-2.5 text-xs"
                        >
                          <Search size={15} /> Dictionary
                        </button>
                      </div>
                      {lookingUp && <p className="text-xs text-[#6F716D]">Searching dictionary…</p>}
                      {wordMatches.length > 0 && (
                        <div className="max-h-64 overflow-y-auto rounded-xl bg-white p-3 text-sm">
                          <p className="mb-1 font-semibold">Dictionary results</p>
                          <p className="mb-2 text-xs text-[#777970]">Compare meanings and choose the one that fits this sentence.</p>
                          {wordMatches.slice(0, 4).map((word: any, index: number) => (
                            <div key={word.id ?? index} className="border-t border-[#EEEAE0] py-2">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <b>{word.value ?? word.word ?? "Word"}</b>
                                <span className="text-[11px] text-[#1F6F5C]">{word.dictionary?.title ?? "Dictionary"}</span>
                              </div>
                              {(word.meanings ?? []).slice(0, 3).map((meaning: any, meaningIndex: number) => (
                                <div key={meaning.id ?? meaningIndex} className="mt-2">
                                  <p className="text-xs text-[#4A4F55]">{meaning.value}</p>
                                  {meaning.translations?.length > 0 && (
                                    <p className="mt-1 text-xs font-medium text-[#1F6F5C]">
                                      {meaning.translations.slice(0, 5).map((translation: any) => translation.value).join(" · ")}
                                    </p>
                                  )}
                                </div>
                              ))}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}

                <div className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                  <h2 className="font-semibold">Your highlights</h2>
                  <p className="mt-1 text-xs text-[#6F716D]">Saved only to your account</p>
                  <div className="mt-4 space-y-3">
                    {annotations.length ? annotations.map((item) => (
                      <div key={item.id} className="rounded-xl bg-[#F7F6F1] p-3">
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-sm font-medium">{item.selectedText}</p>
                          <button onClick={() => removeAnnotation(item.id)} className="text-[#9B5148]" title="Remove highlight">
                            <Trash2 size={15} />
                          </button>
                        </div>
                        {item.marker && (
                          <p className="mt-2 flex items-center gap-2 text-xs text-[#6F716D]">
                            <span className="h-3 w-3 rounded-sm" style={{ backgroundColor: item.marker.color }} />
                            {item.marker.name}
                          </p>
                        )}
                        {item.collection && (
                          <p className="mt-2 flex items-center gap-2 text-xs text-[#1F6F5C]">
                            <span className="h-2.5 w-2.5 rounded-full" style={{ backgroundColor: item.collection.color }} />
                            {item.collection.name}
                          </p>
                        )}
                        {item.note && <p className="mt-2 text-xs text-[#6F716D]">{item.note}</p>}
                      </div>
                    )) : (
                      <p className="text-sm text-[#8A8B84]">Select a word or sentence to create your first highlight.</p>
                    )}
                  </div>
                </div>

                {showMarkerSettings && (
                  <div className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                    <h2 className="font-semibold">Custom marker categories</h2>
                    <div className="mt-3 space-y-2">
                      {markers.map((marker) => (
                        <div key={marker.id} className="flex items-center gap-2 rounded-lg bg-[#F7F6F1] p-2">
                          <span className="h-5 w-5 rounded" style={{ backgroundColor: marker.color }} />
                          <span className="flex-1 text-sm">{marker.name}</span>
                          <button onClick={() => editMarker(marker)} className="text-[#1F6F5C]" title="Edit marker">
                            <Highlighter size={14} />
                          </button>
                          <button onClick={() => deleteMarker(marker.id)} className="text-[#9B5148]" title="Delete marker">
                            <Trash2 size={14} />
                          </button>
                        </div>
                      ))}
                    </div>
                    <div className="mt-4 space-y-2">
                      <input
                        value={newMarkerName}
                        onChange={(event) => setNewMarkerName(event.target.value)}
                        placeholder="Marker meaning"
                        className="w-full rounded-lg border border-[#D9DED8] px-3 py-2 text-sm"
                      />
                      <div className="flex items-center gap-3">
                        <input type="color" value={newMarkerColor} onChange={(event) => setNewMarkerColor(event.target.value)} className="h-9 w-12" />
                        <button onClick={createMarker} disabled={!newMarkerName.trim()} className="rounded-lg bg-[#1F6F5C] px-3 py-2 text-sm text-white disabled:opacity-40">
                          Add marker
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </aside>
            )}
          </div>
        ) : (
          <>
            <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-xs font-semibold uppercase tracking-[.2em] text-[#1F6F5C]">VOCAB READING SPACE</p>
                <h1 className="mt-2 text-3xl font-semibold md:text-4xl">{adminMode ? "Reading Management" : "Personal Reading"}</h1>
                <p className="mt-2 max-w-2xl text-sm text-[#6F716D]">
                  {adminMode ? "Publish reading materials for the Vocab community." : "Read, explore new vocabulary and build your personal reading notebook."}
                </p>
              </div>
              {(adminMode || activeTab === "mine") && (
                <button
                  onClick={() => { setShowCreate((value) => !value); setError(""); }}
                  className="inline-flex items-center gap-2 rounded-xl bg-[#1F6F5C] px-4 py-3 text-sm font-semibold text-white"
                >
                  {showCreate ? <X size={17} /> : <Plus size={17} />}
                  {showCreate ? "Close form" : adminMode ? "Add library content" : "Create reading"}
                </button>
              )}
            </div>

            {error && (
              <div className="mb-4 rounded-xl border border-[#E8C8C2] bg-[#FFF5F2] p-3 text-sm text-[#934B40]">
                {error}
                <button onClick={() => setError("")} className="float-right"><X size={16} /></button>
              </div>
            )}

            {showCreate && (adminMode || activeTab === "mine") && (
              <div className="mb-7 rounded-2xl border border-[#D8E5DC] bg-white p-5 shadow-sm">
                <div className="mb-4 flex items-center justify-between">
                  <h2 className="text-lg font-semibold">{adminMode ? "Publish reading material" : "Create your reading"}</h2>
                  <button onClick={() => setShowCreate(false)} aria-label="Close create form"><X size={18} /></button>
                </div>
                <div className="grid gap-3 md:grid-cols-2">
                  <input value={title} onChange={(event) => setTitle(event.target.value)} placeholder="Document title" className="rounded-xl border border-[#D9DED8] px-3 py-3 text-sm" />
                  <select value={docType} onChange={(event) => setDocType(event.target.value as "QUICK" | "ARTICLE" | "BOOK")} className="rounded-xl border border-[#D9DED8] bg-white px-3 py-3 text-sm">
                    <option value="QUICK">Quick text</option>
                    <option value="ARTICLE">Article</option>
                    <option value="BOOK">Book</option>
                  </select>
                </div>
                <input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Short description (optional)" className="mt-3 w-full rounded-xl border border-[#D9DED8] px-3 py-3 text-sm" />
                <textarea value={content} onChange={(event) => setContent(event.target.value)} placeholder="Paste or write your reading content here. Separate paragraphs with an empty line. Long content is divided into reader sections automatically." rows={9} className="mt-3 w-full rounded-xl border border-[#D9DED8] px-3 py-3 text-sm leading-6" />
                <div className="mt-5 rounded-2xl border border-[#E3DFD3] bg-[#FAFAF7] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div><h3 className="font-semibold">Reading comprehension questions</h3><p className="mt-1 text-xs text-[#6F716D]">Optional. Add questions users can answer after reading. No AI is required.</p></div>
                    <span className="rounded-full bg-white px-3 py-1 text-xs text-[#6F716D]">{draftQuestions.length} added</span>
                  </div>
                  <input value={draftQuestionPrompt} onChange={(event) => setDraftQuestionPrompt(event.target.value)} maxLength={500} placeholder="Question, e.g. What is the main reason the character visits the library?" className="mt-3 w-full rounded-xl border border-[#D9DED8] bg-white px-3 py-2.5 text-sm" />
                  <textarea value={draftQuestionOptions} onChange={(event) => setDraftQuestionOptions(event.target.value)} rows={4} placeholder={'One answer option per line\nFirst option\nSecond option\nThird option'} className="mt-2 w-full rounded-xl border border-[#D9DED8] bg-white px-3 py-2.5 text-sm" />
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <label className="text-xs text-[#6F716D]">Correct answer
                      <select value={draftCorrectIndex} onChange={(event) => setDraftCorrectIndex(event.target.value)} className="mt-1 w-full rounded-lg border border-[#D9DED8] bg-white px-3 py-2 text-sm">
                        {draftQuestionOptions.split(/\r?\n/).map((option) => option.trim()).filter(Boolean).slice(0, 5).map((option, index) => <option key={`${index}-${option}`} value={index}>{index + 1}. {option}</option>)}
                      </select>
                    </label>
                    <label className="text-xs text-[#6F716D]">Explanation (optional)
                      <input value={draftQuestionExplanation} onChange={(event) => setDraftQuestionExplanation(event.target.value)} maxLength={2000} placeholder="Why this answer is correct" className="mt-1 w-full rounded-lg border border-[#D9DED8] bg-white px-3 py-2 text-sm" />
                    </label>
                  </div>
                  <button type="button" onClick={addDraftQuestion} className="mt-3 rounded-lg border border-[#1F6F5C] px-4 py-2 text-sm font-semibold text-[#1F6F5C]">Add question</button>
                  {draftQuestions.length > 0 && <div className="mt-3 space-y-2">{draftQuestions.map((question, index) => <div key={`${question.prompt}-${index}`} className="flex items-start justify-between gap-3 rounded-lg bg-white p-3 text-sm"><div><p className="font-medium">{index + 1}. {question.prompt}</p><p className="mt-1 text-xs text-[#6F716D]">{question.options.length} options · Correct: {question.options[question.correctIndex]}</p></div><button type="button" onClick={() => setDraftQuestions((old) => old.filter((_, itemIndex) => itemIndex !== index))} className="text-[#9B5148]">Remove</button></div>)}</div>}
                </div>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#777970]">
                    {content.trim().length.toLocaleString()} characters · {content.trim() ? content.trim().split(/\s+/).length : 0} words
                  </p>
                  {adminMode && (
                    <label className="flex items-center gap-2 text-sm">
                      <input type="checkbox" checked={isPublished} onChange={(event) => setIsPublished(event.target.checked)} />
                      Publish immediately
                    </label>
                  )}
                  <button disabled={!title.trim() || !content.trim()} onClick={createDocument} className="rounded-xl bg-[#1F6F5C] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
                    Save {adminMode ? "content" : "reading"}
                  </button>
                </div>
              </div>
            )}

            {!showCreate && <>
              {!adminMode && (
                <div className="mb-5 flex flex-wrap gap-2">
                  <button onClick={() => setActiveTab("library")} className={`rounded-full px-4 py-2 text-sm ${activeTab === "library" ? "bg-[#1F6F5C] text-white" : "bg-white text-[#4A4F55]"}`}>
                    <Library className="mr-1 inline" size={15} /> Vocab Library
                  </button>
                  <button onClick={() => setActiveTab("mine")} className={`rounded-full px-4 py-2 text-sm ${activeTab === "mine" ? "bg-[#1F6F5C] text-white" : "bg-white text-[#4A4F55]"}`}>
                    <LockKeyhole className="mr-1 inline" size={15} /> My Reading
                  </button>
                  <button onClick={() => setActiveTab("collections")} className={`rounded-full px-4 py-2 text-sm ${activeTab === "collections" ? "bg-[#1F6F5C] text-white" : "bg-white text-[#4A4F55]"}`}>
                    <BookmarkPlus className="mr-1 inline" size={15} /> My Collections
                  </button>
                </div>
              )}

              {!adminMode && activeTab === "collections" ? (
                <section className="space-y-7">
                  {!selectedMarkerGroup && (
                    <div className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                      <h2 className="text-xl font-semibold">Your private collections</h2>
                      <p className="mt-1 text-sm text-[#6F716D]">Only you can see these collections and the words or sentences saved inside them.</p>
                      <div className="mt-4 grid gap-2 sm:grid-cols-[1fr_auto_auto]">
                        <input
                          value={newCollectionName}
                          onChange={(event) => setNewCollectionName(event.target.value)}
                          maxLength={80}
                          placeholder="e.g. Selected Words, IELTS Vocabulary"
                          className="rounded-xl border border-[#D9DED8] px-3 py-2.5 text-sm"
                        />
                        <input type="color" value={newCollectionColor} onChange={(event) => setNewCollectionColor(event.target.value)} className="h-11 w-full rounded-lg border border-[#D9DED8] p-1 sm:w-16" />
                        <button onClick={createCollection} disabled={!newCollectionName.trim()} className="rounded-xl bg-[#1F6F5C] px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-40">
                          Create collection
                        </button>
                      </div>
                    </div>
                  )}

                  <section className="space-y-4">
                    {selectedMarkerGroup ? (
                      <div className="space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedMarkerId(null);
                              setMarkerSearch("");
                              setMarkerPage(1);
                            }}
                            className="inline-flex items-center gap-2 text-sm font-semibold text-[#1F6F5C] hover:underline"
                          >
                            <ChevronLeft size={17} /> Back to marker categories
                          </button>
                          <span className="text-xs text-[#6F716D]">{selectedMarkerGroup.count.toLocaleString()} saved items</span>
                        </div>

                        <div className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                          <div className="flex flex-wrap items-center gap-3">
                            <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: selectedMarkerGroup.marker.color }} />
                            <h2 className="text-2xl font-semibold">{selectedMarkerGroup.marker.name}</h2>
                            <span className="rounded-full bg-[#F1F0E9] px-3 py-1 text-xs text-[#4A4F55]">
                              {selectedMarkerGroup.count.toLocaleString()} items
                            </span>
                          </div>
                          <p className="mt-2 text-sm text-[#6F716D]">All words and expressions saved with this marker.</p>

                          <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_220px]">
                            <div className="relative">
                              <Search size={17} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-[#8A8B84]" />
                              <input
                                value={markerSearch}
                                onChange={(event) => {
                                  setMarkerSearch(event.target.value);
                                  setMarkerPage(1);
                                }}
                                placeholder="Search words, notes or reading titles..."
                                className="w-full rounded-xl border border-[#D9DED8] bg-white py-3 pl-10 pr-3 text-sm outline-none focus:border-[#1F6F5C]"
                              />
                            </div>
                            <select
                              value={markerSort}
                              onChange={(event) => {
                                setMarkerSort(event.target.value as MarkerSortMode);
                                setMarkerPage(1);
                              }}
                              className="rounded-xl border border-[#D9DED8] bg-white px-3 py-3 text-sm"
                            >
                              <option value="recent">Recently added</option>
                              <option value="oldest">Oldest first</option>
                              <option value="az">Word: A–Z</option>
                              <option value="za">Word: Z–A</option>
                            </select>
                          </div>
                        </div>

                        {markerItemsLoading ? (
                          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#6F716D]">Loading marked words…</div>
                        ) : markerPageItems.length > 0 ? (
                          <div className="space-y-3">
                            {markerPageItems.map(({ annotation, document, sectionContent }) => {
                              const from = Math.max(0, annotation.startOffset - 90);
                              const to = Math.min(sectionContent.length, annotation.endOffset + 90);
                              const context = sectionContent.slice(from, to);
                              const savedDate = annotation.createdAt ? new Date(annotation.createdAt) : null;
                              const validSavedDate = savedDate && !Number.isNaN(savedDate.getTime());

                              return (
                                <article key={`${document.id}-${annotation.id}`} className="rounded-2xl border border-[#E3DFD3] bg-white p-4 shadow-sm sm:p-5">
                                  <div className="flex flex-wrap items-start justify-between gap-3">
                                    <div className="min-w-0 flex-1">
                                      <h3 className="break-words text-base font-semibold">{annotation.selectedText}</h3>
                                      {validSavedDate && (
                                        <p className="mt-1 text-[11px] text-[#8A8B84]">
                                          Saved {savedDate!.toLocaleDateString()}
                                        </p>
                                      )}
                                    </div>
                                    <span className="shrink-0 rounded-full px-2.5 py-1 text-[11px] font-medium" style={{ backgroundColor: `${selectedMarkerGroup.marker.color}22`, color: "#4A4F55" }}>
                                      {selectedMarkerGroup.marker.name}
                                    </span>
                                  </div>

                                  {context && (
                                    <p className="mt-3 rounded-xl bg-[#F7F6F1] p-3 text-sm leading-6 text-[#6F716D]">
                                      {context}
                                    </p>
                                  )}

                                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                                    <div className="min-w-0">
                                      <p className="truncate text-xs font-medium text-[#1F6F5C]">{document.title}</p>
                                      {annotation.collection && (
                                        <p className="mt-1 text-[11px] text-[#777970]">Also in: {annotation.collection.name}</p>
                                      )}
                                      {annotation.note && (
                                        <p className="mt-1 break-words text-xs text-[#6F716D]">Note: {annotation.note}</p>
                                      )}
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() => openDocument(document)}
                                      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#EAF2ED] px-3 py-2 text-xs font-semibold text-[#1F6F5C] hover:bg-[#DCEBE2]"
                                    >
                                      <BookOpen size={14} /> Open reading
                                    </button>
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        ) : (
                          <div className="rounded-2xl border border-dashed border-[#D8D4C8] bg-white p-10 text-center">
                            <Search className="mx-auto text-[#8A8B84]" size={25} />
                            <p className="mt-3 text-sm font-medium">No matching saved items</p>
                            <p className="mt-1 text-xs text-[#6F716D]">Try another word, note or reading title.</p>
                          </div>
                        )}

                        {markerTotal > 0 && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#E3DFD3] bg-white p-4">
                            <p className="text-xs text-[#6F716D]">
                              Showing {(markerPage - 1) * MARKER_PAGE_SIZE + 1}–{Math.min(markerPage * MARKER_PAGE_SIZE, markerTotal)} of {markerTotal.toLocaleString()}
                            </p>
                            <div className="flex items-center gap-2">
                              <button
                                type="button"
                                disabled={markerPage <= 1}
                                onClick={() => setMarkerPage((page) => Math.max(1, page - 1))}
                                className="rounded-lg border border-[#D9DED8] px-3 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Previous
                              </button>
                              <span className="min-w-20 text-center text-xs text-[#4A4F55]">Page {markerPage} of {markerPageCount}</span>
                              <button
                                type="button"
                                disabled={markerPage >= markerPageCount}
                                onClick={() => setMarkerPage((page) => Math.min(markerPageCount, page + 1))}
                                className="rounded-lg border border-[#D9DED8] px-3 py-2 text-xs font-medium disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Next
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    ) : (
                      <>
                        <div>
                          <h2 className="text-xl font-semibold">Marker categories</h2>
                          <p className="mt-1 text-sm text-[#6F716D]">Choose a marker to open its own notebook. Search and browse saved items there without extending this page endlessly.</p>
                        </div>

                        {markerItemsLoading ? (
                          <div className="rounded-2xl bg-white p-8 text-center text-sm text-[#6F716D]">Loading marked words…</div>
                        ) : markerGroups.length > 0 ? (
                          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                            {markerGroups.map((group) => {
                              return (
                                <button
                                  type="button"
                                  key={group.marker.id}
                                  onClick={() => {
                                    setSelectedMarkerId(group.marker.id);
                                    setMarkerSearch("");
                                    setMarkerSort("recent");
                                    setMarkerPage(1);
                                  }}
                                  className="rounded-2xl border border-[#E3DFD3] bg-white p-5 text-left shadow-sm transition hover:-translate-y-0.5 hover:border-[#B8D0C2] hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#1F6F5C]"
                                >
                                  <div className="flex items-center gap-3">
                                    <span className="h-4 w-4 shrink-0 rounded-full" style={{ backgroundColor: group.marker.color }} />
                                    <h3 className="font-semibold">{group.marker.name}</h3>
                                    <span className="ml-auto rounded-full bg-[#F1F0E9] px-2.5 py-1 text-xs text-[#4A4F55]">{group.count.toLocaleString()}</span>
                                  </div>
                                  <p className="mt-4 rounded-lg bg-[#F7F6F1] px-3 py-2 text-sm text-[#6F716D]">Browse saved words, expressions and their original reading context.</p>
                                  <div className="mt-4 flex items-center justify-between text-xs font-semibold text-[#1F6F5C]">
                                    <span>Open marker notebook</span>
                                    <span aria-hidden="true">→</span>
                                  </div>
                                </button>
                              );
                            })}
                          </div>
                        ) : (
                          <p className="rounded-xl border border-dashed border-[#D8D4C8] bg-white p-8 text-center text-sm text-[#6F716D]">
                            No marked words yet. While reading, select a word or sentence, choose a marker, and save the highlight.
                          </p>
                        )}
                      </>
                    )}
                  </section>

                  {!selectedMarkerGroup && <section className="space-y-4">
                    <div>
                      <h2 className="text-xl font-semibold">My custom collections</h2>
                      <p className="mt-1 text-sm text-[#6F716D]">Your own folders, such as IELTS Vocabulary or Academic English.</p>
                    </div>
                    {collections.length > 0 ? (
                      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                        {collections.map((collection) => (
                          <article key={collection.id} className="rounded-2xl border border-[#E3DFD3] bg-white p-5">
                            <div className="flex items-start justify-between gap-3">
                              <div className="flex items-center gap-3">
                                <span className="h-4 w-4 rounded-full" style={{ backgroundColor: collection.color }} />
                                <h3 className="font-semibold">{collection.name}</h3>
                              </div>
                              <div className="flex gap-2">
                                <button onClick={() => renameCollection(collection)} className="text-sm text-[#1F6F5C]">Rename</button>
                                <button onClick={() => deleteCollection(collection.id)} className="text-sm text-[#9B5148]">Delete</button>
                              </div>
                            </div>
                            <p className="mt-3 text-sm text-[#6F716D]">{collection._count?.annotations ?? collection.annotations?.length ?? 0} saved items</p>
                            <div className="mt-4 space-y-2">
                              {(collection.annotations ?? []).slice(0, 8).map((item) => {
                                const from = Math.max(0, item.startOffset - 65);
                                const to = Math.min(item.section.content.length, item.endOffset + 65);
                                const context = item.section.content.slice(from, to);
                                return (
                                  <div key={item.id} className="rounded-xl bg-[#F7F6F1] p-3">
                                    <p className="text-sm font-semibold">{item.selectedText}</p>
                                    <p className="mt-1 text-xs leading-5 text-[#6F716D]">{context}</p>
                                    <p className="mt-2 text-[11px] text-[#1F6F5C]">{item.document.title}</p>
                                    {item.note && <p className="mt-1 text-xs text-[#777970]">Note: {item.note}</p>}
                                  </div>
                                );
                              })}
                              {(collection._count?.annotations ?? 0) > 8 && <p className="text-xs text-[#6F716D]">Showing the latest 8 saved items.</p>}
                            </div>
                          </article>
                        ))}
                      </div>
                    ) : (
                      <p className="rounded-xl border border-dashed border-[#D8D4C8] bg-white p-8 text-center text-sm text-[#6F716D]">
                        You have no custom collections yet. Create one above or from the highlight panel while reading.
                      </p>
                    )}
                  </section>}
                </section>
              ) : loading ? (
                <div className="rounded-2xl bg-white p-10 text-center text-sm text-[#6F716D]">Loading reading materials…</div>
              ) : docs.length === 0 ? (
                <div className="rounded-2xl border border-dashed border-[#D8D4C8] bg-white p-12 text-center">
                  <BookOpen className="mx-auto text-[#1F6F5C]" size={34} />
                  <h2 className="mt-3 text-lg font-semibold">
                    {adminMode ? "No reading materials yet" : activeTab === "library" ? "The library is waiting for its first story" : "Your reading space is empty"}
                  </h2>
                  <p className="mx-auto mt-2 max-w-md text-sm text-[#6F716D]">
                    {adminMode ? "Add an article, story or book to make it available to users." : "Start with a short paragraph, paste an article or create a longer book."}
                  </p>
                </div>
              ) : (
                <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                  {docs.map((doc) => (
                    <article key={doc.id} className="flex min-h-56 flex-col rounded-2xl border border-[#E3DFD3] bg-white p-5 shadow-sm">
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-full bg-[#EAF2ED] px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-[#1F6F5C]">{doc.type}</span>
                        {adminMode && (
                          <button onClick={() => togglePublish(doc)} className={`rounded-full px-2 py-1 text-[11px] ${doc.isPublished ? "bg-[#EAF2ED] text-[#1F6F5C]" : "bg-[#F4ECDD] text-[#87652C]"}`}>
                            {doc.isPublished ? "Published · Unpublish" : "Draft · Publish"}
                          </button>
                        )}
                      </div>
                      <h2 className="mt-4 text-xl font-semibold">{doc.title}</h2>
                      <p className="mt-2 line-clamp-3 text-sm leading-6 text-[#6F716D]">
                        {doc.description || doc.chapters?.[0]?.sections?.[0]?.content?.slice(0, 150) || "Reading material"}
                      </p>
                      <div className="mt-auto flex items-center justify-between pt-5">
                        <span className="text-xs text-[#8A8B84]">
                          {doc.chapters?.reduce((count, chapter) => count + chapter.sections.length, 0) || 0} sections
                        </span>
                        <div className="flex gap-2">
                          <button onClick={() => openDocument(doc)} className="rounded-lg bg-[#1F6F5C] px-3 py-2 text-sm font-semibold text-white">
                            {adminMode ? "Preview" : "Read"}
                          </button>
                          {(adminMode || activeTab === "mine") && (
                            <button onClick={() => deleteDocument(doc)} title="Delete" className="rounded-lg border border-[#E3DFD3] px-3 text-[#9B5148]">
                              <Trash2 size={15} />
                            </button>
                          )}
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </>}
          </>
        )}
      </main>
    </div>
  );
}
