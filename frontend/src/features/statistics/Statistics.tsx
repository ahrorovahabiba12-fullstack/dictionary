import { useEffect, useMemo, useState } from "react";
import Chart from "react-apexcharts";
import type { ApexOptions } from "apexcharts";
import { Award, BookOpen, Flame, Gauge, LockKeyhole, Star, Target, Trophy, Zap } from "lucide-react";
import axiosClient from "../api/axios";
import UserHeader from "../components/UserHeader";
import type { INote } from "../notebook/MyWords";

interface Overview {
    words: { total: number; new: number; learning: number; mastered: number };
    xp: number;
    level: number;
    levelXp: number;
    xpToNextLevel: number;
    dailyGoal: { target: number; completed: number; percent: number };
    hardWords: number;
    achievements: { id: string; title: string; description: string; unlocked: boolean }[];
    activity: { date: string; count: number }[];
}

const base: ApexOptions = {
    chart: { toolbar: { show: false }, background: "transparent", foreColor: "#86928C" },
    colors: ["#1F6F5C"], dataLabels: { enabled: false },
    grid: { borderColor: "#86928C33" },
};
const card = "rounded-2xl border border-[#E3DFD3] bg-white p-5";

export default function Statistics() {
    const [notes, setNotes] = useState<INote[]>([]);
    const [global, setGlobal] = useState<{ term: string; users: number }[]>([]);
    const [overview, setOverview] = useState<Overview | null>(null);
    const [leaderboard, setLeaderboard] = useState<{ rank: number; id: number; username: string; xp: number; level: number }[]>([]);
    const [error, setError] = useState("");
    const [period, setPeriod] = useState<"week" | "month">("week");

    useEffect(() => {
        Promise.all([
            axiosClient.get("/notebook"),
            axiosClient.get("/notebook/hard-words"),
            axiosClient.get("/progress/overview"),
            axiosClient.get("/progress/leaderboard"),
        ]).then(([mine, hard, stats, ranking]) => {
            setNotes(Array.isArray(mine.data) ? mine.data : mine.data?.data ?? []);
            setGlobal(Array.isArray(hard.data) ? hard.data : hard.data?.data ?? []);
            setOverview(stats.data?.data ?? stats.data);
            setLeaderboard(Array.isArray(ranking.data) ? ranking.data : ranking.data?.data ?? []);
        }).catch(() => setError("Statistikani yuklab bo‘lmadi. Keyinroq qayta urinib ko‘ring."));
    }, []);

    const activity = useMemo(() => {
        const rows = overview?.activity ?? [];
        return period === "week" ? rows.slice(-7) : rows;
    }, [overview, period]);
    const statuses = overview ? [overview.words.new, overview.words.learning, overview.words.mastered] : [0, 0, 0];

    return (
        <main className="min-h-screen bg-[#F6F4EE] px-5 pb-12 pt-[104px]">
            <UserHeader />
            <div className="mx-auto max-w-6xl">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <p className="text-sm font-medium uppercase tracking-[.18em] text-[#1F6F5C]">Your learning journey</p>
                        <h1 className="mt-2 text-4xl font-semibold text-[#1B1F23]">Statistics</h1>
                        <p className="mt-2 text-[#69716D]">Progress, achievements and learning activity in one place.</p>
                    </div>
                    <div className="rounded-xl border border-[#D9E5DF] bg-white px-4 py-3 text-sm text-[#1F6F5C]">
                        <span className="font-semibold">{overview?.xp ?? 0} XP</span> earned
                    </div>
                </div>
                {error && <p className="mt-5 rounded-xl bg-red-50 p-3 text-red-700">{error}</p>}

                <section className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div className={`${card} !bg-[#1F6F5C] text-white`}>
                        <div className="flex items-center justify-between"><span className="text-sm text-white/75">Current level</span><Trophy size={20} /></div>
                        <p className="mt-3 text-4xl font-bold">{overview?.level ?? 1}</p>
                        <p className="mt-1 text-sm text-white/75">Level {overview?.level ?? 1} learner</p>
                        <div className="mt-4 h-2 overflow-hidden rounded-full bg-white/20"><div className="h-full rounded-full bg-white" style={{ width: `${overview?.levelXp ?? 0}%` }} /></div>
                        <p className="mt-2 text-xs text-white/75">{overview?.xpToNextLevel ?? 100} XP to next level</p>
                    </div>
                    <div className={card}>
                        <div className="flex items-center justify-between text-[#69716D]"><span className="text-sm">Total XP</span><Zap size={20} className="text-amber-500" /></div>
                        <p className="mt-3 text-4xl font-bold text-[#1B1F23]">{overview?.xp ?? 0}</p>
                        <p className="mt-1 text-sm text-[#69716D]">10 XP per learning step, 25 per mastered word</p>
                    </div>
                    <div className={card}>
                        <div className="flex items-center justify-between text-[#69716D]"><span className="text-sm">Words tracked</span><BookOpen size={20} className="text-[#1F6F5C]" /></div>
                        <p className="mt-3 text-4xl font-bold text-[#1B1F23]">{overview?.words.total ?? 0}</p>
                        <p className="mt-1 text-sm text-[#69716D]">{overview?.words.mastered ?? 0} mastered</p>
                    </div>
                    <div className={card}>
                        <div className="flex items-center justify-between text-[#69716D]"><span className="text-sm">Hard words</span><Flame size={20} className="text-orange-500" /></div>
                        <p className="mt-3 text-4xl font-bold text-[#1B1F23]">{overview?.hardWords ?? notes.filter(n => n.is_hard).length}</p>
                        <p className="mt-1 text-sm text-[#69716D]">Words marked for revision</p>
                    </div>
                </section>

                <section className="mt-5 grid gap-5 lg:grid-cols-[1.3fr_.7fr]">
                    <div className={card}>
                        <div className="flex flex-wrap items-center justify-between gap-3">
                            <div><h2 className="text-xl font-semibold text-[#1B1F23]">Learning activity</h2><p className="mt-1 text-sm text-[#69716D]">Words added to your notebook</p></div>
                            <div className="flex rounded-lg bg-[#F1F3EF] p-1">
                                <button onClick={() => setPeriod("week")} className={`rounded-md px-3 py-1.5 text-sm ${period === "week" ? "bg-white font-semibold text-[#1F6F5C] shadow-sm" : "text-[#69716D]"}`}>7 days</button>
                                <button onClick={() => setPeriod("month")} className={`rounded-md px-3 py-1.5 text-sm ${period === "month" ? "bg-white font-semibold text-[#1F6F5C] shadow-sm" : "text-[#69716D]"}`}>30 days</button>
                            </div>
                        </div>
                        <Chart type="area" height={260} series={[{ name: "Words", data: activity.map(row => row.count) }]} options={{ ...base, xaxis: { categories: activity.map(row => row.date.slice(5)) }, stroke: { curve: "smooth", width: 3 }, fill: { type: "gradient", gradient: { opacityFrom: .28, opacityTo: .03 } }, yaxis: { min: 0, forceNiceScale: true, decimalsInFloat: 0 } }} />
                    </div>
                    <div className={card}>
                        <div className="flex items-center gap-2"><Target className="text-[#1F6F5C]" size={21} /><h2 className="text-xl font-semibold text-[#1B1F23]">Daily goal</h2></div>
                        <p className="mt-2 text-sm text-[#69716D]">Add {overview?.dailyGoal.target ?? 5} words to your notebook every day.</p>
                        <div className="mt-6 flex items-center justify-center">
                            <div className="relative grid h-36 w-36 place-items-center rounded-full" style={{ background: `conic-gradient(#1F6F5C ${overview?.dailyGoal.percent ?? 0}%, #E8ECE8 0)` }}>
                                <div className="grid h-28 w-28 place-items-center rounded-full bg-white"><div className="text-center"><p className="text-3xl font-bold text-[#1B1F23]">{overview?.dailyGoal.completed ?? 0}</p><p className="text-xs text-[#69716D]">of {overview?.dailyGoal.target ?? 5} words</p></div></div>
                            </div>
                        </div>
                        <p className="mt-4 text-center text-sm font-medium text-[#1F6F5C]">{overview?.dailyGoal.percent === 100 ? "Goal completed today!" : `${overview?.dailyGoal.percent ?? 0}% completed`}</p>
                    </div>
                </section>

                <section className="mt-5 grid gap-5 lg:grid-cols-2">
                    <div className={card}>
                        <div className="flex items-center gap-2"><Gauge size={21} className="text-[#1F6F5C]" /><h2 className="text-xl font-semibold text-[#1B1F23]">Learning status</h2></div>
                        <Chart type="donut" height={280} series={statuses} options={{ ...base, labels: ["New", "Learning", "Mastered"], colors: ["#A7B8AF", "#D49A4D", "#1F6F5C"], legend: { position: "bottom" } }} />
                    </div>
                    <div className={card}>
                        <div className="flex items-center gap-2"><Award size={21} className="text-amber-500" /><h2 className="text-xl font-semibold text-[#1B1F23]">Achievements</h2></div>
                        <div className="mt-4 space-y-3">
                            {(overview?.achievements ?? []).map(item => (
                                <div key={item.id} className={`flex items-center gap-3 rounded-xl border p-3 ${item.unlocked ? "border-[#D5E7DD] bg-[#F4FAF6]" : "border-[#ECEAE4] bg-[#FAFAF8]"}`}>
                                    <div className={`grid h-10 w-10 shrink-0 place-items-center rounded-full ${item.unlocked ? "bg-[#DDEFE4] text-[#1F6F5C]" : "bg-[#ECEAE4] text-[#929A95]"}`}>{item.unlocked ? <Star size={19} /> : <LockKeyhole size={18} />}</div>
                                    <div className="min-w-0 flex-1"><p className="font-semibold text-[#1B1F23]">{item.title}</p><p className="text-sm text-[#69716D]">{item.description}</p></div>
                                    <span className={`text-xs font-semibold ${item.unlocked ? "text-[#1F6F5C]" : "text-[#929A95]"}`}>{item.unlocked ? "Unlocked" : "Locked"}</span>
                                </div>
                            ))}
                        </div>
                    </div>
                </section>

                <section className={`${card} mt-5`}>
                    <div className="flex items-center gap-2"><Trophy size={21} className="text-amber-500" /><h2 className="text-xl font-semibold text-[#1B1F23]">Global leaderboard</h2></div>
                    {leaderboard.length === 0 ? <p className="mt-3 text-[#69716D]">No ranking data yet.</p> : <div className="mt-4 overflow-x-auto"><table className="w-full min-w-[420px] text-left text-sm"><thead className="text-[#69716D]"><tr><th className="pb-3">Rank</th><th className="pb-3">Learner</th><th className="pb-3">Level</th><th className="pb-3 text-right">XP</th></tr></thead><tbody>{leaderboard.map((item) => <tr key={item.id} className="border-t border-[#ECEAE4]"><td className="py-3 font-semibold text-[#1F6F5C]">#{item.rank}</td><td className="py-3 font-medium text-[#1B1F23]">{item.username}</td><td className="py-3 text-[#69716D]">{item.level}</td><td className="py-3 text-right font-semibold text-[#1B1F23]">{item.xp}</td></tr>)}</tbody></table></div>}
                </section>

                <section className={`${card} mt-5`}>
                    <h2 className="text-xl font-semibold text-[#1B1F23]">Global hard words</h2>
                    {global.length === 0 ? <p className="mt-3 text-[#69716D]">No hard words marked yet.</p> : <Chart type="bar" height={320} series={[{ name: "Users", data: global.map(g => g.users) }]} options={{ ...base, plotOptions: { bar: { horizontal: true, borderRadius: 6 } }, xaxis: { categories: global.map(g => g.term), decimalsInFloat: 0 } }} />}
                </section>
            </div>
        </main>
    );
}
