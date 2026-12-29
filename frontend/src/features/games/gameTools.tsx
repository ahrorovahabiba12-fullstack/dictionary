import { useEffect, useState } from "react";
import axiosClient from "../api/axios";

// Tanlangan so'zlar; bo'sh bo'lsa tasodifiy so'zlar olinadi
export async function getGameWords(ids: number[]) {
    if (ids.length === 0) return axiosClient.get("/words/random");
    const list = await Promise.all(ids.map((id) => axiosClient.get(`/words/${id}`).then((res) => res.data.data)));
    return { data: { data: list } };
}

export function reportAnswer(wordId: number, correct: boolean) {
    axiosClient.post("/progress/answer", { word_id: wordId, correct }).catch((err) => console.error("Status saqlanmadi", err));
}

// seconds = 0 bo'lsa vaqt cheklanmaydi
export function useCountdown(seconds: number, resetKey: unknown, running: boolean, onEnd: () => void) {
    const [left, setLeft] = useState(seconds);
    useEffect(() => { setLeft(seconds); }, [seconds, resetKey]);
    useEffect(() => {
        if (!seconds || !running) return;
        if (left <= 0) { onEnd(); return; }
        const timer = setTimeout(() => setLeft(left - 1), 1000);
        return () => clearTimeout(timer);
    }, [left, running, seconds]);
    return left;
}
