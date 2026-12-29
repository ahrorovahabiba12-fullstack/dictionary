import { useContext } from "react";
import { AuthContext } from "../context/AuthContext";

// Admin bu sahifalarni admin panel ichida ochadi, shuning uchun yo'llar /admin bilan boshlanadi
export function useBase() {
    return useContext(AuthContext).role === "SUPERADMIN" ? "/admin" : "";
}
