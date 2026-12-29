import ThemeToggle from "../components/ThemeToggle";
import { useState, useContext } from "react";
import axiosClient from "../api/axios";

import { AuthContext } from "../context/AuthContext";
import { Link, useNavigate } from "react-router";

export default function SignIn({ admin = false }: { admin?: boolean }) {
    const [username, setUsername] = useState("");
    const [password, setPassword] = useState("");
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);
    const { setIsAuthenticated, setRole } = useContext(AuthContext);
    const navigate = useNavigate();

    const login = () => {
        if (!username.trim() || !password) {
            setError("Username va parolni kiriting.");
            return;
        }

        setError("");
        setLoading(true);

        axiosClient.post("/auth/signin", { username, password })
            .then((res) => {
                const role = res.data.data.user.userRoles[0]?.role?.title;
                if (!role) {
                    setError("Foydalanuvchi roli topilmadi.");
                    setLoading(false);
                    return;
                }

                // Har bir sahifa faqat o'z rolini kiritadi
                if ((role === "SUPERADMIN") !== admin) {
                    axiosClient.post("/auth/signout").catch(() => null);
                    setError(admin ? "Forbidden resource" : "Forbidden resource");
                    setLoading(false);
                    return;
                }

                setIsAuthenticated(true);
                setRole(role);
                localStorage.setItem("isAuthenticated", "true");
                localStorage.setItem("role", role);
                setLoading(false);
                navigate(admin ? "/admin" : "/");
            })
            .catch((err) => {
                setError(err.response?.data?.message || "Login yoki parol noto‘g‘ri.");
                setLoading(false);
            });
    };

    return (
        <main className="relative flex min-h-screen items-center justify-center bg-[#F6F4EE] px-4 py-16">
            <p className="absolute left-8 top-7 text-2xl font-bold tracking-tight text-[#1F6F5C]">vocab</p>
            <div className="absolute right-6 top-6"><ThemeToggle /></div>
            <div className="bg-[#FFFFFF] w-140 pb-1 rounded-2xl border border-[#E3DFD3]">

                <div className="mt-7.5 mx-7">
                    <h2 className="text-[30px] font-semibold text-[#1B1F23]"> {admin ? "Admin panel" : "Sign In"} </h2>
                    <p className="text-[#4A4F55] font-normal text-[15px]"> {admin ? "Administrators only." : "Welcome back."} </p>
                    {error && <p role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
                </div>

                <div className="mx-7 mt-7">
                    <p className="text-[#4A4F55] font-semibold text-[13px]"> Username </p>
                    <input
                        className="bg-white border border-[#E3DFD3] rounded-xl w-116 h-12.5 text-black px-3"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                    />
                </div>

                <div className="mx-7 mt-7">
                    <p className="text-[#4A4F55] font-semibold text-[13px]"> Password </p>
                    <input
                        className="bg-white border border-[#E3DFD3] rounded-xl w-116 h-12.5 text-black px-3"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                    />
                </div>

                <div className="m-7.5">
                    <button
                        onClick={login}
                        className="text-[14px] text-white bg-[#1F6F5C] w-116 h-11.5 rounded-[23px]"
                    >
                        Sign In
                    </button>
                    <Link to={admin ? "/signin" : "/admin/signin"} className="mt-4 block text-sm text-[#1F6F5C]"></Link>
                </div>

            </div>
        </main>
    );
}
