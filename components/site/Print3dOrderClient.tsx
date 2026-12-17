"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  FileBox,
  Layers,
  Loader2,
  Lock,
  Minus,
  PenTool,
  Plus,
  Send,
  Settings2,
  Sparkles,
  Trash2,
  Truck,
  Upload,
  X,
} from "lucide-react";
import { submitRequestAction, type SubmitRequestState } from "@/app/actions";
import {
  PRINT_3D_COLORS,
  PRINT_3D_INFILL_OPTIONS,
  PRINT_3D_LAYER_HEIGHTS,
  PRINT_3D_MATERIAL_MAP,
  PRINT_3D_MATERIALS,
  PRINT_3D_MAX_EDGE_MM,
  type ParsedMeshStats,
  type Print3dMaterialId,
} from "@/lib/print-3d";
import type { Catalog3dModel } from "@/lib/print-3d-catalog";
import { extractPartsFrom3dFile } from "@/lib/stl-thumbnail";
import { createClient } from "@/lib/supabase/client";
import type { OrderAttachment } from "@/lib/types";
import { cn, hasEnvVars } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileAttachmentPicker } from "./FileAttachmentPicker";
import { Print3dModelLibrary } from "./Print3dModelLibrary";

const ACCEPTED_3D_FORMATS = ".stl,.obj,.3mf,.amf,.step,.stp,.zip";
const ALLOWED_3D_EXTS = new Set(["stl", "obj", "3mf", "amf", "step", "stp", "zip"]);
const MAX_3D_FILE_SIZE = 50 * 1024 * 1024; // 50MB

const DESIGN_TEMPLATES = [
  {
    label: "Móc khóa / Bảng tên khắc chữ 3D",
    prompt:
      "Mình cần thiết kế mẫu móc khóa / bảng tên khắc chữ 3D kích thước khoảng 60×25×4mm, bo tròn góc, có lỗ xỏ khoen 4mm. Nội dung chữ: ...",
  },
  {
    label: "Hộp đựng mạch / Vỏ bảo vệ linh kiện",
    prompt:
      "Mình cần thiết kế vỏ hộp bảo vệ cho mạch/thiết bị kích thước ...×...×...mm, có lỗ bắt ốc M3, khe cắm USB/nguồn và nắp gài hoặc bắt vít.",
  },
  {
    label: "Giá đỡ điện thoại / Phụ kiện bàn làm việc",
    prompt:
      "Mình cần một giá đỡ điện thoại/phụ kiện dùng cho máy ... inch, có rãnh luồn dây sạc, góc nghiêng khoảng 60 độ, chắc chắn.",
  },
  {
    label: "Chi tiết cơ khí / Mô hình đồ án STEM",
    prompt:
      "Mình cần dựng file CAD 3D (STL/STEP) cho chi tiết cơ khí / mô hình đồ án môn học với kích thước chính ...mm, dung sai lắp ghép 0.2mm.",
  },
];

const INITIAL_REQ_STATE: SubmitRequestState = { status: "idle" };

interface Print3dPartItem {
  id: string;
  fileName: string;
  fromZipName?: string;
  fileSize: number;
  mesh: ParsedMeshStats | null;
  thumbnailDataUrl: string | null;
  materialId: Print3dMaterialId;
  colorName: string;
  infill: number;
  layerHeight: number;
  quantity: number;
  selected: boolean;
  externalUrl?: string;
}

