import { useEffect, useState } from "react";
import { Camera, UserRound, Save, ArrowLeft } from "lucide-react";
import { useNavigate } from "react-router";
import axiosClient from "../api/axios";
import UserHeader from "../components/UserHeader";
import ImageUpload from "../admin/ImageUpload";

interface IUser {
    id: number;
    username: string;
    first_name: string;
    last_name: string;
    gender: "male" | "female";
    birth_date: string;
    phone_number: string | null;
    profile_image: string | null;
}

export default function Profile() {
    const navigate = useNavigate();

    const [user, setUser] = useState<IUser | null>(null);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState("");

    useEffect(() => {
        axiosClient.get("/auth/me")
            .then((res) => {
                setUser(res.data.data.user);
            })
            .catch(() => setMessage("Profil ma'lumotlarini olishda xatolik."))
            .finally(() => setLoading(false));
    }, []);

    const handleChange = (
        field: keyof IUser,
        value: string
    ) => {
        if (!user) return;
        setUser({ ...user, [field]: value });
    };

    const handleSave = async () => {
        if (!user) return;

        setSaving(true);
        setMessage("");

        try {
            await axiosClient.patch(`/users/${user.id}`, {
                username: user.username,
                first_name: user.first_name,
                last_name: user.last_name,
                gender: user.gender,
                birth_date: user.birth_date.slice(0, 10),
                phone_number: user.phone_number,
                profile_image: user.profile_image,
            });

            setMessage("Profil muvaffaqiyatli saqlandi!");
        } catch (error: any) {
            setMessage(
                error.response?.data?.message || "Saqlashda xatolik yuz berdi."
            );
        } finally {
            setSaving(false);
        }
    };

    if (loading) {
        return <div className="min-h-screen bg-[#F6F4EE] flex items-center justify-center text-[#1F6F5C]">Loading profile...</div>;
    }

    if (!user) {
        return <div className="min-h-screen bg-[#F6F4EE] flex items-center justify-center">Profil topilmadi.</div>;
    }

    return (
        <div className="min-h-screen bg-[#F6F4EE]">
            <UserHeader />

            <main className="mx-auto max-w-4xl px-5 pb-24 pt-28">
                <button
                    onClick={() => navigate("/")}
                    className="mb-6 flex items-center gap-2 text-sm text-[#1F6F5C] hover:underline"
                >
                    <ArrowLeft size={17} />
                    Back to home
                </button>

                <div className="overflow-hidden rounded-3xl border border-[#E3DFD3] bg-white shadow-sm">

                    <div className="bg-[#E8F0EA] px-7 py-9 text-center">
                        <div className="mx-auto flex size-28 items-center justify-center overflow-hidden rounded-full border-4 border-white bg-white shadow-md">
                            {user.profile_image ? (
                                <img
                                    src={`http://localhost:3001/${user.profile_image}`}
                                    alt="Profile"
                                    className="size-full object-cover"
                                />
                            ) : (
                                <UserRound size={48} className="text-[#1F6F5C]" />
                            )}
                        </div>

                        <h1 className="mt-4 font-serif text-3xl font-semibold text-[#243B32]">
                            {user.first_name} {user.last_name}
                        </h1>

                        <p className="mt-1 text-sm text-[#718078]">
                            @{user.username}
                        </p>

                        <p className="mt-3 text-xs font-semibold uppercase tracking-widest text-[#1F6F5C]">
                            My account
                        </p>
                    </div>

                    <div className="p-6 md:p-9">
                        <h2 className="mb-6 text-xl font-semibold text-[#243B32]">
                            Personal information
                        </h2>

                        <div className="mb-8 rounded-2xl border border-[#E3DFD3] bg-[#FAF9F5] p-5">
                            <div className="mb-4 flex items-center gap-2 font-semibold text-[#243B32]">
                                <Camera size={19} className="text-[#1F6F5C]" />
                                Profile photo
                            </div>

                            <ImageUpload
                                value={user.profile_image || ""}
                                onChange={(path) =>
                                    handleChange("profile_image", path)
                                }
                            />

                            <p className="mt-3 text-xs text-[#829087]">
                                JPG, PNG yoki WEBP formatdagi rasm yuklang.
                                O‘zgarishni saqlash uchun pastdagi Save changes tugmasini bosing.
                            </p>
                        </div>

                        <div className="grid gap-5 md:grid-cols-2">
                            <label className="text-sm font-medium text-[#4A4F55]">
                                First name
                                <input
                                    value={user.first_name}
                                    onChange={(e) => handleChange("first_name", e.target.value)}
                                    className="mt-2 h-12 w-full rounded-xl border border-[#CFCABA] bg-white px-4 outline-none focus:border-[#1F6F5C]"
                                />
                            </label>

                            <label className="text-sm font-medium text-[#4A4F55]">
                                Last name
                                <input
                                    value={user.last_name}
                                    onChange={(e) => handleChange("last_name", e.target.value)}
                                    className="mt-2 h-12 w-full rounded-xl border border-[#CFCABA] bg-white px-4 outline-none focus:border-[#1F6F5C]"
                                />
                            </label>

                            <label className="text-sm font-medium text-[#4A4F55]">
                                Username
                                <input
                                    value={user.username}
                                    onChange={(e) => handleChange("username", e.target.value)}
                                    className="mt-2 h-12 w-full rounded-xl border border-[#CFCABA] bg-white px-4 outline-none focus:border-[#1F6F5C]"
                                />
                            </label>

                            <label className="text-sm font-medium text-[#4A4F55]">
                                Phone number
                                <input
                                    value={user.phone_number || ""}
                                    onChange={(e) => handleChange("phone_number", e.target.value)}
                                    className="mt-2 h-12 w-full rounded-xl border border-[#CFCABA] bg-white px-4 outline-none focus:border-[#1F6F5C]"
                                />
                            </label>

                            <label className="text-sm font-medium text-[#4A4F55]">
                                Birth date
                                <input
                                    type="date"
                                    value={user.birth_date?.slice(0, 10) || ""}
                                    onChange={(e) => handleChange("birth_date", e.target.value)}
                                    className="mt-2 h-12 w-full rounded-xl border border-[#CFCABA] bg-white px-4 outline-none focus:border-[#1F6F5C]"
                                />
                            </label>

                            <label className="text-sm font-medium text-[#4A4F55]">
                                Gender
                                <select
                                    value={user.gender}
                                    onChange={(e) => handleChange("gender", e.target.value)}
                                    className="mt-2 h-12 w-full rounded-xl border border-[#CFCABA] bg-white px-4 outline-none focus:border-[#1F6F5C]"
                                >
                                    <option value="male">Male</option>
                                    <option value="female">Female</option>
                                </select>
                            </label>
                        </div>

                        {message && (
                            <p className="mt-5 text-sm text-[#1F6F5C]">
                                {message}
                            </p>
                        )}

                        <button
                            onClick={handleSave}
                            disabled={saving}
                            className="mt-8 flex h-12 w-full items-center justify-center gap-2 rounded-full bg-[#1F6F5C] font-semibold text-white transition hover:bg-[#185747] disabled:opacity-50"
                        >
                            <Save size={18} />
                            {saving ? "Saving..." : "Save changes"}
                        </button>
                    </div>
                </div>
            </main>
        </div>
    );
}