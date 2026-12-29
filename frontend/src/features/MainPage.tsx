import { useContext } from "react";
import { AuthContext } from "./context/AuthContext";
import SignIn from "./signIn/sign-in";
import Home from "./home/HomePage";
import AdminPage from "./admin/AdminPage";

export default function MainPage() {
    const { isAuthenticated, role } = useContext(AuthContext);

    if (!isAuthenticated) {
        return <SignIn />;
    }

    if (role === "SUPERADMIN") {
        return <AdminPage />;
    }

    if (role === "USER") {
        return <Home />;
    }

    return <SignIn />;
}