export function Print3dOrderClient({
  initialService = "print_3d",
  cad3dServiceId,
  defaultName = "",
  defaultEmail = "",
}: {
  initialService?: "print_3d" | "design_3d";
  cad3dServiceId: string;
  defaultName?: string;
  defaultEmail?: string;
}) {
  const [activeService, setActiveService] = useState<"print_3d" | "design_3d">(
    initialService,
  );

  // ---- TAB 1: PRINT 3D MULTI-FILE QUOTE STATE (Admin-only pricing) ----
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingModels, setUploadingModels] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [parts, setParts] = useState<Print3dPartItem[]>([]);
  const [uploadedArchives, setUploadedArchives] = useState<OrderAttachment[]>([]);
  const [editingPartId, setEditingPartId] = useState<string | null>(null);
  const [showPriceInfo, setShowPriceInfo] = useState<boolean>(false);

  const [printName, setPrintName] = useState(defaultName);
  const [printPhone, setPrintPhone] = useState("");
  const [printEmail, setPrintEmail] = useState(defaultEmail);
  const [printNote, setPrintNote] = useState("");
  const [printWantGhn, setPrintWantGhn] = useState(false);
  const [printShippingAddress, setPrintShippingAddress] = useState("");
  const [printReqState, printFormAction, printPending] = useActionState(
    submitRequestAction,
    INITIAL_REQ_STATE,
  );

  // ---- TAB 2: DESIGN 3D QUOTE STATE ----
  const [designDetails, setDesignDetails] = useState("");
  const [designDeadline, setDesignDeadline] = useState("");
  const [designRefLink, setDesignRefLink] = useState("");
  const [designName, setDesignName] = useState(defaultName);
  const [designPhone, setDesignPhone] = useState("");
  const [designEmail, setDesignEmail] = useState(defaultEmail);
  const [designWantGhn, setDesignWantGhn] = useState(false);
  const [designShippingAddress, setDesignShippingAddress] = useState("");
  const [designFiles, setDesignFiles] = useState<OrderAttachment[]>([]);
  const [designReqState, designFormAction, designPending] = useActionState(
    submitRequestAction,
    INITIAL_REQ_STATE,
  );

  useEffect(() => {
    if (printReqState.status === "success") {
      setParts([]);
      setUploadedArchives([]);
      setPrintNote("");
      setEditingPartId(null);
    }
  }, [printReqState.status]);

  useEffect(() => {
    if (designReqState.status === "success") {
      setDesignDetails("");
      setDesignRefLink("");
      setDesignFiles([]);
    }
  }, [designReqState.status]);

  const handleFilesSelected = async (fileList: FileList | File[]) => {
    const files = Array.from(fileList);
    if (!files.length) return;

    setUploadError(null);
    setUploadingModels(true);

    try {
      const nextParts: Print3dPartItem[] = [];
      const nextAttachments: OrderAttachment[] = [];

      for (const file of files) {
        const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
        if (!ALLOWED_3D_EXTS.has(ext)) {
          setUploadError(
            `Định dạng "${file.name}" không hỗ trợ. Chỉ nhận STL, OBJ, 3MF, AMF, STEP, STP, ZIP.`,
          );
          continue;
        }
        if (file.size > MAX_3D_FILE_SIZE) {
          setUploadError(
            `Tệp "${file.name}" vượt quá 50 MB. Bạn hãy nén ZIP hoặc gửi link Google Drive ở tab Thiết kế 3D.`,
          );
          continue;
        }

        // 1. Extract parts (if .zip, unpacks all inner STL/OBJ/STEP/3MF!) + generate static thumbnails
        const extracted = await extractPartsFrom3dFile(file);

        // 2. Upload the original file (or .zip archive) to Supabase Storage for Admin
        if (hasEnvVars) {
          const supabase = createClient();
          const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
          const path = `print-3d/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
          const { error: storageErr } = await supabase.storage
            .from("order-attachments")
            .upload(path, file, { upsert: false });

          if (storageErr) {
            throw new Error(
              `Không thể tải "${file.name}" lên hệ thống (${storageErr.message}).`,
            );
          }

          const { data: pub } = supabase.storage
            .from("order-attachments")
            .getPublicUrl(path);

          nextAttachments.push({
            name: file.name,
            url: pub.publicUrl,
            size: file.size,
          });
        }

        for (const p of extracted) {
          nextParts.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            fileName: p.name,
            fromZipName: p.fromZipName,
            fileSize: p.size,
            mesh: p.mesh,
            thumbnailDataUrl: p.thumbnailDataUrl,
            materialId: "pla",
            colorName: PRINT_3D_COLORS[0].name,
            infill: 15,
            layerHeight: 0.2,
            quantity: 1,
            selected: false,
          });
        }
      }

      if (nextParts.length > 0) {
        setParts((prev) => [...prev, ...nextParts]);
      }
      if (nextAttachments.length > 0) {
        setUploadedArchives((prev) => [...prev, ...nextAttachments].slice(0, 5));
      }
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Không thể xử lý tệp 3D. Vui lòng thử lại.",
      );
    } finally {
      setUploadingModels(false);
    }
  };

  const updatePart = (
    id: string,
    patch: Partial<Omit<Print3dPartItem, "id">>,
  ) => {
    setParts((prev) =>
      prev.map((item) => (item.id === id ? { ...item, ...patch } : item)),
    );
  };

  const duplicatePart = (item: Print3dPartItem) => {
    const clone: Print3dPartItem = {
      ...item,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      selected: false,
    };
    setParts((prev) => [...prev, clone]);
  };

  const removePart = (id: string) => {
    setParts((prev) => prev.filter((item) => item.id !== id));
    if (editingPartId === id) setEditingPartId(null);
  };

  const allSelected = parts.length > 0 && parts.every((p) => p.selected);
  const selectedCount = parts.filter((p) => p.selected).length;
  const totalQuantity = parts.reduce((sum, p) => sum + p.quantity, 0);

  const toggleSelectAll = () => {
    const next = !allSelected;
    setParts((prev) => prev.map((p) => ({ ...p, selected: next })));
  };

  const removeSelected = () => {
    setParts((prev) => prev.filter((p) => !p.selected));
  };

  const handleSelectCatalogModel = (catalogItem: Catalog3dModel) => {
    setActiveService("print_3d");
    setUploadError(null);
    const newPart: Print3dPartItem = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
      fileName: `[${catalogItem.source.toUpperCase()}] ${catalogItem.title}`,
      fileSize: 0,
      mesh: {
        volumeCm3: Number(
          (
            catalogItem.estimatedWeightGrams /
            PRINT_3D_MATERIAL_MAP[catalogItem.recommendedMaterial].density
          ).toFixed(1),
        ),
        dimensionsMm: catalogItem.dimensionsMm,
        triangleCount: 0,
        exceedsBuildVolume: false,
      },
      thumbnailDataUrl: catalogItem.imageUrl,
      materialId: catalogItem.recommendedMaterial,
      colorName: PRINT_3D_COLORS[0].name,
      infill: 15,
      layerHeight: 0.2,
      quantity: 1,
      selected: false,
      externalUrl: catalogItem.externalUrl.startsWith("http")
        ? catalogItem.externalUrl
        : undefined,
    };
    setParts((prev) => [...prev, newPart]);
    window.scrollTo({ top: 180, behavior: "smooth" });
  };

  // Build structured specification text for Admin to slice & quote accurately
  const combinedPrintDetails = [
    `[YÊU CẦU BÁO GIÁ IN 3D — ${parts.length} mô hình / ${totalQuantity} chi tiết]`,
    ...parts.map((p, idx) => {
      const mat = PRINT_3D_MATERIAL_MAP[p.materialId];
      const dimCm = p.mesh
        ? `${(p.mesh.dimensionsMm.x / 10).toFixed(1)}×${(p.mesh.dimensionsMm.y / 10).toFixed(1)}×${(p.mesh.dimensionsMm.z / 10).toFixed(1)} cm (${p.mesh.volumeCm3} cm³)`
        : "Chưa đọc kích thước";
      return `${idx + 1}. ${p.fileName}${p.fromZipName ? ` (trong ${p.fromZipName})` : ""} | SL: ${p.quantity} | ${mat.name} | Màu: ${p.colorName} | Lớp ${p.layerHeight.toFixed(2)}mm | Infill ${p.infill}% | ${dimCm}${p.externalUrl ? ` | Link mẫu: ${p.externalUrl}` : ""}`;
    }),
    printNote.trim() ? `Ghi chú thêm: ${printNote.trim()}` : "",
    printWantGhn && printShippingAddress.trim()
      ? `Giao hàng tận nơi (GHN): ${printShippingAddress.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");

  const combinedPrintContact = [
    printPhone.trim() ? `SĐT/Zalo: ${printPhone.trim()}` : "",
    printEmail.trim() ? `Email: ${printEmail.trim()}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const combinedDesignDetails = [
    designDetails.trim(),
    designRefLink.trim() ? `Link tệp tham khảo: ${designRefLink.trim()}` : "",
    designWantGhn && designShippingAddress.trim()
      ? `Giao hàng tận nơi (GHN): ${designShippingAddress.trim()}`
      : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  const combinedDesignContact = [
    designPhone.trim() ? `SĐT/Zalo: ${designPhone.trim()}` : "",
    designEmail.trim() ? `Email: ${designEmail.trim()}` : "",
  ]
    .filter(Boolean)
    .join(" · ");

  const remainingChars = Math.max(0, 20 - designDetails.trim().length);

  return (
    <div className="mx-auto max-w-6xl px-4 pb-24 pt-28 sm:px-6">
      {/* Top breadcrumb */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-a4)] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay về trang chủ</span>
          </Link>
          <h1 className="mt-2 font-display text-3xl font-extrabold text-white sm:text-4xl">
            Dịch vụ In 3D &amp; Thiết kế 3D
          </h1>
          <p className="mt-1 text-sm text-[var(--brand-mu)]">
            Tải lên 1 hoặc nhiều file 3D (hỗ trợ cả file ZIP) để nhóm kiểm tra
            trên slicer và gửi báo giá chính xác theo gram nhựa.
          </p>
        </div>
      </div>

      {/* CHỌN DỊCH VỤ (Chỉ 2 dịch vụ: In 3D & Thiết kế 3D) */}
      <div className="glass-surface mt-6 rounded-3xl p-4 sm:p-5">
        <div className="text-[11px] font-extrabold uppercase tracking-wider text-[var(--brand-mu)]">
          CHỌN DỊCH VỤ
        </div>
        <div className="mt-3 grid gap-3 sm:grid-cols-2">
          <button
            type="button"
            onClick={() => setActiveService("print_3d")}
            className={cn(
              "flex items-start gap-3 rounded-2xl border p-4 text-left transition-all",
              activeService === "print_3d"
                ? "border-[var(--brand-a4)] bg-[rgba(124,108,255,0.18)] shadow-[0_0_0_1px_var(--brand-a4)]"
                : "border-[var(--brand-line)] bg-white/[0.03] hover:bg-white/[0.06]",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border",
                activeService === "print_3d"
                  ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                  : "border-white/30",
              )}
            >
              {activeService === "print_3d" && <Check className="h-3.5 w-3.5" />}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <Box className="h-4 w-4 text-[var(--brand-a4)]" />
                <span>Dịch vụ in 3D</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--brand-mu)]">
                Tải file STL, OBJ, STEP, 3MF hoặc ZIP. Admin cắt lớp (slicer) và
                báo giá chính xác theo đúng bảng giá vật liệu (PLA / PETG / ABS
                / TPU).
              </p>
            </div>
          </button>

          <button
            type="button"
            onClick={() => setActiveService("design_3d")}
            className={cn(
              "flex items-start gap-3 rounded-2xl border p-4 text-left transition-all",
              activeService === "design_3d"
                ? "border-[var(--brand-a4)] bg-[rgba(124,108,255,0.18)] shadow-[0_0_0_1px_var(--brand-a4)]"
                : "border-[var(--brand-line)] bg-white/[0.03] hover:bg-white/[0.06]",
            )}
          >
            <span
              className={cn(
                "mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border",
                activeService === "design_3d"
                  ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                  : "border-white/30",
              )}
            >
              {activeService === "design_3d" && (
                <Check className="h-3.5 w-3.5" />
              )}
            </span>
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <PenTool className="h-4 w-4 text-[var(--brand-a4)]" />
                <span>Thiết kế 3D</span>
              </div>
              <p className="mt-1 text-xs leading-relaxed text-[var(--brand-mu)]">
                Gửi mô tả và thông tin liên hệ, nhóm đọc rồi báo giá theo đúng
                yêu cầu của bạn. Xuất file STL/STEP sẵn sàng in.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* ========================================================= */}
      {/* TAB 1: DỊCH VỤ IN 3D (Multi-file + ZIP + Admin Quote)     */}
      {/* ========================================================= */}
      {activeService === "print_3d" && (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
          {/* LEFT: Upload Zone + Vertical Models List + Material Price Table */}
          <div className="space-y-6">
            {/* Upload Dropzone */}
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDragging(true);
              }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragging(false);
                if (e.dataTransfer.files?.length) {
                  void handleFilesSelected(e.dataTransfer.files);
                }
              }}
              className={cn(
                "rounded-3xl border-2 border-dashed p-6 text-center transition-all sm:p-9",
                isDragging
                  ? "border-[var(--brand-a4)] bg-[rgba(124,108,255,0.16)]"
                  : "border-[var(--brand-a4)]/45 bg-white/[0.03]",
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept={ACCEPTED_3D_FORMATS}
                onChange={(e) => {
                  if (e.target.files?.length) {
                    void handleFilesSelected(e.target.files);
                  }
                  e.target.value = "";
                }}
                className="hidden"
              />

              <Button
                type="button"
                disabled={uploadingModels}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[52px] rounded-2xl bg-[var(--brand-a4)] px-8 text-base font-extrabold text-[var(--brand-ink)] shadow-[0_14px_34px_-10px_var(--brand-a3)] hover:bg-white"
              >
                {uploadingModels ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Đang giải nén &amp; đọc mô hình...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-5 w-5" />
                    <span>Tải lên mô hình 3D (nhiều file hoặc ZIP)</span>
                  </>
                )}
              </Button>

              <p className="mt-4 text-xs font-semibold text-white/90 sm:text-sm">
                STL · OBJ · 3MF · AMF · STEP · STP · ZIP · Tối đa 50 MB · In tối
                đa 25.6 cm mỗi cạnh
              </p>
              <p className="mt-1.5 text-xs text-[var(--brand-mu)]">
                Xuất file theo mm · Thành dày trên 1,2 mm · Chi tiết mỏng nhất
                trên 1 mm
              </p>
              <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-emerald-300/90">
                <Lock className="h-3.5 w-3.5" />
                <span>Mọi file tải lên đều được bảo mật.</span>
              </p>

              <div className="mt-4 flex justify-center">
                <div className="inline-flex flex-wrap items-center justify-center gap-2 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-4 py-1.5 text-xs font-semibold text-emerald-200">
                  <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                  <span>100% nhựa chất lượng cao từ</span>
                  <span className="rounded-full border border-emerald-300/40 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    eSUN
                  </span>
                  <span className="rounded-full border border-emerald-300/40 bg-emerald-400/15 px-2.5 py-0.5 text-[11px] font-bold text-white">
                    Bambu Lab
                  </span>
                </div>
              </div>

              {uploadError && (
                <div className="mt-4 rounded-2xl border border-red-400/40 bg-red-500/15 px-4 py-2.5 text-xs font-medium text-red-200">
                  {uploadError}
                </div>
              )}

              <p className="mt-4 text-xs text-[var(--brand-mu)]">
                Chưa có file 3D?{" "}
                <a
                  href="#kho-mau-3d"
                  className="font-bold text-[var(--brand-a4)] underline-offset-4 hover:underline"
                >
                  Khám phá kho mẫu Thingiverse &amp; MakerWorld bên dưới ↓
                </a>
              </p>
            </div>

            {/* VERTICAL MODEL LIST ("Mô hình của bạn" — matching reference screenshot) */}
            {parts.length > 0 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 px-1">
                  <h2 className="font-display text-lg font-extrabold text-white">
                    Mô hình của bạn ({parts.length})
                  </h2>
                  <div className="flex items-center gap-2 text-xs">
                    <label className="inline-flex cursor-pointer items-center gap-1.5 text-[var(--brand-mu)] hover:text-white">
                      <input
                        type="checkbox"
                        checked={allSelected}
                        onChange={toggleSelectAll}
                        className="h-4 w-4 rounded border-white/30 accent-[var(--brand-a4)]"
                      />
                      <span>Chọn tất cả</span>
                    </label>
                    {selectedCount > 0 && (
                      <button
                        type="button"
                        onClick={removeSelected}
                        className="inline-flex items-center gap-1 rounded-xl border border-red-400/35 bg-red-500/15 px-2.5 py-1 font-bold text-red-200 hover:bg-red-500/25"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa đã chọn ({selectedCount})</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Stacked vertical cards */}
                <div className="space-y-3">
                  {parts.map((part) => {
                    const mat = PRINT_3D_MATERIAL_MAP[part.materialId];
                    const colorHex =
                      PRINT_3D_COLORS.find((c) => c.name === part.colorName)
                        ?.hex || "#F8FAFC";
                    const isEditing = editingPartId === part.id;

                    return (
                      <div
                        key={part.id}
                        className="glass-surface rounded-2xl p-4 transition-all"
                      >
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            checked={part.selected}
                            onChange={(e) =>
                              updatePart(part.id, { selected: e.target.checked })
                            }
                            aria-label={`Chọn ${part.fileName}`}
                            className="mt-7 h-4 w-4 shrink-0 rounded border-white/30 accent-[var(--brand-a4)]"
                          />

                          {/* Static isometric 2D thumbnail (no heavy 360° canvas) */}
                          <div className="relative grid h-20 w-20 shrink-0 place-items-center overflow-hidden rounded-xl border border-[var(--brand-line)] bg-[#141332]">
                            {part.thumbnailDataUrl ? (
                              /* eslint-disable-next-line @next/next/no-img-element */
                              <img
                                src={part.thumbnailDataUrl}
                                alt={part.fileName}
                                className="h-full w-full object-cover"
                              />
                            ) : (
                              <FileBox className="h-8 w-8 text-[var(--brand-a4)]/80" />
                            )}
                          </div>

                          {/* Middle info */}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-start justify-between gap-2">
                              <div className="min-w-0">
                                <div className="truncate text-sm font-extrabold text-white">
                                  {part.fileName}
                                </div>
                                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-[var(--brand-mu)]">
                                  {part.mesh && (
                                    <span>
                                      {(part.mesh.dimensionsMm.x / 10).toFixed(1)}×
                                      {(part.mesh.dimensionsMm.y / 10).toFixed(1)}×
                                      {(part.mesh.dimensionsMm.z / 10).toFixed(1)}{" "}
                                      cm · {part.mesh.volumeCm3} cm³
                                    </span>
                                  )}
                                  {part.fromZipName && (
                                    <span className="rounded bg-white/10 px-1.5 py-0.5 text-[10px] text-[var(--brand-a4)]">
                                      ZIP: {part.fromZipName}
                                    </span>
                                  )}
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={() => removePart(part.id)}
                                aria-label={`Xóa ${part.fileName}`}
                                className="rounded-lg p-1 text-[var(--brand-mu)] hover:bg-red-500/20 hover:text-red-200"
                              >
                                <X className="h-4 w-4" />
                              </button>
                            </div>

                            {part.mesh?.exceedsBuildVolume && (
                              <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg border border-amber-400/40 bg-amber-500/15 px-2 py-0.5 text-[11px] text-amber-200">
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                <span>
                                  Vượt khổ in {PRINT_3D_MAX_EDGE_MM / 10}cm — Admin
                                  sẽ tư vấn chia mảnh khi báo giá
                                </span>
                              </div>
                            )}

                            {/* Spec pills */}
                            <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2 py-0.5 font-semibold text-white/90">
                                FDM · {part.layerHeight.toFixed(2)}mm
                              </span>
                              <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2 py-0.5 font-semibold text-white/90">
                                {mat.name}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.06] px-2 py-0.5 font-semibold text-white/90">
                                <span
                                  className="h-2.5 w-2.5 rounded-full border border-white/30"
                                  style={{ backgroundColor: colorHex }}
                                />
                                {part.colorName}
                              </span>
                              <span className="rounded-lg border border-white/10 bg-white/[0.06] px-2 py-0.5 font-semibold text-white/90">
                                Infill {part.infill}%
                              </span>
                            </div>

                            {/* Edit & Duplicate buttons */}
                            <div className="mt-2.5 flex flex-wrap items-center gap-2">
                              <button
                                type="button"
                                onClick={() =>
                                  setEditingPartId(isEditing ? null : part.id)
                                }
                                className={cn(
                                  "inline-flex h-8 items-center gap-1.5 rounded-xl px-3 text-xs font-bold transition-colors",
                                  isEditing
                                    ? "bg-white text-[var(--brand-ink)]"
                                    : "bg-[var(--brand-a4)] text-[var(--brand-ink)] hover:bg-white",
                                )}
                              >
                                <Settings2 className="h-3.5 w-3.5" />
                                <span>
                                  {isEditing ? "Đóng chỉnh sửa" : "Chỉnh sửa thông số"}
                                </span>
                              </button>
                              <button
                                type="button"
                                onClick={() => duplicatePart(part)}
                                className="inline-flex h-8 items-center gap-1 rounded-xl border border-[var(--brand-line)] bg-white/[0.04] px-2.5 text-xs font-semibold text-white/85 hover:bg-white/10"
                              >
                                <Copy className="h-3 w-3" />
                                <span>Nhân bản</span>
                              </button>
                            </div>
                          </div>
                        </div>

                        {/* Inline parameter editor */}
                        {isEditing && (
                          <div className="mt-3.5 space-y-3 rounded-2xl border border-[var(--brand-a4)]/30 bg-black/25 p-3.5">
                            <div className="grid gap-3 sm:grid-cols-3">
                              <div>
                                <div className="mb-1 text-[11px] font-bold text-[var(--brand-mu)]">
                                  Vật liệu nhựa
                                </div>
                                <select
                                  value={part.materialId}
                                  onChange={(e) =>
                                    updatePart(part.id, {
                                      materialId: e.target
                                        .value as Print3dMaterialId,
                                    })
                                  }
                                  className="h-9 w-full rounded-xl border border-[var(--brand-line)] bg-[#0E0D2B] px-2.5 text-xs font-bold text-white"
                                >
                                  {PRINT_3D_MATERIALS.map((m) => (
                                    <option key={m.id} value={m.id}>
                                      {m.name} (
                                      {new Intl.NumberFormat("vi-VN").format(
                                        m.pricePerGram,
                                      )}
                                      đ/g)
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <div className="mb-1 text-[11px] font-bold text-[var(--brand-mu)]">
                                  Độ đặc ruột (Infill)
                                </div>
                                <select
                                  value={part.infill}
                                  onChange={(e) =>
                                    updatePart(part.id, {
                                      infill: Number(e.target.value),
                                    })
                                  }
                                  className="h-9 w-full rounded-xl border border-[var(--brand-line)] bg-[#0E0D2B] px-2.5 text-xs font-bold text-white"
                                >
                                  {PRINT_3D_INFILL_OPTIONS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label} — {opt.desc.split(" (")[0]}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              <div>
                                <div className="mb-1 text-[11px] font-bold text-[var(--brand-mu)]">
                                  Độ mịn lớp in
                                </div>
                                <select
                                  value={part.layerHeight}
                                  onChange={(e) =>
                                    updatePart(part.id, {
                                      layerHeight: Number(e.target.value),
                                    })
                                  }
                                  className="h-9 w-full rounded-xl border border-[var(--brand-line)] bg-[#0E0D2B] px-2.5 text-xs font-bold text-white"
                                >
                                  {PRINT_3D_LAYER_HEIGHTS.map((opt) => (
                                    <option key={opt.value} value={opt.value}>
                                      {opt.label} ({opt.desc})
                                    </option>
                                  ))}
                                </select>
                              </div>
                            </div>

                            <div>
                              <div className="mb-1.5 text-[11px] font-bold text-[var(--brand-mu)]">
                                Màu sắc ({part.colorName})
                              </div>
                              <div className="flex flex-wrap gap-1.5">
                                {PRINT_3D_COLORS.map((c) => {
                                  const active = part.colorName === c.name;
                                  return (
                                    <button
                                      key={c.id}
                                      type="button"
                                      onClick={() =>
                                        updatePart(part.id, { colorName: c.name })
                                      }
                                      className={cn(
                                        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-[11px] font-semibold",
                                        active
                                          ? "border-[var(--brand-a4)] bg-[rgba(169,155,255,0.2)] text-white"
                                          : "border-white/10 bg-white/[0.03] text-[var(--brand-mu)] hover:text-white",
                                      )}
                                    >
                                      <span
                                        className="h-3 w-3 rounded-full border border-white/30"
                                        style={{ backgroundColor: c.hex }}
                                      />
                                      <span>{c.name}</span>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          </div>
                        )}

                        {/* Bottom row: Quantity & Admin-only quote notice */}
                        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3">
                          <div className="flex items-center gap-2">
                            <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--brand-mu)]">
                              Số lượng
                            </span>
                            <div className="inline-flex items-center gap-1 rounded-xl border border-[var(--brand-line)] bg-white/[0.04] p-0.5">
                              <button
                                type="button"
                                onClick={() =>
                                  updatePart(part.id, {
                                    quantity: Math.max(1, part.quantity - 1),
                                  })
                                }
                                className="grid h-7 w-7 place-items-center rounded-lg text-white hover:bg-white/10"
                                aria-label="Giảm số lượng"
                              >
                                <Minus className="h-3.5 w-3.5" />
                              </button>
                              <span className="w-7 text-center text-xs font-extrabold tabular-nums text-white">
                                {part.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() =>
                                  updatePart(part.id, {
                                    quantity: Math.min(50, part.quantity + 1),
                                  })
                                }
                                className="grid h-7 w-7 place-items-center rounded-lg text-white hover:bg-white/10"
                                aria-label="Tăng số lượng"
                              >
                                <Plus className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>

                          <div className="text-right">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--brand-mu)]">
                              Báo giá
                            </div>
                            <div className="text-xs font-extrabold text-amber-300">
                              Chờ Admin báo giá chính xác
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Official Material Pricing Reference Table */}
            <div className="glass-surface rounded-3xl p-5 sm:p-6">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <Layers className="h-4 w-4 text-[var(--brand-a4)]" />
                <h2>Bảng giá vật liệu in 3D tham khảo (tính theo gram nhựa)</h2>
              </div>
              <p className="mt-1 text-xs text-[var(--brand-mu)]">
                Chỉ Admin mới tiến hành cắt lớp (slicer) và báo giá chính xác để
                đảm bảo đúng trọng lượng nhựa &amp; support thực tế.
              </p>
              <div className="mt-4 divide-y divide-[var(--brand-line)]">
                {PRINT_3D_MATERIALS.map((mat) => (
                  <div
                    key={mat.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3 first:pt-1 last:pb-1"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {mat.name}
                        </span>
                        {mat.badge && (
                          <span className="rounded-full border border-[var(--brand-a4)]/35 bg-[var(--brand-a4)]/15 px-2 py-0.5 text-[10px] font-bold text-[var(--brand-a4)]">
                            {mat.badge}
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--brand-mu)]">
                        {mat.tagline}
                      </p>
                    </div>
                    <div className="font-display text-lg font-extrabold tabular-nums text-[var(--brand-a4)]">
                      {new Intl.NumberFormat("vi-VN").format(mat.pricePerGram)}
                      đ/g
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Sticky Admin Quote Request Panel */}
          <aside className="glass-surface sticky top-24 rounded-3xl p-5 sm:p-6">
            <form action={printFormAction} className="space-y-4">
              <input type="hidden" name="service_id" value={cad3dServiceId} />
              <input type="hidden" name="details" value={combinedPrintDetails} />
              <input type="hidden" name="contact" value={combinedPrintContact} />
              <input
                type="hidden"
                name="attachment_urls"
                value={JSON.stringify(uploadedArchives)}
              />
              <input type="text" name="website" className="hidden" tabIndex={-1} />

              <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-mu)]">
                CHI TIẾT BÁO GIÁ IN 3D
              </div>

              <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 p-3.5">
                <div className="flex items-center justify-between text-xs text-amber-100">
                  <span>Số lượng file / chi tiết</span>
                  <strong className="tabular-nums text-white">
                    {parts.length} mẫu · {totalQuantity} sp
                  </strong>
                </div>
                <div className="mt-1.5 text-sm font-extrabold text-amber-200">
                  Admin sẽ kiểm tra &amp; báo giá chính xác
                </div>
                <p className="mt-1 text-[11px] leading-relaxed text-amber-100/80">
                  Khách không cần tự ước lượng gram. Gửi file xong, Admin cắt
                  lớp trên slicer và gửi báo giá + mã QR thanh toán qua email /
                  mục Đơn hàng.
                </p>
              </div>

              {/* Expandable pricing formula */}
              <div className="border-y border-[var(--brand-line)] py-2.5">
                <button
                  type="button"
                  onClick={() => setShowPriceInfo((v) => !v)}
                  className="flex w-full items-center justify-between text-xs font-bold text-white/90 hover:text-[var(--brand-a4)]"
                >
                  <span>Giá được Admin tính thế nào?</span>
                  {showPriceInfo ? (
                    <ChevronUp className="h-4 w-4" />
                  ) : (
                    <ChevronDown className="h-4 w-4" />
                  )}
                </button>
                {showPriceInfo && (
                  <div className="mt-2 space-y-1 text-[11px] leading-relaxed text-[var(--brand-mu)]">
                    <p>
                      <strong className="text-white">Công thức chuẩn:</strong>{" "}
                      Trọng lượng nhựa thực tế trên slicer (g) × Đơn giá nhựa ×
                      Số lượng.
                    </p>
                    <p>
                      PLA: 1.200đ/g · PETG: 1.000đ/g · ABS: 1.800đ/g · TPU:
                      2.300đ/g.
                    </p>
                  </div>
                )}
              </div>

              {printReqState.status === "success" && (
                <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-3.5 text-xs leading-relaxed text-emerald-100">
                  <div className="flex items-center gap-1.5 font-extrabold text-white">
                    <CheckCircle2 className="h-4 w-4 text-emerald-300" />
                    <span>Đã gửi yêu cầu báo giá in 3D!</span>
                  </div>
                  <p className="mt-1">
                    {printReqState.message} Nhớ kiểm tra cả mục{" "}
                    <strong>Thư rác (Spam)</strong> nếu chưa thấy email báo
                    giá từ <span className="font-mono">3dslidestudio@gmail.com</span>.
                  </p>
                </div>
              )}

              {printReqState.status === "error" && (
                <div className="rounded-2xl border border-red-400/40 bg-red-500/15 p-3 text-xs font-semibold text-red-200">
                  {printReqState.message || "Vui lòng kiểm tra lại thông tin."}
                </div>
              )}

              {/* Customer contact fields for quote */}
              <div className="space-y-2.5">
                <Input
                  name="customer_name"
                  required
                  value={printName}
                  onChange={(e) => setPrintName(e.target.value)}
                  placeholder="Tên của bạn *"
                  className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
                />
                <Input
                  required
                  value={printPhone}
                  onChange={(e) => setPrintPhone(e.target.value)}
                  placeholder="Số điện thoại / Zalo *"
                  className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
                />
                <Input
                  type="email"
                  value={printEmail}
                  onChange={(e) => setPrintEmail(e.target.value)}
                  placeholder="Email (nhận báo giá & tiến độ tự động)"
                  className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
                />
                <Input
                  value={printNote}
                  onChange={(e) => setPrintNote(e.target.value)}
                  placeholder="Ghi chú thêm (nếu có)..."
                  className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
                />

                {/* Optional GHN shipping address */}
                <div className="space-y-1.5 rounded-xl border border-orange-400/25 bg-orange-500/[0.07] p-3">
                  <label className="flex cursor-pointer items-center gap-2 text-xs font-bold text-white">
                    <input
                      type="checkbox"
                      checked={printWantGhn}
                      onChange={(e) => setPrintWantGhn(e.target.checked)}
                      className="h-4 w-4 rounded border-white/30 accent-orange-400"
                    />
                    <Truck className="h-3.5 w-3.5 text-orange-300" />
                    <span>Giao hàng tận nơi qua GHN (tùy chọn)</span>
                  </label>
                  {printWantGhn && (
                    <Input
                      value={printShippingAddress}
                      onChange={(e) => setPrintShippingAddress(e.target.value)}
                      placeholder="Địa chỉ nhận hàng (số nhà, phường, quận, tỉnh)..."
                      className="h-9 rounded-lg border-orange-400/35 bg-white/[0.06] text-xs text-white"
                    />
                  )}
                </div>
              </div>

              <Button
                type="submit"
                disabled={
                  printPending ||
                  parts.length === 0 ||
                  !printName.trim() ||
                  !printPhone.trim()
                }
                className="min-h-[48px] w-full rounded-2xl bg-[var(--brand-a4)] text-sm font-extrabold text-[var(--brand-ink)] hover:bg-white disabled:opacity-50"
              >
                {printPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang gửi yêu cầu...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Gửi yêu cầu báo giá in 3D</span>
                  </>
                )}
              </Button>
              <p className="text-center text-[11px] text-[var(--brand-mu)]">
                Chưa mất phí và chưa phải thanh toán trước khi nhận báo giá.
              </p>
            </form>
          </aside>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: THIẾT KẾ 3D (Admin-only Quote)                     */}
      {/* ========================================================= */}
      {activeService === "design_3d" && (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          <form
            action={designFormAction}
            className="glass-surface space-y-5 rounded-3xl p-5 sm:p-7"
          >
            <input type="hidden" name="service_id" value={cad3dServiceId} />
            <input type="hidden" name="details" value={combinedDesignDetails} />
            <input type="hidden" name="contact" value={combinedDesignContact} />
            <input
              type="hidden"
              name="attachment_urls"
              value={JSON.stringify(designFiles)}
            />
            <input type="text" name="website" className="hidden" tabIndex={-1} />

            {designReqState.status === "success" && (
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-sm text-emerald-100">
                <div className="flex items-center gap-2 font-bold text-white">
                  <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                  <span>Đã gửi yêu cầu thiết kế 3D thành công!</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed">
                  {designReqState.message} Nhớ kiểm tra thêm mục{" "}
                  <strong>Thư rác (Spam)</strong> nếu chưa thấy email báo giá từ{" "}
                  <span className="font-mono">3dslidestudio@gmail.com</span> nhé!
                </p>
              </div>
            )}

            {designReqState.status === "error" && (
              <div className="rounded-2xl border border-red-400/40 bg-red-500/15 p-4 text-xs font-semibold text-red-200">
                {designReqState.message || "Vui lòng kiểm tra lại thông tin yêu cầu."}
              </div>
            )}

            <div className="space-y-1.5">
              <Label
                htmlFor="design_desc"
                className="text-sm font-bold text-white"
              >
                Mô tả yêu cầu <span className="text-red-400">*</span>
              </Label>
              <textarea
                id="design_desc"
                rows={5}
                required
                minLength={5}
                value={designDetails}
                onChange={(e) => setDesignDetails(e.target.value)}
                placeholder="Ví dụ: Mình cần một giá đỡ điện thoại gắn lên tay lái xe máy, ống tay lái đường kính 22mm, đỡ được máy 6.7 inch, có chỗ luồn dây sạc."
                className="w-full rounded-2xl border border-[var(--brand-line)] bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-[var(--brand-mu)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]"
              />
              {remainingChars > 0 && (
                <p className="text-xs font-medium text-amber-300">
                  Nên mô tả rõ hơn (cần thêm {remainingChars} ký tự nữa để Admin
                  báo giá chính xác).
                </p>
              )}
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label
                  htmlFor="design_deadline"
                  className="text-xs font-bold text-white"
                >
                  Cần trước ngày
                </Label>
                <Input
                  id="design_deadline"
                  name="deadline"
                  type="date"
                  value={designDeadline}
                  onChange={(e) => setDesignDeadline(e.target.value)}
                  className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white [color-scheme:dark]"
                />
                <p className="text-[11px] text-[var(--brand-mu)]">
                  Không bắt buộc. Nếu gấp, nhóm sẽ ưu tiên trao đổi ngay.
                </p>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="design_ref_link"
                  className="text-xs font-bold text-white"
                >
                  Đường dẫn tệp tham khảo
                </Label>
                <Input
                  id="design_ref_link"
                  type="url"
                  value={designRefLink}
                  onChange={(e) => setDesignRefLink(e.target.value)}
                  placeholder="Link Google Drive, Dropbox chứa ảnh phác tay..."
                  className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white"
                />
                <p className="text-[11px] text-[var(--brand-mu)]">
                  Không bắt buộc. Ảnh chụp, bản phác tay hay bản vẽ đều được.
                </p>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs font-bold text-white">
                Hoặc đính kèm trực tiếp ảnh phác thảo / bản vẽ (không bắt buộc)
              </Label>
              <FileAttachmentPicker
                files={designFiles}
                onChange={setDesignFiles}
                compact
              />
            </div>

            <div className="space-y-4 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-4 sm:p-5">
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Nhóm liên hệ lại bằng cách nào?
                </h3>
                <p className="mt-0.5 text-xs text-[var(--brand-mu)]">
                  Thiết kế 3D mỗi việc mỗi khác — Admin đọc yêu cầu rồi báo giá
                  &amp; thời gian hoàn thành chính xác cho bạn.
                </p>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Label
                    htmlFor="design_name"
                    className="text-xs font-bold text-white"
                  >
                    Tên của bạn <span className="text-red-400">*</span>
                  </Label>
                  <Input
                    id="design_name"
                    name="customer_name"
                    required
                    value={designName}
                    onChange={(e) => setDesignName(e.target.value)}
                    placeholder="Nguyễn Văn A"
                    className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white"
                  />
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="design_phone"
                    className="text-xs font-bold text-white"
                  >
                    Số điện thoại / Zalo <span className="text-red-400">*</span>
                  </Label>
                  <Input
                    id="design_phone"
                    required
                    value={designPhone}
                    onChange={(e) => setDesignPhone(e.target.value)}
                    placeholder="09xx xxx xxx"
                    className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <Label
                  htmlFor="design_email"
                  className="text-xs font-bold text-white"
                >
                  Email (khuyến nghị để nhận báo giá &amp; tiến độ tự động)
                </Label>
                <Input
                  id="design_email"
                  type="email"
                  value={designEmail}
                  onChange={(e) => setDesignEmail(e.target.value)}
                  placeholder="ban@example.com"
                  className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white"
                />
              </div>

              {/* Optional GHN Delivery Address */}
              <div className="space-y-2 rounded-2xl border border-orange-400/25 bg-orange-500/[0.07] p-3.5">
                <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-white">
                  <input
                    type="checkbox"
                    checked={designWantGhn}
                    onChange={(e) => setDesignWantGhn(e.target.checked)}
                    className="h-4 w-4 rounded border-white/30 accent-orange-400"
                  />
                  <Truck className="h-4 w-4 text-orange-300" />
                  <span>
                    Giao hàng tận nơi qua GHN{" "}
                    <span className="font-normal text-[var(--brand-mu)]">
                      (không bắt buộc — nếu bạn muốn in 3D và ship tận nhà)
                    </span>
                  </span>
                </label>
                {designWantGhn && (
                  <Input
                    type="text"
                    value={designShippingAddress}
                    onChange={(e) => setDesignShippingAddress(e.target.value)}
                    placeholder="Nhập địa chỉ nhận hàng: Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP..."
                    className="h-11 rounded-xl border-orange-400/35 bg-white/[0.06] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
                  />
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[var(--brand-line)] pt-4">
              <span className="text-xs text-[var(--brand-mu)]">
                Gửi yêu cầu chưa mất phí và chưa phải thanh toán gì.
              </span>
              <Button
                type="submit"
                disabled={
                  designPending ||
                  designDetails.trim().length < 5 ||
                  !designName.trim() ||
                  !designPhone.trim()
                }
                className="min-h-[46px] rounded-2xl bg-[var(--brand-a4)] px-6 text-sm font-extrabold text-[var(--brand-ink)] hover:bg-white disabled:opacity-50"
              >
                {designPending ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang gửi...</span>
                  </>
                ) : (
                  <>
                    <Send className="h-4 w-4" />
                    <span>Gửi yêu cầu</span>
                  </>
                )}
              </Button>
            </div>
          </form>

          <aside className="glass-surface space-y-4 rounded-3xl p-5 sm:p-6">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-a4)]">
              MẪU YÊU CẦU PHỔ BIẾN
            </div>
            <h3 className="font-display text-lg font-extrabold text-white">
              Chọn nhanh để điền mô tả
            </h3>
            <p className="text-xs leading-relaxed text-[var(--brand-mu)]">
              Bấm chọn một mẫu quen thuộc bên dưới rồi chỉnh lại kích thước theo
              ý bạn:
            </p>

            <div className="space-y-2">
              {DESIGN_TEMPLATES.map((tpl) => (
                <button
                  key={tpl.label}
                  type="button"
                  onClick={() => setDesignDetails(tpl.prompt)}
                  className="flex w-full items-center gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] px-3.5 py-2.5 text-left text-xs font-semibold text-white transition-colors hover:border-[var(--brand-a4)]/60 hover:bg-[rgba(169,155,255,0.12)]"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0 text-[var(--brand-a4)]" />
                  <span>{tpl.label}</span>
                </button>
              ))}
            </div>

            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/10 p-3.5 text-xs leading-relaxed text-emerald-100">
              <strong className="text-white">Bàn giao chuẩn in 3D:</strong> File
              xuất định dạng <span className="font-mono">.STL / .STEP</span>{" "}
              kèm bảo hành chỉnh sửa miễn phí trong 24h.
            </div>
          </aside>
        </div>
      )}

      {/* Kho mô hình 3D Thingiverse & MakerWorld kèm bộ lọc & tìm kiếm */}
      <Print3dModelLibrary onSelectModelForPrint={handleSelectCatalogModel} />
    </div>
  );
}
