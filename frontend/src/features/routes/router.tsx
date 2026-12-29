import { createBrowserRouter } from "react-router";
import ProtectedRoute from "./ProtectedRoute";
import Words from "../words/Words";
import WordDetails from "../words/WordDetails";
import WordListCategories from "../word-list-categories/WordListCategories";
import WordLists from "../word-lists/WordLists";
import WordListDetails from "../word-lists/WordListDetails";
import SignIn from "../signIn/sign-in";
import MainPage from "../MainPage";
import AdminPage from "../admin/AdminPage";
import Games from "../games/Games";
import MyWords from "../notebook/MyWords";
import Profile from "../profile/Profile";
import Multiplayer from "../games/Multiplayer";
import ReadingWorkspace from "../reading/ReadingWorkspace";
import WritingPractice from "../writing-practice/WritingPractice";

function NotFound() {
    return (
        <main className="min-h-screen flex flex-col items-center justify-center bg-[#F6F4EE] p-6 text-center">
            <p className="text-sm font-semibold text-[#1F6F5C]">VOCAB</p>
            <h1 className="mt-3 text-4xl font-semibold text-[#1B1F23]">Page not found</h1>
            <p className="mt-2 text-[#4A4F55]">The page you are looking for does not exist.</p>
            <a href="/" className="mt-6 rounded-full bg-[#1F6F5C] px-6 py-3 text-white">Go to home</a>
        </main>
    );
}

export const router = createBrowserRouter([
    {
        path: "/",
        element: <MainPage />
    },
    {
        path: "/signin",
        element: <SignIn />
    },
    {
        path: "/admin/signin",
        element: <SignIn admin />
    },
    {
        path: "/admin",
        element: (
            <ProtectedRoute allowedRoles={["SUPERADMIN"]}>
                <AdminPage />
            </ProtectedRoute>
        ),
        // Admin bu sahifalarni yon panelni yo'qotmasdan, admin panel ichida ochadi
        children: [
            { index: true, element: null },
            { path: "games", element: <Games /> },
            { path: "reading", element: <ReadingWorkspace adminMode /> },
            { path: "my-words", element: <MyWords /> },
            { path: "words", element: <Words /> },
            { path: "words/:id", element: <WordDetails /> },
            { path: "word-list-categories", element: <WordListCategories /> },
            { path: "word-list-categories/:categoryId/word-lists", element: <WordLists /> },
            { path: "word-lists/:listId", element: <WordListDetails /> }
        ]
    },
    {
        path: "/writing-practice",
        element: <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}><WritingPractice /></ProtectedRoute>
    },
    {
        path: "/reading",
        element: <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}><ReadingWorkspace /></ProtectedRoute>
    },
    {
        path: "/words",
        element: (
            <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}>
                <Words />
            </ProtectedRoute>
        )
    },
    {
        path: "/words/:id",
        element: (
            <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}>
                <WordDetails />
            </ProtectedRoute>
        )
    },
    {
        path: "/word-list-categories",
        element: (
            <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}>
                <WordListCategories />
            </ProtectedRoute>
        )
    },
    {
        path: "/word-list-categories/:categoryId/word-lists",
        element: (
            <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}>
                <WordLists />
            </ProtectedRoute>
        )
    },
    {
        path: "/word-lists/:listId",
        element: (
            <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}>
                <WordListDetails />
            </ProtectedRoute>
        )
    },
    {
        path: "/games",
        element: (
            <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}>
                <Games />
            </ProtectedRoute>
        )
    },
    {
        path: "/statistics",
        // ApexCharts katta, shuning uchun faqat shu sahifada yuklanadi
        lazy: async () => {
            const { default: Statistics } = await import("../statistics/Statistics");
            return { element: <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}><Statistics /></ProtectedRoute> };
        }
    },
    {
        path: "/my-words",
        element: <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}><MyWords /></ProtectedRoute>
    },
    {
        path: "*",
        element: <NotFound />
    },
    {
        path: "/profile",
        element: (
            <ProtectedRoute allowedRoles={["USER"]}>
                <Profile />
            </ProtectedRoute>
        )
    },
    {
        path: "/multiplayer",
        element: (
            <ProtectedRoute allowedRoles={["USER", "SUPERADMIN"]}>
                <Multiplayer />
            </ProtectedRoute>
        )
    },
]);
