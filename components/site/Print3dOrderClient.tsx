"use client";

import { useActionState, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowLeft,
  Box,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  FileBox,
  Layers,
  Loader2,
  Lock,
  Minus,
  PenTool,
  Plus,
  Send,
  ShoppingBag,
  Sparkles,
  Truck,
  Upload,
  X,
} from "lucide-react";
import { submitRequestAction, type SubmitRequestState } from "@/app/actions";
import { formatVnd } from "@/lib/format";
import {
  analyze3dModelFile,
  computePrint3dUnitPriceVnd,
  estimatePrint3dWeightGrams,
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
import { createClient } from "@/lib/supabase/client";
import type { OrderAttachment } from "@/lib/types";
import { cn, hasEnvVars } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCart } from "./CartProvider";
import { FileAttachmentPicker } from "./FileAttachmentPicker";
import { Model3dPreviewCanvas } from "./Model3dPreviewCanvas";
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

interface Uploaded3dModel {
  fileName: string;
  fileSize: number;
  fileUrl: string | null;
  mesh: ParsedMeshStats | null;
  rawFile?: File | null;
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
  const {
    addItem,
    openCart,
    itemCount,
    shippingAddress: cartShippingAddress,
    setShippingAddress: setCartShippingAddress,
  } = useCart();

  const [activeService, setActiveService] = useState<"print_3d" | "design_3d">(
    initialService,
  );

