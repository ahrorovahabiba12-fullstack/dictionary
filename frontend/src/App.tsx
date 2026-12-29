import { RouterProvider } from "react-router";
import { router } from "./features/routes/router";
import { useState } from "react";
import { AuthContext } from "./features/context/AuthContext";

export default function App() {
    const [isAuthenticated, setIsAuthenticated] = useState(
        localStorage.getItem("isAuthenticated") === "true"
    );

    const [role, setRole] = useState<string | null>(
        localStorage.getItem("role")
    );

    return (
        <AuthContext
            value={{
                isAuthenticated,
                setIsAuthenticated,
                role,
                setRole
            }}
        >
            <RouterProvider router={router} />
        </AuthContext>
    );
}
