
import { useEffect, useMemo, useState } from "react";
import axiosClient from "../api/axios";

export type LearningStatus = "new" | "learning" | "mastered";

export interface IFound {
    id: number;
    value: string;

    part_of_speech?: {
        title: string;
        short_title: string;
    };

    dictionary?: {
        id: number;
        title: string;
    };

    pronunciations?: {
        value: string;
    }[];

    translations: {
        value: string;
        notes?: string | null;
    }[];

    meanings: {
        cefr_level?: string | null;
        translations: {
            value: string;
        }[];
    }[];

    userWordProgresses?: {
        status: LearningStatus;
    }[];
}

interface SearchState {
    key: string;
    items: IFound[];
    page: number;
    hasMore: boolean;
    error: boolean;
}

export function useWordSearch(
    params: Record<string, string | undefined>,
    enabled: boolean
) {
    const key = useMemo(() => JSON.stringify(params), [params]);

    const [state, setState] = useState<SearchState>({
        key: "",
        items: [],
        page: 1,
        hasMore: false,
        error: false,
    });

    const [page, setPage] = useState({
        key,
        number: 1,
    });

    const number = page.key === key ? page.number : 1;

    useEffect(() => {
        if (!enabled) return;

        let active = true;
        const controller = new AbortController();

        const timer = window.setTimeout(() => {
            axiosClient
                .get("/words/search", {
                    params: {
                        ...JSON.parse(key),
                        page: number,
                    },
                    signal: controller.signal,
                })
                .then((res) => {
                    const list: IFound[] = res.data.data ?? [];

                    if (active) {
                        setState((old) => ({
                            key,
                            page: number,
                            items:
                                number > 1 && old.key === key
                                    ? [...old.items, ...list]
                                    : list,
                            hasMore: list.length === 20,
                            error: false,
                        }));
                    }
                })
                .catch((error) => {
                    if (
                        active &&
                        error.code !== "ERR_CANCELED"
                    ) {
                        setState({
                            key,
                            page: number,
                            items: [],
                            hasMore: false,
                            error: true,
                        });
                    }
                });
        }, 250);

        return () => {
            active = false;
            window.clearTimeout(timer);
            controller.abort();
        };
    }, [key, number, enabled]);

    const loading =
        enabled &&
        (state.key !== key || state.page !== number);

    return {
        items: state.key === key ? state.items : [],
        hasMore:
            !loading &&
            state.key === key &&
            state.hasMore,
        error: state.key === key && state.error,
        loading,
        more: () =>
            setPage({
                key,
                number: number + 1,
            }),
    };
}
