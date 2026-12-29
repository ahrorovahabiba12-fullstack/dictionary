import { Fragment, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router";

import GameSetup from "./GameSetup";
import { getGameWords, reportAnswer, useCountdown } from "./gameTools";
import Detective from "./Detective";
import TypingAttack from "./TypingAttack";
import UserHeader from "../components/UserHeader";

interface IWord {
    id: number;
    value: string;
    meanings: { id: number; value: string }[];
}

interface IQuestion {
    id: number;
    prompt: string;
    answer: string;
    options: string[];
}

function Quiz({
    ids,
    seconds,
}: {
    ids: number[];
    seconds: number;
}) {
    const [questions, setQuestions] = useState<IQuestion[]>([]);
    const [index, setIndex] = useState(0);
    const [score, setScore] = useState(0);
    const [selected, setSelected] = useState("");
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState("");

    useEffect(() => {
        let active = true;

        setLoading(true);
        setError("");

        getGameWords(ids)
            .then((res) => res.data.data)
            .then((details: IWord[]) => {
                if (!active) return;

                const available = details
                    .filter((word) => word.meanings?.length > 0)
                    .map((word) => ({
                        id: word.id,
                        prompt: word.meanings[0].value,
                        answer: word.value,
                    }));

                const generated = available.map((item) => {
                    const otherAnswers = available
                        .filter(
                            (candidate) =>
                                candidate.answer !== item.answer
                        )
                        .map((candidate) => candidate.answer);

                    const shuffled = [...otherAnswers]
                        .sort(() => Math.random() - 0.5)
                        .slice(0, 3);

                    const options = [...shuffled, item.answer]
                        .sort(() => Math.random() - 0.5);

                    return {
                        id: item.id,
                        prompt: item.prompt,
                        answer: item.answer,
                        options,
                    };
                });

                setQuestions(generated);
                setIndex(0);
                setScore(0);
                setSelected("");
            })
            .catch((err) => {
                if (!active) return;

                setError(
                    err.response?.data?.message ||
                    "Savollarni yuklab bo‘lmadi."
                );
            })
            .finally(() => {
                if (active) setLoading(false);
            });

        return () => {
            active = false;
        };
    }, [ids]);

    const question = questions[index];

    const left = useCountdown(
        seconds,
        index,
        Boolean(question) && !selected,
        () => {
            if (!question || selected) return;

            setSelected("time-out");
            reportAnswer(question.id, false);
        }
    );

    const chooseAnswer = (answer: string) => {
        if (selected || !question) return;

        setSelected(answer);
        reportAnswer(question.id, answer === question.answer);

        if (answer === question.answer) {
            setScore((prev) => prev + 1);
        }
    };

    const nextQuestion = () => {
        setSelected("");
        setIndex((prev) => prev + 1);
    };

    const restart = () => {
        setIndex(0);
        setScore(0);
        setSelected("");
    };

    return (
        <>
            {loading ? (
                <p className="mt-8 rounded-2xl border border-[#E3DFD3] bg-white p-6 text-[#4A4F55]">
                    Loading questions...
                </p>
            ) : error ? (
                <p className="mt-8 rounded-2xl border border-red-200 bg-red-50 p-6 text-red-700">
                    {error}
                </p>
            ) : questions.length === 0 ? (
                <p className="mt-8 rounded-2xl border border-[#E3DFD3] bg-white p-6 text-[#4A4F55]">
                    No words with meanings are available yet. Add meanings in
                    the admin panel first.
                </p>
            ) : index >= questions.length ? (
                <section className="mt-8 rounded-2xl border border-[#E3DFD3] bg-white p-8 text-center">
                    <h2 className="text-2xl font-semibold text-[#1B1F23]">
                        Quiz completed
                    </h2>

                    <p className="mt-3 text-lg text-[#4A4F55]">
                        Your score: {score} / {questions.length}
                    </p>

                    <button
                        onClick={restart}
                        className="mt-6 rounded-full bg-[#1F6F5C] px-6 py-3 font-semibold text-white"
                    >
                        Try again
                    </button>
                </section>
            ) : (
                <section className="mt-8 rounded-2xl border border-[#E3DFD3] bg-white p-6 md:p-8">
                    <div className="flex items-center justify-between text-sm text-[#4A4F55]">
                        <span>
                            Question {index + 1} / {questions.length}
                        </span>

                        <span>
                            {seconds > 0 && `⏱ ${left}s · `}
                            Score: {score}
                        </span>
                    </div>

                    <div className="mt-6 rounded-xl bg-[#EFE9DC] p-6">
                        <p className="text-xs font-semibold uppercase tracking-wider text-[#4A4F55]">
                            Meaning
                        </p>

                        <h2 className="mt-2 text-2xl font-semibold text-[#1B1F23]">
                            {question.prompt}
                        </h2>
                    </div>

                    <div className="mt-5 grid gap-3 sm:grid-cols-2">
                        {question.options.map((option) => (
                            <button
                                key={option}
                                onClick={() => chooseAnswer(option)}
                                disabled={Boolean(selected)}
                                className={`rounded-xl border px-4 py-4 text-left font-medium transition ${selected && option === question.answer
                                        ? "border-[#1F6F5C] bg-[#E3EFEA] text-[#1F6F5C]"
                                        : selected === option
                                            ? "border-red-300 bg-red-50 text-red-700"
                                            : "border-[#E3DFD3] text-[#1B1F23] hover:border-[#1F6F5C]"
                                    }`}
                            >
                                {option}
                            </button>
                        ))}
                    </div>

                    {selected && (
                        <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
                            <p
                                className={
                                    selected === question.answer
                                        ? "text-[#1F6F5C]"
                                        : "text-red-700"
                                }
                            >
                                {selected === question.answer
                                    ? "Correct!"
                                    : `Correct answer: ${question.answer}`}
                            </p>

                            <button
                                onClick={nextQuestion}
                                className="rounded-full bg-[#1F6F5C] px-6 py-3 font-semibold text-white"
                            >
                                Next
                            </button>
                        </div>
                    )}
                </section>
            )}
        </>
    );
}

const modes = {
    typing: {
        tab: "Typing attack",
        title: "Typing attack",
        text: "Type the English word before it reaches your city.",
    },
    detective: {
        tab: "Detective",
        title: "Word detective",
        text: "Guess the hidden word. Fewer clues, more points.",
    },
    quiz: {
        tab: "Quiz",
        title: "Word quiz",
        text: "Choose the word that matches the meaning.",
    },
};

export default function Games() {
    const navigate = useNavigate();

    const [picked, setPicked] = useState<
        { id: number; value: string }[]
    >([]);

    const [times, setTimes] = useState({
        typing: 8,
        detective: 0,
        quiz: 0,
    });

    const [mode, setMode] =
        useState<keyof typeof modes>("typing");

    // Tanlangan so'zlarning ID larini barqaror saqlash
    const selectedIds = useMemo(
        () => picked.map((p) => p.id),
        [picked]
    );

    return (
        <main className="min-h-screen bg-[#F6F4EE] px-5 pb-10 pt-[104px]">
            <UserHeader />

            <div className="mx-auto max-w-3xl">
                {/* Game title and multiplayer button */}
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <div>
                        <h1 className="text-4xl font-semibold text-[#1B1F23]">
                            {modes[mode].title}
                        </h1>

                        <p className="mt-2 text-[#4A4F55]">
                            {modes[mode].text}
                        </p>
                    </div>

                    <button
                        onClick={() => navigate("/multiplayer")}
                        className="rounded-full bg-[#1F6F5C] px-6 py-3 font-semibold text-white transition hover:bg-[#185747]"
                    >
                        Play Multiplayer
                    </button>
                </div>

                {/* Game mode buttons */}
                <div className="mt-4 flex flex-wrap gap-2">
                    {(Object.keys(modes) as (keyof typeof modes)[]).map(
                        (item) => (
                            <button
                                key={item}
                                onClick={() => setMode(item)}
                                className={`rounded-full border px-5 py-2 text-sm ${mode === item
                                        ? "border-[#1F6F5C] bg-[#E3EFEA] font-semibold text-[#1F6F5C]"
                                        : "border-[#CFCABA] text-[#1B1F23]"
                                    }`}
                            >
                                {modes[item].tab}
                            </button>
                        )
                    )}
                </div>

                {/* Game setup */}
                <GameSetup
                    picked={picked}
                    onChange={setPicked}
                    seconds={times[mode]}
                    onSeconds={(value) =>
                        setTimes((prev) => ({
                            ...prev,
                            [mode]: value,
                        }))
                    }
                    typing={mode === "typing"}
                    noTime={mode === "detective"}
                />

                {/* Selected game */}
                <Fragment
                    key={`${mode}-${times[mode]}-${selectedIds.join()}`}
                >
                    {mode === "typing" ? (
                        <TypingAttack
                            ids={selectedIds}
                            seconds={times.typing}
                        />
                    ) : mode === "detective" ? (
                        <Detective
                            ids={selectedIds}
                        />
                    ) : (
                        <Quiz
                            ids={selectedIds}
                            seconds={times.quiz}
                        />
                    )}
                </Fragment>
            </div>
        </main>
    );
}
