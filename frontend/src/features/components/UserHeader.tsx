
import ThemeToggle from "./ThemeToggle";
import { useContext, useEffect, useState } from "react";
import { NavLink, useNavigate } from "react-router";
import { AuthContext } from "../context/AuthContext";
import axiosClient from "../api/axios";
import { UserRound } from "lucide-react";

const API_URL = "http://localhost:3001";

const links = [
    ["/words", "Dictionary"],
    ["/word-list-categories", "Word lists"],
    ["/my-words", "My words"],
    ["/reading", "Reading"],
    ["/writing-practice", "Writing"],
    ["/games", "Games"],
    ["/statistics", "Statistics"],
];

export default function UserHeader() {
    const navigate = useNavigate();
    const { setIsAuthenticated, setRole, role } = useContext(AuthContext);

    const [profileImage, setProfileImage] = useState<string | null>(null);
    const [username, setUsername] = useState("");

    useEffect(() => {
        axiosClient.get("/auth/me")
            .then((res) => {
                const user = res.data?.data?.user;
                setProfileImage(user?.profile_image || null);
                setUsername(user?.username || "");
            })
            .catch((error) => {
                console.error("Profile ma'lumotlarini olishda xatolik:", error);
            });
    }, []);

    const signOut = () => {
        localStorage.removeItem("isAuthenticated");
        localStorage.removeItem("role");
        setIsAuthenticated(false);
        setRole(null);
        axiosClient.post("/auth/signout").catch(() => null);
        navigate(role === "SUPERADMIN" ? "/admin/signin" : "/");
    };

    if (role === "SUPERADMIN") return null;

    return (
        <header className="user-header fixed left-0 top-0 z-40 flex h-[72px] w-full items-center justify-between border-b border-[#E3DFD3] bg-white px-5 md:px-10">

            <button
                onClick={() => navigate("/")}
                className="font-serif text-2xl font-bold text-[#1F6F5C]"
            >
                vocab
            </button>

            <nav className="fixed inset-x-0 bottom-0 flex justify-around overflow-x-auto whitespace-nowrap border-t border-[#E3DFD3] bg-white px-1 py-3 text-xs text-[#4A4F55] md:static md:justify-center md:gap-5 md:border-0 md:p-0 md:text-sm">
                {links.map(([to, label]) => (
                    <NavLink
                        key={to}
                        to={to}
                        className={({ isActive }) =>
                            isActive
                                ? "font-semibold text-[#1F6F5C]"
                                : "hover:text-[#1F6F5C]"
                        }
                    >
                        {label}
                    </NavLink>
                ))}
            </nav>

            <div className="flex items-center gap-3">

                <button
                    type="button"
                    title="My Profile"
                    onClick={() => navigate("/profile")}
                    className="group h-11 w-11 overflow-hidden rounded-full border-2 border-[#1F6F5C] bg-[#E4EFE9] p-[2px] shadow-sm transition-all duration-300 hover:scale-110 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-[#1F6F5C] focus:ring-offset-2"
                >
                    {profileImage ? (
                        <img
                            src={`${API_URL}/${profileImage}`}
                            alt="My Profile"
                            className="h-full w-full rounded-full object-cover"
                            onError={() => setProfileImage(null)}
                        />
                    ) : (
                        <div className="flex h-full w-full items-center justify-center rounded-full text-[#1F6F5C]">
                            {username ? (
                                <span className="text-sm font-bold">
                                    {username.charAt(0).toUpperCase()}
                                </span>
                            ) : (
                                <UserRound size={22} />
                            )}
                        </div>
                    )}
                </button>

                <ThemeToggle />

                <button
                    onClick={signOut}
                    className="rounded-full border border-[#CFCABA] bg-white px-5 py-2.5 text-sm text-[#1B1F23] transition hover:border-[#1F6F5C] hover:text-[#1F6F5C]"
                >
                    Sign out
                </button>
            </div>
        </header>
    );
}
