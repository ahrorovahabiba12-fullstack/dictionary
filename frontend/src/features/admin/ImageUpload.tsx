import { useState } from "react";
import axiosClient from "../api/axios";

const origin = new URL(String(axiosClient.defaults.baseURL ?? "http://localhost:3001")).origin;

// Profil rasmi uchun 512 px yetarli; shunda har qanday rasm 2 MB dan ancha kichik bo'ladi
async function shrink(file: File): Promise<File> {
    try {
        const bitmap = await createImageBitmap(file);
        const scale = Math.min(1, 512 / Math.max(bitmap.width, bitmap.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.round(bitmap.width * scale);
        canvas.height = Math.round(bitmap.height * scale);
        const context = canvas.getContext("2d");
        if (!context) return file;
        context.fillStyle = "#FFFFFF";
        context.fillRect(0, 0, canvas.width, canvas.height);
        context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.85));
        return blob ? new File([blob], "profile.jpg", { type: "image/jpeg" }) : file;
    } catch {
        return file;
    }
}

export default function ImageUpload({ value, onChange }: { value: string; onChange: (path: string) => void }) {
    const [error, setError] = useState("");
    const [busy, setBusy] = useState(false);

    const upload = (file?: File) => {
        if (!file) return;
        if (file.size > 20 * 1024 * 1024) { setError("Rasm juda katta (20 MB dan oshmasin)."); return; }
        setBusy(true);
        setError("");
        shrink(file)
            .then((small) => {
                const data = new FormData();
                data.append("image", small);
                return axiosClient.post("/auth/profile/image", data);
            })
            .then((res) => onChange(res.data.path ?? res.data.data?.path))
            .catch((err) => setError(err.response?.data?.message || "Rasm yuklanmadi."))
            .finally(() => setBusy(false));
    };

    return (
        <div className="flex items-center gap-4">
            <div className="flex size-16 items-center justify-center overflow-hidden rounded-full border border-[#CFCABA] bg-white text-[#4A4F55]">
                {value ? <img src={`${origin}/${value}`} alt="Profile" className="size-full object-cover" /> : "—"}
            </div>
            <div>
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={busy} onChange={(e) => upload(e.target.files?.[0])} className="text-sm text-[#1B1F23]" />
                {value && <button type="button" onClick={() => onChange("")} className="ml-2 text-sm text-red-700">Remove</button>}
                {error && <p className="text-sm text-red-700">{error}</p>}
            </div>
        </div>
    );
}
