import { useContext, type ReactElement } from "react";
import { Navigate, useLocation } from "react-router";
import { AuthContext } from "../context/AuthContext";

interface IProtectedRoute {
    children: ReactElement;
    allowedRoles?: string[];
}

export default function ProtectedRoute({
    children,
    allowedRoles
}: IProtectedRoute) {
    const { isAuthenticated, role } = useContext(AuthContext);

    const signIn = useLocation().pathname.startsWith("/admin") ? "/admin/signin" : "/signin";

    if (!isAuthenticated) {
        return <Navigate to={signIn} />;
    }

    if (allowedRoles && !allowedRoles.includes(role || "")) {
        return <Navigate to="/" />;
    }

    return children;
}