  // ---- TAB 1: PRINT 3D STATE ----
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploadingModel, setUploadingModel] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [model, setModel] = useState<Uploaded3dModel | null>(null);

  const [materialId, setMaterialId] = useState<Print3dMaterialId>("pla");
  const [colorName, setColorName] = useState<string>(PRINT_3D_COLORS[0].name);
  const [infill, setInfill] = useState<number>(15);
  const [layerHeight, setLayerHeight] = useState<number>(0.2);
  const [quantity, setQuantity] = useState<number>(1);
  const [manualWeightGrams, setManualWeightGrams] = useState<number>(30);
  const [useManualWeight, setUseManualWeight] = useState<boolean>(false);
  const [showPriceInfo, setShowPriceInfo] = useState<boolean>(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [printWantGhn, setPrintWantGhn] = useState<boolean>(false);
  const [printShippingAddress, setPrintShippingAddress] = useState<string>(
    cartShippingAddress || "",
  );

  // ---- TAB 2: DESIGN 3D STATE ----
  const [designDetails, setDesignDetails] = useState("");
  const [designDeadline, setDesignDeadline] = useState("");
  const [designRefLink, setDesignRefLink] = useState("");
  const [designName, setDesignName] = useState(defaultName);
  const [designPhone, setDesignPhone] = useState("");
  const [designEmail, setDesignEmail] = useState(defaultEmail);
  const [designWantGhn, setDesignWantGhn] = useState(false);
  const [designShippingAddress, setDesignShippingAddress] = useState("");
  const [designFiles, setDesignFiles] = useState<OrderAttachment[]>([]);
  const [reqState, reqFormAction, reqPending] = useActionState(
    submitRequestAction,
    INITIAL_REQ_STATE,
  );

  // Auto-calculated weight from mesh
  const autoWeightGrams = useMemo(() => {
    if (!model?.mesh) return null;
    return estimatePrint3dWeightGrams(model.mesh.volumeCm3, materialId, infill);
  }, [model, materialId, infill]);

  const effectiveWeightGrams = useMemo(() => {
    if (!model) return 0;
    if (autoWeightGrams !== null && !useManualWeight) {
      return autoWeightGrams;
    }
    return Math.max(1, Math.round(manualWeightGrams || 1));
  }, [model, autoWeightGrams, useManualWeight, manualWeightGrams]);

  const selectedMaterial = PRINT_3D_MATERIAL_MAP[materialId];

  const unitPriceVnd = useMemo(() => {
    if (!model || effectiveWeightGrams <= 0) return 0;
    return computePrint3dUnitPriceVnd(materialId, effectiveWeightGrams);
  }, [model, materialId, effectiveWeightGrams]);

  const totalPriceVnd = unitPriceVnd * quantity;

  useEffect(() => {
    if (reqState.status === "success") {
      setDesignDetails("");
      setDesignRefLink("");
      setDesignFiles([]);
    }
  }, [reqState.status]);

  const handleModelFile = async (file: File) => {
    setUploadError(null);
    setSavedToast(null);

    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    if (!ALLOWED_3D_EXTS.has(ext)) {
      setUploadError(
        `Định dạng "${file.name}" không hỗ trợ. Vui lòng chọn STL, OBJ, 3MF, AMF, STEP, STP hoặc ZIP.`,
      );
      return;
    }

    if (file.size > MAX_3D_FILE_SIZE) {
      setUploadError(
        `File "${file.name}" vượt quá 50 MB. Bạn có thể nén ZIP hoặc gửi link Drive ở mục Thiết kế 3D.`,
      );
      return;
    }

    setUploadingModel(true);
    try {
      // 1. Parse STL / OBJ right in the browser for instant dimensions & weight
      const mesh = await analyze3dModelFile(file);

      // 2. Upload file to Supabase Storage so Admin receives the exact model
      let fileUrl: string | null = null;
      if (hasEnvVars) {
        const supabase = createClient();
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `print-3d/${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
        const { error: storageErr } = await supabase.storage
          .from("order-attachments")
          .upload(path, file, { upsert: false });

        if (storageErr) {
          throw new Error(
            `Không thể tải file 3D lên hệ thống (${storageErr.message}).`,
          );
        }

        const { data: pub } = supabase.storage
          .from("order-attachments")
          .getPublicUrl(path);
        fileUrl = pub.publicUrl;
      }

      setModel({
        fileName: file.name,
        fileSize: file.size,
        fileUrl,
        mesh,
        rawFile: ext === "stl" || ext === "obj" ? file : null,
      });

      if (mesh) {
        setUseManualWeight(false);
        setManualWeightGrams(
          estimatePrint3dWeightGrams(mesh.volumeCm3, materialId, infill),
        );
      } else {
        setUseManualWeight(true);
        setManualWeightGrams(30);
      }
    } catch (err: unknown) {
      setUploadError(
        err instanceof Error
          ? err.message
          : "Không thể xử lý file 3D. Vui lòng thử lại.",
      );
    } finally {
      setUploadingModel(false);
    }
  };

  const handleSaveToCart = (openDrawerAfter = false) => {
    if (!model) {
      if (openDrawerAfter) {
        openCart();
      } else {
        setUploadError("Vui lòng tải lên mô hình 3D trước khi lưu vào giỏ.");
      }
      return;
    }

    const mat = PRINT_3D_MATERIAL_MAP[materialId];
    const dimText = model.mesh
      ? `${model.mesh.dimensionsMm.x}×${model.mesh.dimensionsMm.y}×${model.mesh.dimensionsMm.z}mm`
      : null;

    addItem({
      serviceId: "print-3d",
      serviceName: `In 3D: ${model.fileName}`,
      basePriceVnd: unitPriceVnd,
      addonIds: [],
      addonNames: [
        `${mat.name} (${new Intl.NumberFormat("vi-VN").format(mat.pricePerGram)}đ/g)`,
        `Màu: ${colorName}`,
        `Infill ${infill}%`,
        `Lớp ${layerHeight.toFixed(2)}mm`,
        `~${effectiveWeightGrams}g`,
        ...(dimText ? [dimText] : []),
      ],
      addonsTotalVnd: 0,
      isRush: false,
      rushMultiplier: 1,
      quantity,
      print3d: {
        materialId,
        color: colorName,
        infill,
        layerHeight,
        weightGrams: effectiveWeightGrams,
        fileName: model.fileName,
        fileUrl: model.fileUrl,
        fileSize: model.fileSize,
        dimensionsMm: model.mesh?.dimensionsMm ?? null,
      },
    });

    if (printWantGhn && printShippingAddress.trim()) {
      setCartShippingAddress(printShippingAddress.trim());
    }

    setSavedToast(
      `Đã lưu "${model.fileName}" (${quantity} sp • ${formatVnd(totalPriceVnd)}) vào giỏ hàng!`,
    );

    if (openDrawerAfter) {
      openCart();
    }
  };

  const handleSelectCatalogModel = (catalogItem: Catalog3dModel) => {
    setActiveService("print_3d");
    setUploadError(null);
    setSavedToast(null);
    setMaterialId(catalogItem.recommendedMaterial);
    setInfill(15);
    setQuantity(1);
    setUseManualWeight(true);
    setManualWeightGrams(catalogItem.estimatedWeightGrams);
    setModel({
      fileName: `[${catalogItem.source.toUpperCase()}] ${catalogItem.title}`,
      fileSize: 0,
      fileUrl: null,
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
    });
    window.scrollTo({ top: 120, behavior: "smooth" });
  };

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
            Tải mô hình 3D để ước tính khối lượng &amp; báo giá tức thì, hoặc
            gửi mô tả để nhóm dựng file CAD 3D theo yêu cầu.
          </p>
        </div>

        <button
          type="button"
          onClick={openCart}
          className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border border-[var(--brand-a4)]/40 bg-[rgba(169,155,255,0.12)] px-4 text-sm font-bold text-white transition-colors hover:bg-[rgba(169,155,255,0.22)]"
        >
          <ShoppingBag className="h-4 w-4 text-[var(--brand-a4)]" />
          <span>Giỏ hàng ({itemCount})</span>
        </button>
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
                In 3D nhanh, giao đúng hẹn. Máy hiện đại, vật liệu chính hãng,
                12 màu (PLA / PETG / ABS / TPU).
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
      {/* TAB 1: DỊCH VỤ IN 3D                                      */}
      {/* ========================================================= */}
      {activeService === "print_3d" && (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* LEFT: Upload & Configuration */}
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
                const dropped = e.dataTransfer.files?.[0];
                if (dropped) void handleModelFile(dropped);
              }}
              className={cn(
                "rounded-3xl border-2 border-dashed p-6 text-center transition-all sm:p-10",
                isDragging
                  ? "border-[var(--brand-a4)] bg-[rgba(124,108,255,0.16)]"
                  : "border-[var(--brand-a4)]/45 bg-white/[0.03]",
              )}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept={ACCEPTED_3D_FORMATS}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void handleModelFile(file);
                }}
                className="hidden"
              />

              <Button
                type="button"
                disabled={uploadingModel}
                onClick={() => fileInputRef.current?.click()}
                className="min-h-[52px] rounded-2xl bg-[var(--brand-a4)] px-8 text-base font-extrabold text-[var(--brand-ink)] shadow-[0_14px_34px_-10px_var(--brand-a3)] hover:bg-white"
              >
                {uploadingModel ? (
                  <>
                    <Loader2 className="h-5 w-5 animate-spin" />
                    <span>Đang phân tích &amp; tải mô hình...</span>
                  </>
                ) : (
                  <>
                    <Upload className="h-5 w-5" />
                    <span>
                      {model ? "Đổi mô hình 3D khác" : "Tải lên mô hình 3D"}
                    </span>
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

            {/* Uploaded Model Summary + Print Config */}
            {model && (
              <div className="glass-surface space-y-6 rounded-3xl p-5 sm:p-6">
                {/* File Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--brand-line)] pb-4">
                  <div className="flex items-start gap-3">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-[rgba(169,155,255,0.16)] text-[var(--brand-a4)]">
                      <FileBox className="h-5 w-5" />
                    </span>
                    <div>
                      <div className="text-base font-extrabold text-white">
                        {model.fileName}
                      </div>
                      <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-[var(--brand-mu)]">
                        <span>
                          {model.fileSize >= 1024 * 1024
                            ? `${(model.fileSize / (1024 * 1024)).toFixed(2)} MB`
                            : `${Math.max(1, Math.round(model.fileSize / 1024))} KB`}
                        </span>
                        {model.mesh && (
                          <>
                            <span>•</span>
                            <span className="text-white">
                              {model.mesh.dimensionsMm.x} ×{" "}
                              {model.mesh.dimensionsMm.y} ×{" "}
                              {model.mesh.dimensionsMm.z} mm
                            </span>
                            <span>•</span>
                            <span>Thể tích: {model.mesh.volumeCm3} cm³</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setModel(null);
                      setSavedToast(null);
                    }}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-white/10 bg-white/5 text-[var(--brand-mu)] hover:bg-red-500/20 hover:text-red-200"
                    aria-label="Xóa mô hình"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {/* Interactive 360° Three.js 3D Preview (for uploaded STL / OBJ files) */}
                {model.rawFile && (
                  <Model3dPreviewCanvas
                    file={model.rawFile}
                    colorHex={
                      PRINT_3D_COLORS.find((c) => c.name === colorName)?.hex ||
                      "#F8FAFC"
                    }
                    colorName={colorName}
                    materialId={materialId}
                    dimensionsMm={model.mesh?.dimensionsMm ?? null}
                  />
                )}

                {/* Build volume warning */}
                {model.mesh?.exceedsBuildVolume && (
                  <div className="flex items-start gap-2.5 rounded-2xl border border-amber-400/40 bg-amber-500/15 p-3.5 text-xs text-amber-100">
                    <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" />
                    <p>
                      Kích thước mô hình vượt quá khổ in tiêu chuẩn{" "}
                      <strong>
                        {PRINT_3D_MAX_EDGE_MM} × {PRINT_3D_MAX_EDGE_MM} ×{" "}
                        {PRINT_3D_MAX_EDGE_MM} mm
                      </strong>
                      . Nhóm sẽ liên hệ tư vấn chia mảnh ghép hoặc thu nhỏ tỷ lệ
                      phù hợp cho bạn nhé.
                    </p>
                  </div>
                )}

                {/* Weight Estimate Control */}
                <div className="rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div className="text-xs font-bold text-white">
                        Khối lượng nhựa ước tính
                      </div>
                      <p className="text-[11px] text-[var(--brand-mu)]">
                        {model.mesh
                          ? "Tự động tính từ thể tích file STL/OBJ & độ đặc Infill. Bạn cũng có thể chỉnh tay nếu đã cắt lớp sẵn."
                          : "File STEP/3MF/ZIP chưa đọc thể tích trực tiếp trên trình duyệt — nhập khối lượng ước tính (gram), nhóm sẽ kiểm tra lại trên slicer."}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min={1}
                        max={20000}
                        value={
                          useManualWeight || !model.mesh
                            ? manualWeightGrams
                            : effectiveWeightGrams
                        }
                        onChange={(e) => {
                          setUseManualWeight(true);
                          setManualWeightGrams(
                            Math.max(1, Number(e.target.value) || 1),
                          );
                        }}
                        className="h-10 w-24 rounded-xl border-[var(--brand-line)] bg-white/[0.07] text-center text-sm font-extrabold text-white"
                      />
                      <span className="text-xs font-bold text-[var(--brand-a4)]">
                        gram
                      </span>
                      {model.mesh && useManualWeight && (
                        <button
                          type="button"
                          onClick={() => setUseManualWeight(false)}
                          className="rounded-lg border border-white/15 px-2 py-1 text-[11px] text-[var(--brand-mu)] hover:text-white"
                        >
                          Tính tự động
                        </button>
                      )}
                    </div>
                  </div>
                </div>

                {/* 1. Material Selection */}
                <div className="space-y-2.5">
                  <Label className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-mu)]">
                    1. Chọn vật liệu in
                  </Label>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    {PRINT_3D_MATERIALS.map((mat) => {
                      const active = materialId === mat.id;
                      return (
                        <button
                          key={mat.id}
                          type="button"
                          onClick={() => setMaterialId(mat.id)}
                          className={cn(
                            "rounded-2xl border p-3.5 text-left transition-all",
                            active
                              ? "border-[var(--brand-a4)] bg-[rgba(124,108,255,0.18)]"
                              : "border-[var(--brand-line)] bg-white/[0.03] hover:bg-white/[0.06]",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-extrabold text-white">
                              {mat.name}
                            </span>
                            <span className="font-display text-sm font-extrabold text-[var(--brand-a4)]">
                              {new Intl.NumberFormat("vi-VN").format(
                                mat.pricePerGram,
                              )}
                              đ/g
                            </span>
                          </div>
                          <p className="mt-1 text-[11px] text-[var(--brand-mu)]">
                            {mat.tagline}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 2. Color Swatches */}
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <Label className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-mu)]">
                      2. Màu sắc
                    </Label>
                    <span className="text-xs font-bold text-white">
                      {colorName}
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {PRINT_3D_COLORS.map((c) => {
                      const active = colorName === c.name;
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setColorName(c.name)}
                          className={cn(
                            "inline-flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-semibold transition-all",
                            active
                              ? "border-[var(--brand-a4)] bg-[rgba(169,155,255,0.18)] text-white"
                              : "border-[var(--brand-line)] bg-white/[0.03] text-[var(--brand-mu)] hover:text-white",
                          )}
                        >
                          <span
                            className="h-3.5 w-3.5 rounded-full border border-white/30"
                            style={{ backgroundColor: c.hex }}
                          />
                          <span>{c.name}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 3. Infill & Layer Height */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-mu)]">
                      3. Độ đặc ruột (Infill)
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      {PRINT_3D_INFILL_OPTIONS.map((opt) => {
                        const active = infill === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setInfill(opt.value)}
                            className={cn(
                              "rounded-xl border px-3 py-2 text-left transition-colors",
                              active
                                ? "border-[var(--brand-a4)] bg-[rgba(169,155,255,0.18)] text-white"
                                : "border-[var(--brand-line)] bg-white/[0.03] text-[var(--brand-mu)] hover:text-white",
                            )}
                          >
                            <div className="text-xs font-extrabold">
                              {opt.label}
                            </div>
                            <div className="text-[10px] opacity-80">
                              {opt.desc.split(" (")[0]}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-mu)]">
                      4. Độ mịn lớp in (Layer)
                    </Label>
                    <div className="grid grid-cols-2 gap-2">
                      {PRINT_3D_LAYER_HEIGHTS.map((opt) => {
                        const active = layerHeight === opt.value;
                        return (
                          <button
                            key={opt.value}
                            type="button"
                            onClick={() => setLayerHeight(opt.value)}
                            className={cn(
                              "rounded-xl border px-3 py-2 text-left transition-colors",
                              active
                                ? "border-[var(--brand-a4)] bg-[rgba(169,155,255,0.18)] text-white"
                                : "border-[var(--brand-line)] bg-white/[0.03] text-[var(--brand-mu)] hover:text-white",
                            )}
                          >
                            <div className="text-xs font-extrabold">
                              {opt.label}
                            </div>
                            <div className="text-[10px] opacity-80">
                              {opt.desc}
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {/* 5. Quantity */}
                <div className="flex items-center justify-between border-t border-[var(--brand-line)] pt-4">
                  <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-mu)]">
                    5. Số lượng in
                  </span>
                  <div className="inline-flex items-center gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] p-1">
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                      className="grid h-8 w-8 place-items-center rounded-xl text-white hover:bg-white/10"
                      aria-label="Giảm số lượng"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-8 text-center text-sm font-extrabold text-white">
                      {quantity}
                    </span>
                    <button
                      type="button"
                      onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                      className="grid h-8 w-8 place-items-center rounded-xl text-white hover:bg-white/10"
                      aria-label="Tăng số lượng"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                {/* 6. Optional GHN Delivery Address */}
                <div className="space-y-2 rounded-2xl border border-orange-400/25 bg-orange-500/[0.07] p-4">
                  <label className="flex cursor-pointer items-center gap-2.5 text-xs font-bold text-white">
                    <input
                      type="checkbox"
                      checked={printWantGhn}
                      onChange={(e) => {
                        setPrintWantGhn(e.target.checked);
                        if (!e.target.checked) setCartShippingAddress("");
                      }}
                      className="h-4 w-4 rounded border-white/30 accent-orange-400"
                    />
                    <Truck className="h-4 w-4 text-orange-300" />
                    <span>
                      6. Giao hàng tận nơi qua GHN{" "}
                      <span className="font-normal text-[var(--brand-mu)]">
                        (không bắt buộc)
                      </span>
                    </span>
                  </label>
                  {printWantGhn && (
                    <div className="space-y-1.5 pt-1">
                      <Input
                        type="text"
                        value={printShippingAddress}
                        onChange={(e) => {
                          setPrintShippingAddress(e.target.value);
                          setCartShippingAddress(e.target.value);
                        }}
                        placeholder="Nhập địa chỉ nhận hàng: Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP + SĐT..."
                        className="h-11 rounded-xl border-orange-400/35 bg-white/[0.06] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
                      />
                      <p className="text-[11px] text-[var(--brand-mu)]">
                        Địa chỉ sẽ tự động điền sẵn khi bạn mở giỏ hàng thanh
                        toán. Khi gửi hàng, Admin cập nhật mã vận đơn GHN để bạn
                        theo dõi trực tiếp trên{" "}
                        <span className="font-mono text-orange-200">
                          donhang.ghn.vn
                        </span>
                        .
                      </p>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Official Material Pricing Table */}
            <div className="glass-surface rounded-3xl p-5 sm:p-6">
              <div className="flex items-center gap-2 text-sm font-extrabold text-white">
                <Layers className="h-4 w-4 text-[var(--brand-a4)]" />
                <h2>Bảng giá vật liệu in 3D (tính theo gram nhựa)</h2>
              </div>
              <div className="mt-4 divide-y divide-[var(--brand-line)]">
                {PRINT_3D_MATERIALS.map((mat) => (
                  <div
                    key={mat.id}
                    className="flex flex-wrap items-center justify-between gap-2 py-3.5 first:pt-1 last:pb-1"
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
                    <div className="font-display text-lg font-extrabold text-[var(--brand-a4)]">
                      {new Intl.NumberFormat("vi-VN").format(mat.pricePerGram)}
                      đ/g
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* RIGHT: Sticky CHI TIẾT GIÁ card */}
          <aside className="glass-surface sticky top-24 space-y-4 rounded-3xl p-5 sm:p-6">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-mu)]">
              CHI TIẾT GIÁ
            </div>

            <div className="flex items-baseline justify-between gap-2 border-b border-[var(--brand-line)] pb-4">
              <span className="text-sm font-semibold text-white">Tổng giá</span>
              <span className="font-display text-3xl font-extrabold tabular-nums text-[var(--brand-a4)]">
                {totalPriceVnd > 0 ? formatVnd(totalPriceVnd) : "0 đ"}
              </span>
            </div>

            {model ? (
              <div className="space-y-1.5 text-xs text-[var(--brand-mu)]">
                <div className="flex justify-between gap-2">
                  <span>Vật liệu:</span>
                  <strong className="text-white">
                    {selectedMaterial.name} (
                    {new Intl.NumberFormat("vi-VN").format(
                      selectedMaterial.pricePerGram,
                    )}
                    đ/g)
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Khối lượng ước tính:</span>
                  <strong className="text-white">
                    ~{effectiveWeightGrams} g
                  </strong>
                </div>
                <div className="flex justify-between gap-2">
                  <span>Đơn giá × Số lượng:</span>
                  <strong className="text-white">
                    {formatVnd(unitPriceVnd)} × {quantity}
                  </strong>
                </div>
              </div>
            ) : (
              <p className="text-xs leading-relaxed text-[var(--brand-mu)]">
                Tải lên mô hình 3D, chọn vật liệu &amp; cấu hình rồi lưu vào
                giỏ. Nút &ldquo;Đến giỏ hàng&rdquo; sẽ lưu và mở giỏ hàng để
                thanh toán QR SePay.
              </p>
            )}

            {/* Expandable: Giá được tính thế nào */}
            <div className="border-t border-[var(--brand-line)] pt-3">
              <button
                type="button"
                onClick={() => setShowPriceInfo((v) => !v)}
                className="flex w-full items-center justify-between text-xs font-bold text-white/90 hover:text-[var(--brand-a4)]"
              >
                <span>Giá được tính thế nào?</span>
                {showPriceInfo ? (
                  <ChevronUp className="h-4 w-4" />
                ) : (
                  <ChevronDown className="h-4 w-4" />
                )}
              </button>
              {showPriceInfo && (
                <div className="mt-2.5 space-y-1.5 rounded-xl border border-white/10 bg-white/[0.03] p-3 text-[11px] leading-relaxed text-[var(--brand-mu)]">
                  <p>
                    <strong className="text-white">Công thức:</strong> Khối
                    lượng nhựa (gram) × Đơn giá vật liệu × Số lượng.
                  </p>
                  <p>
                    • PLA Standard: <strong className="text-white">1.200đ/g</strong>
                    <br />• PETG: <strong className="text-white">1.000đ/g</strong>
                    <br />• ABS: <strong className="text-white">1.800đ/g</strong>
                    <br />• TPU (Dẻo): <strong className="text-white">2.300đ/g</strong>
                  </p>
                </div>
              )}
            </div>

            {savedToast && (
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 px-3.5 py-2.5 text-xs font-semibold text-emerald-200">
                {savedToast}
              </div>
            )}

            <div className="space-y-2.5 pt-1">
              <Button
                type="button"
                disabled={!model}
                onClick={() => handleSaveToCart(false)}
                className="min-h-[48px] w-full rounded-2xl bg-[var(--brand-a4)] text-sm font-extrabold uppercase tracking-wide text-[var(--brand-ink)] hover:bg-white disabled:opacity-50"
              >
                LƯU VÀO GIỎ
              </Button>
              <Button
                type="button"
                variant="outline"
                onClick={() => handleSaveToCart(true)}
                className="min-h-[46px] w-full rounded-2xl border-[var(--brand-a4)]/45 bg-white/[0.04] text-sm font-bold text-white hover:bg-white/10"
              >
                Đến giỏ hàng ({itemCount})
              </Button>
            </div>
          </aside>
        </div>
      )}

      {/* ========================================================= */}
      {/* TAB 2: THIẾT KẾ 3D                                        */}
      {/* ========================================================= */}
      {activeService === "design_3d" && (
        <div className="mt-6 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
          {/* LEFT: Design 3D Request Form */}
          <form
            action={reqFormAction}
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

            {reqState.status === "success" && (
              <div className="rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-sm text-emerald-100">
                <div className="flex items-center gap-2 font-bold text-white">
                  <CheckCircle2 className="h-5 w-5 text-emerald-300" />
                  <span>Đã gửi yêu cầu thiết kế 3D thành công!</span>
                </div>
                <p className="mt-1 text-xs leading-relaxed">
                  {reqState.message} Nhớ kiểm tra thêm mục{" "}
                  <strong>Thư rác (Spam)</strong> nếu chưa thấy email báo giá từ{" "}
                  <span className="font-mono">3dslidestudio@gmail.com</span> nhé!
                </p>
              </div>
            )}

            {reqState.status === "error" && (
              <div className="rounded-2xl border border-red-400/40 bg-red-500/15 p-4 text-xs font-semibold text-red-200">
                {reqState.message || "Vui lòng kiểm tra lại thông tin yêu cầu."}
              </div>
            )}

            {/* Mô tả yêu cầu */}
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
                  Nên mô tả rõ hơn (cần thêm {remainingChars} ký tự nữa để nhóm
                  báo giá chính xác).
                </p>
              )}
            </div>

            {/* Cần trước ngày + Đường dẫn tệp tham khảo */}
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

            {/* Direct file upload */}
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

            {/* Nhóm liên hệ lại bằng cách nào? */}
            <div className="space-y-4 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-4 sm:p-5">
              <div>
                <h3 className="text-sm font-extrabold text-white">
                  Nhóm liên hệ lại bằng cách nào?
                </h3>
                <p className="mt-0.5 text-xs text-[var(--brand-mu)]">
                  Thiết kế 3D mỗi việc mỗi khác nên không có bảng giá cố định.
                  Nhóm đọc yêu cầu rồi báo giá &amp; thời gian hoàn thành cho
                  bạn.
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
                  <p className="text-[11px] text-[var(--brand-mu)]">
                    Nhóm gọi hoặc nhắn Zalo vào số này.
                  </p>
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
                  <div className="space-y-1.5 pt-1">
                    <Input
                      type="text"
                      value={designShippingAddress}
                      onChange={(e) => setDesignShippingAddress(e.target.value)}
                      placeholder="Nhập địa chỉ nhận hàng: Số nhà, đường, phường/xã, quận/huyện, tỉnh/TP..."
                      className="h-11 rounded-xl border-orange-400/35 bg-white/[0.06] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
                    />
                    <p className="text-[11px] text-[var(--brand-mu)]">
                      Admin sẽ đặt đơn Giao Hàng Nhanh và gửi mã vận đơn để bạn
                      theo dõi trực tiếp tại{" "}
                      <span className="font-mono text-orange-200">
                        donhang.ghn.vn
                      </span>
                      .
                    </p>
                  </div>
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
                  reqPending ||
                  designDetails.trim().length < 5 ||
                  !designName.trim() ||
                  !designPhone.trim()
                }
                className="min-h-[46px] rounded-2xl bg-[var(--brand-a4)] px-6 text-sm font-extrabold text-[var(--brand-ink)] hover:bg-white disabled:opacity-50"
              >
                {reqPending ? (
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

          {/* RIGHT: Quick Templates & Info */}
          <aside className="glass-surface space-y-4 rounded-3xl p-5 sm:p-6">
            <div className="text-xs font-extrabold uppercase tracking-wider text-[var(--brand-a4)]">
              MẪU YÊU CẦU PHỔ BIẾN
            </div>
            <h3 className="font-display text-lg font-extrabold text-white">
              Chọn nhanh để điền mô tả
            </h3>
            <p className="text-xs leading-relaxed text-[var(--brand-mu)]">
              Nếu bạn chưa biết bắt đầu mô tả từ đâu, bấm chọn một mẫu quen
              thuộc bên dưới rồi chỉnh lại kích thước theo ý bạn:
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
              kèm bảo hành chỉnh sửa miễn phí trong 24h. Bạn có thể đặt in 3D
              luôn ngay tại tab <strong>Dịch vụ in 3D</strong>.
            </div>
          </aside>
        </div>
      )}

      {/* Kho mô hình 3D Thingiverse & MakerWorld kèm bộ lọc & tìm kiếm */}
      <Print3dModelLibrary onSelectModelForPrint={handleSelectCatalogModel} />

      {/* Mobile Sticky Price Bar when a 3D model is configured */}
      {activeService === "print_3d" && model && (
        <div className="fixed inset-x-3 bottom-3 z-30 pb-[env(safe-area-inset-bottom)] lg:hidden">
          <div className="flex items-center justify-between gap-3 rounded-2xl border border-[var(--brand-a4)]/50 bg-[#0A0922]/95 px-4 py-3 shadow-[0_14px_40px_-8px_rgba(7,6,26,0.95)] backdrop-blur-xl">
            <div className="min-w-0">
              <div className="truncate text-[11px] font-semibold text-[var(--brand-mu)]">
                {selectedMaterial.name} · ~{effectiveWeightGrams}g × {quantity}
              </div>
              <div className="font-display text-lg font-extrabold tabular-nums text-[var(--brand-a4)]">
                {formatVnd(totalPriceVnd)}
              </div>
            </div>
            <Button
              type="button"
              onClick={() => handleSaveToCart(true)}
              className="min-h-[42px] shrink-0 rounded-xl bg-[var(--brand-a4)] px-4 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
            >
              LƯU &amp; ĐẶT IN →
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
