"use client";

import { useRef, useState } from "react";
import {
  Box,
  ChevronDown,
  ChevronUp,
  ImagePlus,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";
import {
  createStudio3dModelAction,
  deleteStudio3dModelAction,
  type Studio3dModelRow,
} from "@/app/actions";
import { PRINT_3D_MATERIALS, type Print3dMaterialId } from "@/lib/print-3d";
import {
  MODEL_3D_CATEGORIES,
  type Model3dSource,
} from "@/lib/print-3d-catalog";
import { createClient } from "@/lib/supabase/client";
import { hasEnvVars } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function Admin3dModelsPanel({
  initialModels,
}: {
  initialModels: Studio3dModelRow[];
}) {
  const [expanded, setExpanded] = useState(false);
  const [models, setModels] = useState<Studio3dModelRow[]>(initialModels);
  const [title, setTitle] = useState("");
  const [source, setSource] = useState<Model3dSource>("studio");
  const [category, setCategory] = useState<string>("trang-tri");
  const [material, setMaterial] = useState<Print3dMaterialId>("pla");
  const [grams, setGrams] = useState("35");
  const [authorName, setAuthorName] = useState("3D&Slide Studio");
  const [externalUrl, setExternalUrl] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploadingImg, setUploadingImg] = useState(false);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    if (!file.type.startsWith("image/")) {
      setNotice({ type: "error", text: "Vui lòng chọn file ảnh (JPG, PNG, WEBP)." });
      return;
    }
    if (!hasEnvVars) {
      setNotice({ type: "error", text: "Chưa cấu hình Supabase Storage." });
      return;
    }

    setUploadingImg(true);
    setNotice(null);
    try {
      const supabase = createClient();
      const safe = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `models-3d/${Date.now()}-${safe}`;
      const { error } = await supabase.storage
        .from("order-attachments")
        .upload(path, file, { upsert: false });
      if (error) throw new Error(error.message);

      const { data: pub } = supabase.storage
        .from("order-attachments")
        .getPublicUrl(path);
      setImageUrl(pub.publicUrl);
    } catch (err: unknown) {
      setNotice({
        type: "error",
        text: err instanceof Error ? err.message : "Upload ảnh thất bại.",
      });
    } finally {
      setUploadingImg(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setNotice(null);
    const res = await createStudio3dModelAction({
      title,
      source,
      category,
      imageUrl,
      externalUrl: externalUrl || undefined,
      authorName: authorName || undefined,
      recommendedMaterial: material,
      estimatedWeightGrams: Number(grams) || 30,
    });
    setSaving(false);

    if (!res.ok || !res.model) {
      setNotice({ type: "error", text: res.message });
      return;
    }

    setModels((prev) => [res.model!, ...prev]);
    setTitle("");
    setImageUrl("");
    setExternalUrl("");
    setNotice({ type: "success", text: res.message });
  };

  const handleDelete = async (id: string) => {
    setDeletingId(id);
    setNotice(null);
    const res = await deleteStudio3dModelAction(id);
    setDeletingId(null);
    if (!res.ok) {
      setNotice({ type: "error", text: res.message });
      return;
    }
    setModels((prev) => prev.filter((m) => m.id !== id));
    setNotice({ type: "success", text: res.message });
  };

  return (
    <section className="glass-surface mt-6 rounded-3xl p-5 sm:p-6">
      <button
        type="button"
        onClick={() => setExpanded((v) => !v)}
        className="flex w-full items-center justify-between gap-3 text-left"
      >
        <div className="flex items-center gap-2.5">
          <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[rgba(169,155,255,0.16)] text-[var(--brand-a4)]">
            <Box className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-base font-extrabold text-white sm:text-lg">
              Kho ảnh mẫu trưng bày In 3D ({models.length} mẫu tự đăng)
            </h2>
            <p className="text-xs text-[var(--brand-mu)]">
              Đăng trực tiếp ảnh mẫu 3D mới kèm link Thingiverse / MakerWorld lên
              trang /in-3d
            </p>
          </div>
        </div>
        {expanded ? (
          <ChevronUp className="h-5 w-5 text-[var(--brand-mu)]" />
        ) : (
          <ChevronDown className="h-5 w-5 text-[var(--brand-mu)]" />
        )}
      </button>

      {expanded && (
        <div className="mt-5 space-y-5 border-t border-[var(--brand-line)] pt-5">
          {notice && (
            <div
              className={`rounded-2xl border px-3.5 py-2.5 text-xs font-semibold ${
                notice.type === "success"
                  ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
                  : "border-red-400/40 bg-red-500/15 text-red-200"
              }`}
            >
              {notice.text}
            </div>
          )}

          <form onSubmit={handleCreate} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Tên mẫu 3D (VD: Rồng khớp động Mini)"
              className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
            />
            <select
              value={source}
              onChange={(e) => setSource(e.target.value as Model3dSource)}
              className="h-10 rounded-xl border border-[var(--brand-line)] bg-[#0E0D2B] px-3 text-xs font-semibold text-white"
            >
              <option value="studio">Nguồn: 3D&amp;Slide Studio</option>
              <option value="makerworld">Nguồn: MakerWorld</option>
              <option value="thingiverse">Nguồn: Thingiverse</option>
            </select>
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="h-10 rounded-xl border border-[var(--brand-line)] bg-[#0E0D2B] px-3 text-xs font-semibold text-white"
            >
              {MODEL_3D_CATEGORIES.filter((c) => c.id !== "all").map((c) => (
                <option key={c.id} value={c.id}>
                  Chủ đề: {c.label}
                </option>
              ))}
            </select>
            <select
              value={material}
              onChange={(e) => setMaterial(e.target.value as Print3dMaterialId)}
              className="h-10 rounded-xl border border-[var(--brand-line)] bg-[#0E0D2B] px-3 text-xs font-semibold text-white"
            >
              {PRINT_3D_MATERIALS.map((m) => (
                <option key={m.id} value={m.id}>
                  Nhựa: {m.name} ({m.pricePerGram}đ/g)
                </option>
              ))}
            </select>
            <Input
              type="number"
              min={1}
              max={20000}
              value={grams}
              onChange={(e) => setGrams(e.target.value)}
              placeholder="Khối lượng ước tính (gram)"
              className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
            />
            <Input
              value={authorName}
              onChange={(e) => setAuthorName(e.target.value)}
              placeholder="Tác giả (VD: 3D&Slide Studio)"
              className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
            />
            <Input
              type="url"
              value={externalUrl}
              onChange={(e) => setExternalUrl(e.target.value)}
              placeholder="Link Thingiverse / MakerWorld (không bắt buộc)"
              className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
            />

            {/* Image URL or Direct Upload */}
            <div className="flex items-center gap-2 sm:col-span-2">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                onChange={handleUploadImage}
                className="hidden"
              />
              <Input
                required
                value={imageUrl}
                onChange={(e) => setImageUrl(e.target.value)}
                placeholder="Dán link ảnh hoặc bấm nút Tải ảnh lên →"
                className="h-10 flex-1 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
              />
              <Button
                type="button"
                variant="outline"
                disabled={uploadingImg}
                onClick={() => fileRef.current?.click()}
                className="h-10 shrink-0 rounded-xl border-[var(--brand-a4)]/45 bg-white/[0.05] px-3 text-xs font-bold text-white hover:bg-white/10"
              >
                {uploadingImg ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
                )}
                <span>Tải ảnh</span>
              </Button>
              <Button
                type="submit"
                disabled={saving || uploadingImg || !title.trim() || !imageUrl.trim()}
                className="h-10 shrink-0 rounded-xl bg-[var(--brand-a4)] px-4 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
              >
                {saving ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Plus className="h-3.5 w-3.5" />
                )}
                <span>Đăng mẫu</span>
              </Button>
            </div>
          </form>

          {models.length > 0 && (
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-5">
              {models.map((m) => (
                <div
                  key={m.id}
                  className="overflow-hidden rounded-2xl border border-[var(--brand-line)] bg-white/[0.03]"
                >
                  <div className="relative aspect-[4/3] bg-black/30">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={m.image_url}
                      alt={m.title}
                      className="h-full w-full object-cover"
                    />
                    <button
                      type="button"
                      disabled={deletingId === m.id}
                      onClick={() => void handleDelete(m.id)}
                      className="absolute right-1.5 top-1.5 rounded-lg bg-black/70 p-1.5 text-red-300 hover:bg-red-500 hover:text-white"
                      aria-label="Xóa mẫu"
                    >
                      {deletingId === m.id ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Trash2 className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                  <div className="p-2.5 text-[11px]">
                    <div className="truncate font-bold text-white">{m.title}</div>
                    <div className="text-[var(--brand-mu)]">
                      ~{m.estimated_weight_grams}g · {m.recommended_material.toUpperCase()}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </section>
  );
}
