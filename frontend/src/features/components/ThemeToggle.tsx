import { useState } from "react";

export default function ThemeToggle() {
    const [dark, setDark] = useState(document.documentElement.dataset.theme === "dark");
    const toggle = () => {
        const theme = dark ? "light" : "dark";
        document.documentElement.dataset.theme = theme;
        localStorage.setItem("vocab-theme", theme);
        setDark(!dark);
    };
    return (
        <button type="button" onClick={toggle} className="theme-toggle" aria-label={dark ? "Light mode" : "Dark mode"}>
            {dark ? "☀" : "☾"}
        </button>
    );
}
