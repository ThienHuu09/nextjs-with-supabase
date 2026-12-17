"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  Ban,
  BarChart3,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  ExternalLink,
  FileText,
  Link2,
  Loader2,
  Mail,
  MessageCircle,
  Package,
  Paperclip,
  Pencil,
  Play,
  RefreshCw,
  RotateCcw,
  Send,
  Settings,
  ShieldCheck,
  Tag,
  Trash2,
  Truck,
  Upload,
  UserCheck,
  Wrench,
  X,
  Zap,
} from "lucide-react";
import {
  adminReplySupportAction,
  cancelOrderAction,
  confirmOrderPaidAction,
  deleteChatbotThreadAction,
  deleteOrderAction,
  deleteRequestAction,
  deliverOrderAction,
  expireStaleOrdersAction,
  quoteRequestAction,
  resetAdminRevenueAction,
  sendOrderProgressUpdateAction,
  startOrderWorkAction,
  toggleMaintenanceModeAction,
  updateDeliveredCountOverrideAction,
  updateOrderAssignmentAction,
  updateOrderGhnCodeAction,
  updateRequestStatusAction,
  type Studio3dModelRow,
} from "@/app/actions";
import { formatVnd } from "@/lib/format";
import type {
  CustomerRequest,
  OrderAttachment,
  OrderWithItems,
  SupportMessage,
  Voucher,
} from "@/lib/types";
import type { WeatherThemeSetting } from "@/lib/seasonal-theme";
import { Admin3dModelsPanel } from "./Admin3dModelsPanel";
import { AdminAnalyticsPanel } from "./AdminAnalyticsPanel";
import { AdminPushCard } from "./AdminPushCard";
import { AdminRushPauseCard } from "./AdminRushPauseCard";
import { AdminVouchersPanel } from "./AdminVouchersPanel";
import { AdminWeatherPanel } from "./AdminWeatherPanel";
import { createClient } from "@/lib/supabase/client";
import { cn, hasEnvVars } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

function formatDateTimeVn(iso: string | null | undefined): string {
  if (!iso) return "—";
  try {
    return new Intl.DateTimeFormat("vi-VN", {
      timeZone: "Asia/Ho_Chi_Minh",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

function isOlderThan24h(iso: string): boolean {
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return false;
  return Date.now() - ts > TWENTY_FOUR_HOURS_MS;
}

const ASSIGNEE_OPTIONS = ["Hữu", "Cường", "Khánh"] as const;

type OrderStage =
  | "pending"
  | "paid_waiting"
  | "in_progress"
  | "delivered"
  | "closed";

function getOrderStage(order: OrderWithItems): OrderStage {
  if (order.payment_status === "cancelled" || order.payment_status === "expired") {
    return "closed";
  }
  if (order.payment_status === "pending") {
    return "pending";
  }
  if (order.fulfillment_status === "delivered") {
    return "delivered";
  }
  if (order.fulfillment_status === "in_progress") {
    return "in_progress";
  }
  return "paid_waiting";
}

type ConfirmModalState =
  | { type: "paid"; order: OrderWithItems }
  | { type: "start"; order: OrderWithItems }
  | { type: "deliver"; order: OrderWithItems }
  | { type: "delete_order"; order: OrderWithItems }
  | { type: "reset_revenue" }
  | null;

function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "";
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function AttachmentChips({ files }: { files?: OrderAttachment[] | null }) {
  if (!files || files.length === 0) return null;
  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2">
      <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-[var(--brand-mu)]">
        <Paperclip className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
        Tệp đính kèm ({files.length}):
      </span>
      {files.map((file, idx) => (
        <a
          key={`${file.url}-${idx}`}
          href={file.url}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[var(--brand-a4)]/35 bg-[var(--brand-a4)]/10 px-2.5 py-1 text-xs font-semibold text-white transition-colors hover:bg-[var(--brand-a4)]/20"
        >
          <span className="max-w-[200px] truncate">{file.name}</span>
          {file.size > 0 && (
            <span className="text-[10px] text-[var(--brand-mu)]">
              ({formatFileSize(file.size)})
            </span>
          )}
          <ExternalLink className="h-3 w-3 shrink-0 text-[var(--brand-a4)]" />
        </a>
      ))}
    </div>
  );
}

export function AdminDashboardClient({
  adminEmail,
  orders: initialOrders,
  requests: initialRequests,
  supportMessages: initialSupportMessages,
  vouchers: initialVouchers = [],
  initialStudio3dModels = [],
  initialWeatherTheme = "auto",
  initialRushStatus = { rushOrdersPaused: false, rushPausedMessage: null },
  initialStats,
}: {
  adminEmail: string;
  orders: OrderWithItems[];
  requests: CustomerRequest[];
  supportMessages: SupportMessage[];
  vouchers?: Voucher[];
  initialStudio3dModels?: Studio3dModelRow[];
  initialWeatherTheme?: WeatherThemeSetting;
  initialRushStatus?: {
    rushOrdersPaused: boolean;
    rushPausedMessage: string | null;
  };
  initialStats: {
    revenueResetAt: string | null;
    deliveredCountOverride: number | null;
    maintenanceMode: boolean;
    maintenanceMessage: string | null;
  };
}) {
  const router = useRouter();
  const [adminTab, setAdminTab] = useState<
    "orders" | "inbox" | "analytics" | "system"
  >("orders");
  const [orders, setOrders] = useState<OrderWithItems[]>(initialOrders);
  const [requests, setRequests] = useState<CustomerRequest[]>(initialRequests);
  const [messages, setMessages] = useState<SupportMessage[]>(
    initialSupportMessages,
  );
  const [progressDrafts, setProgressDrafts] = useState<Record<string, string>>(
    {},
  );
  const [progressPercentDrafts, setProgressPercentDrafts] = useState<
    Record<string, number | null>
  >({});
  const [busyProgressOrderId, setBusyProgressOrderId] = useState<string | null>(
    null,
  );
  const [ghnDrafts, setGhnDrafts] = useState<Record<string, string>>({});
  const [savingGhnOrderId, setSavingGhnOrderId] = useState<string | null>(null);

  // Keep local state in sync when Admin clicks "Làm mới" (router.refresh())
  useEffect(() => {
    setOrders(initialOrders);
  }, [initialOrders]);

  useEffect(() => {
    setRequests(initialRequests);
  }, [initialRequests]);

  useEffect(() => {
    setRevenueResetAt(initialStats.revenueResetAt);
    setDeliveredCountOverride(initialStats.deliveredCountOverride);
    setMaintenanceMode(initialStats.maintenanceMode);
    setMaintenanceMsgDraft(initialStats.maintenanceMessage ?? "");
  }, [initialStats]);

  // Keep local messages in sync with server refresh & auto-poll every 4s for live customer messages
  useEffect(() => {
    setMessages(initialSupportMessages);
  }, [initialSupportMessages]);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState !== "visible"
      ) {
        return;
      }
      try {
        const res = await fetch("/api/chat?scope=admin", { cache: "no-store" });
        if (!res.ok || !active) return;
        const json = (await res.json()) as { messages?: SupportMessage[] };
        if (active && Array.isArray(json.messages)) {
          setMessages(json.messages);
        }
      } catch {
        // Ignore transient network errors
      }
    };

    const timer = window.setInterval(poll, 4000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);
  const [revenueResetAt, setRevenueResetAt] = useState<string | null>(
    initialStats.revenueResetAt,
  );
  const [deliveredCountOverride, setDeliveredCountOverride] = useState<
    number | null
  >(initialStats.deliveredCountOverride);
  const [maintenanceMode, setMaintenanceMode] = useState<boolean>(
    initialStats.maintenanceMode,
  );
  const [maintenanceMsgDraft, setMaintenanceMsgDraft] = useState<string>(
    initialStats.maintenanceMessage ?? "",
  );
  const [togglingMaintenance, setTogglingMaintenance] = useState(false);
  const [editingDelivered, setEditingDelivered] = useState(false);
  const [deliveredDraft, setDeliveredDraft] = useState(
    initialStats.deliveredCountOverride !== null
      ? String(initialStats.deliveredCountOverride)
      : "",
  );
  const [savingStats, setSavingStats] = useState(false);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [busyReplyKey, setBusyReplyKey] = useState<string | null>(null);
  const [quotePrices, setQuotePrices] = useState<Record<string, string>>({});
  const [quoteNotes, setQuoteNotes] = useState<Record<string, string>>({});
  const [assigneeDrafts, setAssigneeDrafts] = useState<Record<string, string>>(
    {},
  );
  const [internalNoteDrafts, setInternalNoteDrafts] = useState<
    Record<string, string>
  >({});
  const [savingAssignId, setSavingAssignId] = useState<string | null>(null);
  const [assigneeFilter, setAssigneeFilter] = useState<
    "all" | "unassigned" | (typeof ASSIGNEE_OPTIONS)[number]
  >("all");
  const [filter, setFilter] = useState<"all" | OrderStage>("pending");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [busyReqId, setBusyReqId] = useState<string | null>(null);
  const [cleaningStale, setCleaningStale] = useState(false);
  const [copiedTokenId, setCopiedTokenId] = useState<string | null>(null);
  const [confirmModal, setConfirmModal] = useState<ConfirmModalState>(null);
  const [modalStartAssignee, setModalStartAssignee] = useState<string>("");
  const [modalDeliveryUrl, setModalDeliveryUrl] = useState("");
  const [modalDeliveryNote, setModalDeliveryNote] = useState("");
  const [modalDeliveryMode, setModalDeliveryMode] = useState<"link" | "file">(
    "link",
  );
  const [modalDeliveryFile, setModalDeliveryFile] = useState<{
    name: string;
    size: number;
    url: string;
  } | null>(null);
  const [uploadingDeliveryFile, setUploadingDeliveryFile] = useState(false);
  const [deliveryUploadError, setDeliveryUploadError] = useState<string | null>(
    null,
  );
  const deliveryFileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadDeliveryFile = async (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setDeliveryUploadError(null);
    if (file.size > 50 * 1024 * 1024) {
      setDeliveryUploadError(
        `Tệp "${file.name}" vượt quá 50MB. Với tệp lớn hơn 50MB, bạn hãy up lên Google Drive rồi chọn tab "Dán link" nhé!`,
      );
      return;
    }

    if (!hasEnvVars) {
      setDeliveryUploadError(
        "Chưa cấu hình Supabase Storage để tải tệp trực tiếp.",
      );
      return;
    }

    setUploadingDeliveryFile(true);
    try {
      const supabase = createClient();
      const orderCode =
        confirmModal?.type === "deliver"
          ? confirmModal.order.payment_code
          : "ORDER";
      const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
      const path = `deliveries/${orderCode}-${Date.now()}-${safeName}`;
      const { error: uploadErr } = await supabase.storage
        .from("order-attachments")
        .upload(path, file, { upsert: false });

      if (uploadErr) {
        throw new Error(
          `Không thể tải tệp "${file.name}" (${uploadErr.message}).`,
        );
      }

      const { data: pub } = supabase.storage
        .from("order-attachments")
        .getPublicUrl(path);

      setModalDeliveryFile({
        name: file.name,
        size: file.size,
        url: pub.publicUrl,
      });
      setModalDeliveryUrl(pub.publicUrl);
    } catch (err: unknown) {
      setDeliveryUploadError(
        err instanceof Error
          ? err.message
          : "Tải tệp thất bại. Vui lòng thử lại.",
      );
    } finally {
      setUploadingDeliveryFile(false);
    }
  };
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isRefreshing, startRefresh] = useTransition();

  const counts = {
    pending: orders.filter((o) => getOrderStage(o) === "pending").length,
    paid_waiting: orders.filter((o) => getOrderStage(o) === "paid_waiting")
      .length,
    in_progress: orders.filter((o) => getOrderStage(o) === "in_progress")
      .length,
    delivered: orders.filter((o) => getOrderStage(o) === "delivered").length,
    closed: orders.filter((o) => getOrderStage(o) === "closed").length,
  };

  const stalePendingCount = orders.filter(
    (o) => getOrderStage(o) === "pending" && isOlderThan24h(o.created_at),
  ).length;

  const resetTs = revenueResetAt ? new Date(revenueResetAt).getTime() : null;
  const totalRevenue = orders
    .filter((o) => {
      if (o.payment_status !== "paid") return false;
      if (resetTs === null || Number.isNaN(resetTs)) return true;
      const orderTs = new Date(o.paid_at || o.created_at).getTime();
      return !Number.isNaN(orderTs) && orderTs > resetTs;
    })
    .reduce((sum, o) => sum + o.total_vnd, 0);

  const displayedDeliveredCount = deliveredCountOverride ?? counts.delivered;

  const handleSaveDeliveredOverride = async (nextVal: number | null) => {
    setSavingStats(true);
    setFeedback(null);
    const res = await updateDeliveredCountOverrideAction(nextVal);
    setSavingStats(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }
    setDeliveredCountOverride(res.deliveredCountOverride ?? null);
    setEditingDelivered(false);
    setFeedback({ type: "success", text: res.message });
    startRefresh(() => router.refresh());
  };

  const handleClearRevenueReset = async () => {
    setSavingStats(true);
    setFeedback(null);
    const res = await resetAdminRevenueAction({ clear: true });
    setSavingStats(false);
    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }
    setRevenueResetAt(null);
    setConfirmModal(null);
    setFeedback({ type: "success", text: res.message });
    startRefresh(() => router.refresh());
  };

  const handleToggleMaintenance = async (nextEnabled: boolean) => {
    setTogglingMaintenance(true);
    setFeedback(null);
    const res = await toggleMaintenanceModeAction({
      enabled: nextEnabled,
      message: maintenanceMsgDraft,
    });
    setTogglingMaintenance(false);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setMaintenanceMode(Boolean(res.maintenanceMode));
    setFeedback({ type: "success", text: res.message });
    startRefresh(() => router.refresh());
  };

  const stageOrders = orders.filter((o) =>
    filter === "all" ? true : getOrderStage(o) === filter,
  );

  const visibleOrders = stageOrders.filter((o) => {
    if (assigneeFilter === "all") return true;
    if (assigneeFilter === "unassigned") return !o.assigned_to;
    return o.assigned_to === assigneeFilter;
  });

  const handleSendOrderProgress = async (orderId: string) => {
    const msg = (progressDrafts[orderId] ?? "").trim();
    if (!msg) return;
    setBusyProgressOrderId(orderId);
    setFeedback(null);
    const res = await sendOrderProgressUpdateAction({
      orderId,
      progressMessage: msg,
      percent: progressPercentDrafts[orderId] ?? null,
    });
    setBusyProgressOrderId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setProgressDrafts((prev) => ({ ...prev, [orderId]: "" }));
    setFeedback({ type: "success", text: res.message });
    startRefresh(() => router.refresh());
  };

  const handleSaveGhnCode = async (order: OrderWithItems) => {
    const code = (ghnDrafts[order.id] ?? order.ghn_order_code ?? "").trim();
    setSavingGhnOrderId(order.id);
    setFeedback(null);
    const res = await updateOrderGhnCodeAction({
      orderId: order.id,
      ghnOrderCode: code,
    });
    setSavingGhnOrderId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? { ...o, ghn_order_code: res.ghnOrderCode ?? null }
          : o,
      ),
    );
    setFeedback({ type: "success", text: res.message });
    startRefresh(() => router.refresh());
  };

  const handleSaveAssignment = async (
    order: OrderWithItems,
    overrideAssignee?: string | null,
  ) => {
    const nextAssignee =
      overrideAssignee !== undefined
        ? overrideAssignee
        : (assigneeDrafts[order.id] ?? order.assigned_to ?? "") || null;
    const nextNote =
      (internalNoteDrafts[order.id] ?? order.internal_note ?? "").trim() ||
      null;

    setSavingAssignId(order.id);
    setFeedback(null);
    const res = await updateOrderAssignmentAction({
      orderId: order.id,
      assignedTo: nextAssignee,
      internalNote: nextNote,
    });
    setSavingAssignId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setOrders((prev) =>
      prev.map((o) =>
        o.id === order.id
          ? {
              ...o,
              assigned_to: res.assignedTo ?? null,
              internal_note: res.internalNote ?? null,
            }
          : o,
      ),
    );
    setAssigneeDrafts((prev) => ({
      ...prev,
      [order.id]: res.assignedTo ?? "",
    }));
    setFeedback({ type: "success", text: res.message });
  };

  const copyTrackingLink = async (order: OrderWithItems) => {
    if (!order.public_token) return;
    const url = `${window.location.origin}/don-hang/${order.public_token}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedTokenId(order.id);
      window.setTimeout(() => setCopiedTokenId(null), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  const executeConfirmModal = async () => {
    if (!confirmModal) return;

    if (confirmModal.type === "reset_revenue") {
      setSavingStats(true);
      setFeedback(null);
      const res = await resetAdminRevenueAction();
      setSavingStats(false);
      setConfirmModal(null);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.message });
        return;
      }
      setRevenueResetAt(res.revenueResetAt ?? new Date().toISOString());
      setFeedback({ type: "success", text: res.message });
      startRefresh(() => router.refresh());
      return;
    }

    const { type, order } = confirmModal;
    setBusyId(order.id);
    setFeedback(null);

    if (type === "delete_order") {
      const res = await deleteOrderAction(order.id);
      setBusyId(null);
      setConfirmModal(null);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.message });
        return;
      }
      setFeedback({ type: "success", text: res.message });
      setOrders((prev) => prev.filter((o) => o.id !== order.id));
      startRefresh(() => router.refresh());
      return;
    }

    if (type === "paid") {
      const res = await confirmOrderPaidAction(order.id);
      setBusyId(null);
      setConfirmModal(null);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.message });
        return;
      }
      setFeedback({ type: "success", text: res.message });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                payment_status: "paid",
                fulfillment_status: "paid_waiting",
                paid_at: new Date().toISOString(),
              }
            : o,
        ),
      );
      startRefresh(() => router.refresh());
      return;
    }

    if (type === "start") {
      const chosenAssignee = modalStartAssignee || order.assigned_to || "";
      if (!chosenAssignee) {
        setBusyId(null);
        setFeedback({
          type: "error",
          text: "Vui lòng chọn 1 người phụ trách trọn gói (Hữu / Cường / Khánh) trước khi bắt đầu làm.",
        });
        return;
      }
      const res = await startOrderWorkAction(order.id, chosenAssignee);
      setBusyId(null);
      setConfirmModal(null);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.message });
        return;
      }
      setFeedback({ type: "success", text: res.message });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                fulfillment_status: "in_progress",
                started_at: new Date().toISOString(),
                assigned_to: res.assignedTo ?? chosenAssignee,
              }
            : o,
        ),
      );
      setAssigneeDrafts((prev) => ({
        ...prev,
        [order.id]: res.assignedTo ?? chosenAssignee,
      }));
      startRefresh(() => router.refresh());
      return;
    }

    if (type === "deliver") {
      const res = await deliverOrderAction({
        orderId: order.id,
        deliveryUrl: modalDeliveryUrl,
        deliveryNote: modalDeliveryNote,
      });
      setBusyId(null);
      if (!res.ok) {
        setFeedback({ type: "error", text: res.message });
        return;
      }
      const now = new Date();
      const warrantyUntil = new Date(
        now.getTime() + 24 * 60 * 60 * 1000,
      ).toISOString();
      setConfirmModal(null);
      setFeedback({ type: "success", text: res.message });
      setOrders((prev) =>
        prev.map((o) =>
          o.id === order.id
            ? {
                ...o,
                fulfillment_status: "delivered",
                delivery_url: modalDeliveryUrl.trim() || null,
                delivery_note: modalDeliveryNote.trim() || null,
                delivered_at: now.toISOString(),
                warranty_until: warrantyUntil,
              }
            : o,
        ),
      );
      setModalDeliveryUrl("");
      setModalDeliveryNote("");
      startRefresh(() => router.refresh());
    }
  };

  const handleCancelOrder = async (orderId: string) => {
    setBusyId(orderId);
    setFeedback(null);
    const res = await cancelOrderAction(orderId);
    setBusyId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setOrders((prev) =>
      prev.map((o) =>
        o.id === orderId
          ? {
              ...o,
              payment_status: "cancelled",
              fulfillment_status: "cancelled",
            }
          : o,
      ),
    );
    startRefresh(() => router.refresh());
  };

  const handleExpireStale = async () => {
    setCleaningStale(true);
    setFeedback(null);
    const res = await expireStaleOrdersAction();
    setCleaningStale(false);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setOrders((prev) =>
      prev.map((o) =>
        getOrderStage(o) === "pending" && isOlderThan24h(o.created_at)
          ? { ...o, payment_status: "expired", fulfillment_status: "cancelled" }
          : o,
      ),
    );
    startRefresh(() => router.refresh());
  };

  const handleUpdateRequestStatus = async (
    reqId: string,
    status: "contacted" | "completed" | "cancelled",
  ) => {
    setBusyReqId(reqId);
    setFeedback(null);
    const res = await updateRequestStatusAction(reqId, status);
    setBusyReqId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status } : r)),
    );
    startRefresh(() => router.refresh());
  };

  const handleDeleteRequest = async (reqId: string) => {
    setBusyReqId(reqId);
    setFeedback(null);
    const res = await deleteRequestAction(reqId);
    setBusyReqId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setRequests((prev) => prev.filter((r) => r.id !== reqId));
    startRefresh(() => router.refresh());
  };

  const handleQuoteRequest = async (req: CustomerRequest) => {
    const rawPrice = (
      quotePrices[req.id] ??
      (req.quoted_price_vnd ? String(req.quoted_price_vnd) : "")
    ).replace(/[^\d]/g, "");
    const priceVnd = Number(rawPrice);
    if (!Number.isFinite(priceVnd) || priceVnd < 1000) {
      setFeedback({
        type: "error",
        text: "Vui lòng nhập số tiền báo giá hợp lệ (tối thiểu 1.000đ).",
      });
      return;
    }

    const note = (quoteNotes[req.id] ?? req.quote_note ?? "").trim();
    setBusyReqId(req.id);
    setFeedback(null);
    const res = await quoteRequestAction({
      requestId: req.id,
      priceVnd,
      quoteNote: note,
    });
    setBusyReqId(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setFeedback({ type: "success", text: res.message });
    setRequests((prev) =>
      prev.map((r) =>
        r.id === req.id
          ? {
              ...r,
              status: "quoted",
              quoted_price_vnd: priceVnd,
              quote_note: note || null,
              quoted_at: new Date().toISOString(),
              quote_payment_code: res.paymentCode ?? r.quote_payment_code,
            }
          : r,
      ),
    );
    startRefresh(() => router.refresh());
  };

  const handleSendAdminReply = async (opts: {
    key: string;
    orderId?: string;
    sessionId?: string;
  }) => {
    const text = (replyDrafts[opts.key] ?? "").trim();
    if (!text) return;

    setBusyReplyKey(opts.key);
    setFeedback(null);
    const res = await adminReplySupportAction({
      orderId: opts.orderId,
      sessionId: opts.sessionId,
      message: text,
    });
    setBusyReplyKey(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setReplyDrafts((prev) => ({ ...prev, [opts.key]: "" }));
    setMessages((prev) => [
      ...prev,
      {
        id: `local-${Date.now()}`,
        order_id: opts.orderId ?? null,
        session_id: opts.orderId ? null : (opts.sessionId ?? null),
        sender: "admin",
        sender_name: adminEmail.split("@")[0] || "Admin",
        message: text,
        created_at: new Date().toISOString(),
      },
    ]);
    setFeedback({ type: "success", text: res.message });
  };

  const handleDeleteChatbotThread = async (sessionId: string) => {
    const replyKey = `session:${sessionId}`;
    setBusyReplyKey(replyKey);
    setFeedback(null);
    const res = await deleteChatbotThreadAction(sessionId);
    setBusyReplyKey(null);

    if (!res.ok) {
      setFeedback({ type: "error", text: res.message });
      return;
    }

    setMessages((prev) =>
      prev.filter((m) => !(m.session_id === sessionId && !m.order_id)),
    );
    setFeedback({ type: "success", text: res.message });
    startRefresh(() => router.refresh());
  };

  // Group standalone chatbot threads (no order_id) by session_id, newest first
  const chatbotThreads = (() => {
    const map = new Map<string, SupportMessage[]>();
    for (const msg of messages) {
      if (msg.order_id || !msg.session_id) continue;
      const list = map.get(msg.session_id) ?? [];
      list.push(msg);
      map.set(msg.session_id, list);
    }
    return Array.from(map.entries())
      .map(([sessionId, thread]) => {
        const sorted = [...thread].sort(
          (a, b) =>
            new Date(a.created_at).getTime() - new Date(b.created_at).getTime(),
        );
        const last = sorted[sorted.length - 1];
        const customerName =
          sorted.find((m) => m.sender === "customer")?.sender_name ||
          "Khách web";
        return {
          sessionId,
          customerName,
          messages: sorted,
          lastAt: last?.created_at ?? "",
          needsReply: last?.sender === "customer",
        };
      })
      .sort(
        (a, b) => new Date(b.lastAt).getTime() - new Date(a.lastAt).getTime(),
      );
  })();

  return (
    <div className="mx-auto max-w-5xl px-4 pb-20 pt-28 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[var(--brand-a4)] hover:text-white"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Quay về trang chủ</span>
          </Link>
          <div className="mt-3 flex items-center gap-2.5">
            <span className="grid h-10 w-10 place-items-center rounded-2xl bg-[var(--brand-a4)] text-[var(--brand-ink)]">
              <ShieldCheck className="h-5 w-5" />
            </span>
            <div>
              <h1 className="font-display text-2xl font-extrabold text-white sm:text-3xl">
                Quản trị đơn hàng (Admin)
              </h1>
              <p className="text-xs text-[var(--brand-mu)]">
                Admin: <strong className="text-white">{adminEmail}</strong>
              </p>
            </div>
          </div>
        </div>

        <Button
          type="button"
          variant="outline"
          disabled={isRefreshing}
          onClick={() => startRefresh(() => router.refresh())}
          className="min-h-[42px] gap-2 rounded-2xl border-[var(--brand-line)] bg-white/[0.05] text-white hover:bg-white/10"
        >
          <RefreshCw
            className={cn("h-4 w-4", isRefreshing && "animate-spin")}
          />
          <span>Làm mới</span>
        </Button>
      </div>

      {/* Compact Summary Cards (Always visible — click a card to jump directly to that stage) */}
      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-5 sm:gap-4">
        <button
          type="button"
          onClick={() => {
            setAdminTab("orders");
            setFilter("pending");
          }}
          className="glass-surface rounded-2xl p-4 text-left transition-colors hover:border-amber-400/50"
        >
          <div className="text-xs text-[var(--brand-mu)]">Chờ thanh toán</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-amber-300">
            {counts.pending}
          </div>
        </button>
        <button
          type="button"
          onClick={() => {
            setAdminTab("orders");
            setFilter("paid_waiting");
          }}
          className="glass-surface rounded-2xl p-4 text-left transition-colors hover:border-sky-400/50"
        >
          <div className="text-xs text-[var(--brand-mu)]">Đã trả (chờ làm)</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-sky-300">
            {counts.paid_waiting}
          </div>
        </button>
        <button
          type="button"
          onClick={() => {
            setAdminTab("orders");
            setFilter("in_progress");
          }}
          className="glass-surface rounded-2xl p-4 text-left transition-colors hover:border-indigo-400/50"
        >
          <div className="text-xs text-[var(--brand-mu)]">Đang làm</div>
          <div className="mt-1 font-display text-2xl font-extrabold text-indigo-300">
            {counts.in_progress}
          </div>
        </button>
        <div className="glass-surface rounded-2xl p-4">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-[var(--brand-mu)]">Đã giao</span>
            <button
              type="button"
              onClick={() => {
                setDeliveredDraft(String(displayedDeliveredCount));
                setEditingDelivered((v) => !v);
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-white/10 bg-white/[0.05] px-2 py-0.5 text-[10px] font-bold text-emerald-200 hover:bg-white/10"
              title="Chỉnh sửa số đơn đã giao tùy ý"
            >
              <Pencil className="h-2.5 w-2.5" />
              <span>Sửa</span>
            </button>
          </div>
          {editingDelivered ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const parsed = Number(deliveredDraft.replace(/[^\d]/g, ""));
                if (!Number.isFinite(parsed) || parsed < 0) return;
                void handleSaveDeliveredOverride(parsed);
              }}
              className="mt-2 space-y-1.5"
            >
              <Input
                type="number"
                min={0}
                value={deliveredDraft}
                onChange={(e) => setDeliveredDraft(e.target.value)}
                className="h-8 rounded-lg border-emerald-400/40 bg-white/[0.08] px-2 text-xs text-white"
              />
              <div className="flex items-center gap-1">
                <Button
                  type="submit"
                  disabled={savingStats}
                  className="h-7 flex-1 rounded-lg bg-emerald-400 px-2 text-[11px] font-extrabold text-[#070A1A] hover:bg-emerald-300"
                >
                  Lưu
                </Button>
                {deliveredCountOverride !== null && (
                  <Button
                    type="button"
                    variant="outline"
                    disabled={savingStats}
                    onClick={() => void handleSaveDeliveredOverride(null)}
                    className="h-7 rounded-lg border-white/15 bg-white/5 px-2 text-[10px] text-white hover:bg-white/10"
                  >
                    Tự động
                  </Button>
                )}
              </div>
            </form>
          ) : (
            <>
              <div className="mt-1 font-display text-2xl font-extrabold text-emerald-300">
                {displayedDeliveredCount}
              </div>
              {deliveredCountOverride !== null && (
                <div className="mt-0.5 text-[10px] text-emerald-200/75">
                  Tùy chỉnh (thực tế: {counts.delivered})
                </div>
              )}
            </>
          )}
        </div>
        <div className="glass-surface col-span-2 rounded-2xl p-4 sm:col-span-1">
          <div className="flex items-center justify-between gap-1">
            <span className="text-xs text-[var(--brand-mu)]">
              Doanh thu đã thu
            </span>
            <button
              type="button"
              disabled={savingStats}
              onClick={() => setConfirmModal({ type: "reset_revenue" })}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-400/30 bg-amber-500/10 px-2 py-0.5 text-[10px] font-bold text-amber-200 hover:bg-amber-500/20"
              title="Reset doanh thu đã thu về 0đ"
            >
              <RotateCcw className="h-2.5 w-2.5" />
              <span>Reset</span>
            </button>
          </div>
          <div className="mt-1 font-display text-xl font-extrabold text-[var(--brand-a4)]">
            {formatVnd(totalRevenue)}
          </div>
          {revenueResetAt && (
            <div className="mt-0.5 text-[10px] text-[var(--brand-mu)]">
              Từ {formatDateTimeVn(revenueResetAt)}
            </div>
          )}
        </div>
      </div>

      {/* 4 Clean Workspace Navigation Tabs */}
      {(() => {
        const activeOrdersCount =
          counts.pending + counts.paid_waiting + counts.in_progress;
        const unansweredChats = chatbotThreads.filter((t) => t.needsReply).length;
        const newQuotesCount = requests.filter((r) => r.status === "new").length;
        const inboxAlertCount = unansweredChats + newQuotesCount;

        const tabs = [
          {
            id: "orders" as const,
            label: "Đơn hàng",
            icon: Package,
            badge: activeOrdersCount > 0 ? String(activeOrdersCount) : null,
            badgeClass: "bg-sky-400/20 text-sky-200 border-sky-400/40",
          },
          {
            id: "inbox" as const,
            label: "Báo giá & Hộp thư",
            icon: MessageCircle,
            badge: inboxAlertCount > 0 ? String(inboxAlertCount) : null,
            badgeClass: "bg-amber-400/25 text-amber-200 border-amber-400/50",
          },
          {
            id: "analytics" as const,
            label: "Doanh thu & Phân tích",
            icon: BarChart3,
            badge: null,
            badgeClass: "",
          },
          {
            id: "system" as const,
            label: "Marketing & Hệ thống",
            icon: Settings,
            badge: maintenanceMode ? "Bảo trì" : null,
            badgeClass: "bg-amber-500/25 text-amber-200 border-amber-400/50",
          },
        ];

        return (
          <div className="mt-6 grid grid-cols-2 gap-2 rounded-3xl border border-[var(--brand-line)] bg-white/[0.03] p-2 sm:grid-cols-4">
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isSelected = adminTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setAdminTab(tab.id)}
                  className={cn(
                    "flex min-h-[46px] items-center justify-center gap-2 rounded-2xl px-3 py-2 text-xs font-extrabold transition-all sm:text-sm",
                    isSelected
                      ? "bg-[var(--brand-a4)] text-[var(--brand-ink)] shadow-[0_8px_24px_-8px_var(--brand-glow)]"
                      : "text-[var(--brand-mu)] hover:bg-white/[0.06] hover:text-white",
                  )}
                >
                  <Icon className="h-4 w-4 shrink-0" />
                  <span className="truncate">{tab.label}</span>
                  {tab.badge && (
                    <span
                      className={cn(
                        "rounded-full border px-1.5 py-0.5 text-[10px] font-extrabold leading-none",
                        isSelected
                          ? "border-[#070A1A]/25 bg-[#070A1A]/15 text-[#070A1A]"
                          : tab.badgeClass,
                      )}
                    >
                      {tab.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        );
      })()}

      {feedback && (
        <div
          className={cn(
            "mt-5 flex items-start gap-2.5 rounded-2xl border p-4 text-sm",
            feedback.type === "success"
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
              : "border-red-400/40 bg-red-500/15 text-red-100",
          )}
        >
          {feedback.type === "success" ? (
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
          ) : (
            <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* TAB 4: MARKETING & HỆ THỐNG (Bảo trì, Tạm ngưng đơn gấp, Voucher, Kho mẫu 3D, Thời tiết) */}
      {adminTab === "system" && (
        <div className="mt-6 space-y-6">
          {/* Website Status / Maintenance Mode Control */}
          <div
            className={cn(
              "rounded-3xl border p-4 sm:p-5",
              maintenanceMode
                ? "border-amber-400/50 bg-amber-500/15"
                : "border-[var(--brand-line)] bg-white/[0.03]",
            )}
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <span
                  className={cn(
                    "grid h-10 w-10 shrink-0 place-items-center rounded-2xl border",
                    maintenanceMode
                      ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                      : "border-emerald-400/40 bg-emerald-500/15 text-emerald-300",
                  )}
                >
                  <Wrench className="h-5 w-5" />
                </span>
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-white">
                    <span>Trạng thái web:</span>
                    {maintenanceMode ? (
                      <span className="rounded-full border border-amber-400/50 bg-amber-500/25 px-2.5 py-0.5 text-xs font-extrabold text-amber-200">
                        Đang bảo trì web
                      </span>
                    ) : (
                      <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-extrabold text-emerald-200">
                        Đang hoạt động bình thường
                      </span>
                    )}
                  </div>
                  <p className="mt-0.5 text-xs text-[var(--brand-mu)]">
                    {maintenanceMode
                      ? "Khách truy cập đang thấy màn hình tạm ngưng để bảo trì. Chỉ 3 Admin vẫn xem được web bình thường."
                      : "Bấm Bảo trì web khi nhóm đang cập nhật để tạm ngưng nhận đơn và báo khách quay lại sau."}
                  </p>
                </div>
              </div>

              <Button
                type="button"
                disabled={togglingMaintenance}
                onClick={() => void handleToggleMaintenance(!maintenanceMode)}
                className={cn(
                  "min-h-[42px] gap-2 rounded-2xl px-4 text-xs font-extrabold sm:text-sm",
                  maintenanceMode
                    ? "bg-emerald-400 text-[#070A1A] hover:bg-emerald-300"
                    : "bg-amber-400 text-[#070A1A] hover:bg-amber-300",
                )}
              >
                {togglingMaintenance ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Wrench className="h-4 w-4" />
                )}
                <span>
                  {maintenanceMode ? "Mở lại web ngay" : "Bảo trì web"}
                </span>
              </Button>
            </div>

            <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
              <Input
                type="text"
                value={maintenanceMsgDraft}
                onChange={(e) => setMaintenanceMsgDraft(e.target.value)}
                placeholder="Lời nhắn hiện cho khách khi bảo trì (VD: Đang cập nhật gói mới, mở lại lúc 21h...)"
                className="h-9 flex-1 rounded-xl border-[var(--brand-line)] bg-black/25 text-xs text-white placeholder:text-[var(--brand-mu)]/60"
              />
              {maintenanceMode && (
                <Button
                  type="button"
                  variant="outline"
                  disabled={togglingMaintenance}
                  onClick={() => void handleToggleMaintenance(true)}
                  className="h-9 shrink-0 rounded-xl border-amber-400/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-100 hover:bg-amber-500/25"
                >
                  Cập nhật lời nhắn
                </Button>
              )}
            </div>
          </div>

          {/* App Admin PWA & Web Push Notifications */}
      <AdminPushCard />

      {/* Rush Orders Pause Toggle (Admin-only) */}
          <AdminRushPauseCard
            initialPaused={initialRushStatus.rushOrdersPaused}
            initialMessage={initialRushStatus.rushPausedMessage}
          />

          {/* Vouchers Management (Admin-only) */}
          <AdminVouchersPanel initialVouchers={initialVouchers} />

          {/* 3D Showcase Models Manager (Admin-only) */}
          <Admin3dModelsPanel initialModels={initialStudio3dModels} />

          {/* Weather & Festival Theme Controller (Admin-only) */}
          <AdminWeatherPanel initialTheme={initialWeatherTheme} />
        </div>
      )}

      {/* TAB 3: DOANH THU & PHÂN TÍCH */}
      {adminTab === "analytics" && (
        <div className="mt-6">
          <AdminAnalyticsPanel orders={orders} />
        </div>
      )}

      {/* TAB 1: ĐƠN HÀNG */}
      {adminTab === "orders" && (
      <section className="mt-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 text-lg font-bold text-white">
            <Package className="h-5 w-5 text-[var(--brand-a4)]" />
            <h2>Đơn hàng ({orders.length})</h2>
          </div>

          {stalePendingCount > 0 && (
            <Button
              type="button"
              variant="outline"
              disabled={cleaningStale}
              onClick={handleExpireStale}
              className="min-h-[38px] gap-1.5 rounded-full border-red-400/40 bg-red-500/10 px-3.5 text-xs font-bold text-red-200 hover:bg-red-500/20"
            >
              {cleaningStale ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Trash2 className="h-3.5 w-3.5" />
              )}
              <span>Dọn đơn quá 24h ({stalePendingCount})</span>
            </Button>
          )}
        </div>

        {/* Status Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5">
          {(
            [
              { id: "pending", label: `Chờ thanh toán (${counts.pending})` },
              {
                id: "paid_waiting",
                label: `Đã thanh toán - chờ làm (${counts.paid_waiting})`,
              },
              { id: "in_progress", label: `Đang làm (${counts.in_progress})` },
              { id: "delivered", label: `Đã giao (${counts.delivered})` },
              { id: "closed", label: `Đã hủy/Hết hạn (${counts.closed})` },
              { id: "all", label: `Tất cả (${orders.length})` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={cn(
                "min-h-[38px] rounded-full border px-3.5 py-1.5 text-xs font-bold transition-colors",
                filter === tab.id
                  ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                  : "border-[var(--brand-line)] bg-white/[0.04] text-[var(--brand-mu)] hover:text-white",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Assignee Filter Bar */}
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="mr-1 inline-flex items-center gap-1 font-semibold text-[var(--brand-mu)]">
            <UserCheck className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
            Phụ trách:
          </span>
          {(
            [
              { id: "all", label: `Tất cả (${stageOrders.length})` },
              {
                id: "unassigned",
                label: `Chưa phân công (${stageOrders.filter((o) => !o.assigned_to).length})`,
              },
              ...ASSIGNEE_OPTIONS.map((name) => ({
                id: name,
                label: `${name} (${stageOrders.filter((o) => o.assigned_to === name).length})`,
              })),
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setAssigneeFilter(item.id)}
              className={cn(
                "rounded-full border px-3 py-1 text-[11px] font-bold transition-colors",
                assigneeFilter === item.id
                  ? "border-sky-400 bg-sky-400/20 text-sky-200"
                  : "border-[var(--brand-line)] bg-white/[0.03] text-[var(--brand-mu)] hover:text-white",
              )}
            >
              {item.label}
            </button>
          ))}
        </div>

        {visibleOrders.length === 0 ? (
          <div className="glass-surface rounded-3xl p-8 text-center text-sm text-[var(--brand-mu)]">
            Không có đơn hàng nào trong mục này.
          </div>
        ) : (
          <div className="space-y-4">
            {visibleOrders.map((order) => {
              const stage = getOrderStage(order);
              const isStale =
                stage === "pending" && isOlderThan24h(order.created_at);
              const isBusy = busyId === order.id;

              return (
                <div
                  key={order.id}
                  className="glass-surface rounded-3xl p-5 sm:p-6"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--brand-line)] pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-base font-extrabold text-[var(--brand-a4)]">
                          {order.payment_code}
                        </span>
                        {stage === "pending" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-xs font-bold text-amber-200">
                            <Clock className="h-3.5 w-3.5" />
                            Chờ thanh toán
                          </span>
                        )}
                        {stage === "paid_waiting" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-xs font-bold text-sky-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã thanh toán (chờ làm)
                          </span>
                        )}
                        {stage === "in_progress" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-indigo-400/40 bg-indigo-500/15 px-2.5 py-0.5 text-xs font-bold text-indigo-200">
                            <Play className="h-3.5 w-3.5" />
                            Đang làm
                          </span>
                        )}
                        {stage === "delivered" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-xs font-bold text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5" />
                            Đã hoàn thành &amp; giao
                          </span>
                        )}
                        {stage === "closed" && (
                          <span className="inline-flex items-center gap-1 rounded-full border border-zinc-500/40 bg-zinc-500/15 px-2.5 py-0.5 text-xs font-bold text-zinc-300">
                            <Ban className="h-3.5 w-3.5" />
                            {order.payment_status === "expired"
                              ? "Hết hạn"
                              : "Đã hủy"}
                          </span>
                        )}
                        {isStale && (
                          <span className="rounded-full border border-red-400/40 bg-red-500/15 px-2.5 py-0.5 text-xs font-bold text-red-200">
                            Quá 24h chưa CK
                          </span>
                        )}
                        {order.assigned_to ? (
                          <span className="inline-flex items-center gap-1 rounded-full border border-sky-400/40 bg-sky-500/15 px-2.5 py-0.5 text-xs font-bold text-sky-200">
                            <UserCheck className="h-3 w-3" />
                            Phụ trách: {order.assigned_to}
                          </span>
                        ) : (
                          <span className="rounded-full border border-white/15 bg-white/[0.04] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-mu)]">
                            Chưa phân công
                          </span>
                        )}
                      </div>

                      <div className="mt-1.5 text-sm text-white">
                        <strong>{order.customer_name}</strong> ·{" "}
                        <span className="text-[var(--brand-a4)]">
                          {order.contact}
                        </span>
                      </div>

                      <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-[var(--brand-mu)]">
                        <span>Tạo: {formatDateTimeVn(order.created_at)}</span>
                        {order.paid_at && (
                          <span>TT: {formatDateTimeVn(order.paid_at)}</span>
                        )}
                        {order.started_at && (
                          <span>
                            Bắt đầu: {formatDateTimeVn(order.started_at)}
                          </span>
                        )}
                        {order.delivered_at && (
                          <span>
                            Giao: {formatDateTimeVn(order.delivered_at)}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5">
                      <div className="font-display text-2xl font-extrabold text-white">
                        {formatVnd(order.total_vnd)}
                      </div>
                      {order.public_token && (
                        <button
                          type="button"
                          onClick={() => copyTrackingLink(order)}
                          className="inline-flex items-center gap-1 rounded-lg border border-[var(--brand-line)] bg-white/[0.04] px-2.5 py-1 text-[11px] font-semibold text-[var(--brand-a4)] hover:bg-white/10"
                        >
                          {copiedTokenId === order.id ? (
                            <>
                              <Check className="h-3 w-3 text-emerald-300" />
                              <span>Đã copy link khách</span>
                            </>
                          ) : (
                            <>
                              <Copy className="h-3 w-3" />
                              <span>Copy link timeline</span>
                            </>
                          )}
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Items */}
                  <div className="mt-3.5 space-y-2">
                    {order.order_items.map((item) => (
                      <div
                        key={item.id}
                        className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] px-4 py-2.5 text-sm"
                      >
                        <div>
                          <span className="font-semibold text-white">
                            {item.service_name} × {item.quantity}
                          </span>
                          {item.addon_names.length > 0 && (
                            <span className="ml-2 text-xs text-[var(--brand-mu)]">
                              (+ {item.addon_names.join(", ")})
                            </span>
                          )}
                          {item.is_rush && (
                            <span className="ml-2 inline-flex items-center gap-0.5 text-xs font-semibold text-[var(--brand-a4)]">
                              <Zap className="h-3 w-3" />
                              Gấp
                            </span>
                          )}
                        </div>
                        <span className="font-bold text-[var(--brand-a4)]">
                          {formatVnd(item.line_total_vnd)}
                        </span>
                      </div>
                    ))}
                  </div>

                  {order.deadline && (
                    <p className="mt-2.5 text-xs text-amber-200">
                      Hạn chót khách mong muốn:{" "}
                      <strong>{formatDateTimeVn(order.deadline)}</strong>
                    </p>
                  )}

                  {order.details && (
                    <p className="mt-2.5 rounded-xl bg-white/[0.03] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--brand-mu)]">
                      <strong className="text-white">Mô tả yêu cầu:</strong>{" "}
                      {order.details}
                    </p>
                  )}

                  {/* Optional GHN Shipping Address & Tracking Code Manager */}
                  {(order.shipping_address ||
                    order.ghn_order_code ||
                    stage === "in_progress" ||
                    stage === "delivered") && (
                    <div className="mt-3 rounded-2xl border border-orange-400/30 bg-orange-500/[0.08] p-3.5 text-xs">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold text-orange-200">
                          <Truck className="h-3.5 w-3.5 text-orange-300" />
                          <span>Giao Hàng Nhanh (GHN)</span>
                        </span>
                        {order.ghn_order_code && (
                          <a
                            href={`https://donhang.ghn.vn/?order_code=${encodeURIComponent(order.ghn_order_code)}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 rounded-lg bg-orange-400/20 px-2.5 py-1 text-[11px] font-bold text-orange-200 hover:bg-orange-400/35"
                          >
                            <span>Tra cứu {order.ghn_order_code}</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        )}
                      </div>
                      {order.shipping_address && (
                        <p className="mt-1.5 text-orange-100/90">
                          <strong className="text-white">Địa chỉ nhận:</strong>{" "}
                          {order.shipping_address}
                        </p>
                      )}
                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSaveGhnCode(order);
                        }}
                        className="mt-2 flex items-center gap-2"
                      >
                        <Input
                          type="text"
                          value={
                            ghnDrafts[order.id] ?? order.ghn_order_code ?? ""
                          }
                          onChange={(e) =>
                            setGhnDrafts((prev) => ({
                              ...prev,
                              [order.id]: e.target.value.toUpperCase(),
                            }))
                          }
                          placeholder="Nhập mã vận đơn GHN (VD: NVS864494054)"
                          className="h-9 rounded-xl border-orange-400/30 bg-black/25 font-mono text-xs text-white placeholder:font-sans placeholder:text-[var(--brand-mu)]/60"
                        />
                        <Button
                          type="submit"
                          disabled={savingGhnOrderId === order.id}
                          className="h-9 shrink-0 rounded-xl bg-orange-400 px-3.5 text-xs font-extrabold text-[#070A1A] hover:bg-orange-300"
                        >
                          {savingGhnOrderId === order.id ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <span>Lưu &amp; gửi mã GHN</span>
                          )}
                        </Button>
                      </form>
                    </div>
                  )}

                  <AttachmentChips files={order.attachment_urls} />

                  {/* Internal Assignment & Notes (Admin-only) */}
                  {(() => {
                    const currentAssignee =
                      assigneeDrafts[order.id] ?? order.assigned_to ?? "";
                    const currentNote =
                      internalNoteDrafts[order.id] ?? order.internal_note ?? "";
                    const isSavingAssign = savingAssignId === order.id;

                    return (
                      <div className="mt-3.5 rounded-2xl border border-sky-400/25 bg-sky-500/[0.06] p-3.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 text-xs font-bold text-sky-200">
                            <UserCheck className="h-3.5 w-3.5" />
                            Phụ trách trọn gói (1 người làm từ đầu đến cuối)
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {ASSIGNEE_OPTIONS.map((member) => {
                              const active = currentAssignee === member;
                              return (
                                <button
                                  key={member}
                                  type="button"
                                  disabled={isSavingAssign}
                                  onClick={() => {
                                    const nextVal = active ? "" : member;
                                    setAssigneeDrafts((prev) => ({
                                      ...prev,
                                      [order.id]: nextVal,
                                    }));
                                    void handleSaveAssignment(
                                      order,
                                      nextVal || null,
                                    );
                                  }}
                                  className={cn(
                                    "rounded-lg border px-2.5 py-1 text-[11px] font-bold transition-colors",
                                    active
                                      ? "border-sky-300 bg-sky-400 text-[#070A1A]"
                                      : "border-white/15 bg-white/[0.05] text-white/85 hover:bg-white/15",
                                  )}
                                >
                                  {member}
                                </button>
                              );
                            })}
                          </div>
                        </div>

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSaveAssignment(order);
                          }}
                          className="mt-2.5 flex items-center gap-2"
                        >
                          <Input
                            type="text"
                            value={currentNote}
                            onChange={(e) =>
                              setInternalNoteDrafts((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            placeholder="Ghi chú nội bộ (chỉ 3 Admin thấy — VD: khách thích tone xanh, ưu tiên nộp sớm...)"
                            className="h-9 rounded-xl border-sky-400/25 bg-black/25 text-xs text-white placeholder:text-[var(--brand-mu)]/60"
                          />
                          <Button
                            type="submit"
                            disabled={isSavingAssign}
                            className="h-9 shrink-0 rounded-xl bg-sky-400 px-3.5 text-xs font-extrabold text-[#070A1A] hover:bg-sky-300"
                          >
                            {isSavingAssign ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <span>Lưu</span>
                            )}
                          </Button>
                        </form>
                      </div>
                    );
                  })()}

                  {/* Per-order 2-way chat */}
                  {(() => {
                    const orderMsgs = messages
                      .filter((m) => m.order_id === order.id)
                      .sort(
                        (a, b) =>
                          new Date(a.created_at).getTime() -
                          new Date(b.created_at).getTime(),
                      );
                    const replyKey = `order:${order.id}`;
                    const draft = replyDrafts[replyKey] ?? "";
                    const isReplying = busyReplyKey === replyKey;
                    const hasUnanswered =
                      orderMsgs.length > 0 &&
                      orderMsgs[orderMsgs.length - 1].sender === "customer";

                    return (
                      <div className="mt-3.5 rounded-2xl border border-[var(--brand-line)] bg-[#0A0922]/70 p-3.5">
                        <div className="flex items-center justify-between gap-2 text-xs font-bold text-white">
                          <span className="inline-flex items-center gap-1.5">
                            <MessageCircle className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
                            Chat riêng đơn {order.payment_code} ({orderMsgs.length})
                          </span>
                          {hasUnanswered && (
                            <span className="rounded-full bg-amber-400/20 px-2 py-0.5 text-[10px] font-bold text-amber-200">
                              Khách đang chờ trả lời
                            </span>
                          )}
                        </div>

                        {orderMsgs.length > 0 && (
                          <div className="mt-2.5 max-h-48 space-y-2 overflow-y-auto pr-1 text-xs">
                            {orderMsgs.map((m) => (
                              <div
                                key={m.id}
                                className={cn(
                                  "rounded-xl px-3 py-2",
                                  m.sender === "admin"
                                    ? "ml-6 border border-[var(--brand-a4)]/30 bg-[var(--brand-a4)]/15 text-white"
                                    : "mr-6 border border-white/10 bg-white/[0.05] text-white",
                                )}
                              >
                                <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] text-[var(--brand-mu)]">
                                  <span className="font-semibold text-white/90">
                                    {m.sender === "admin"
                                      ? `Admin (${m.sender_name || "Studio"})`
                                      : m.sender_name || order.customer_name}
                                  </span>
                                  <span>{formatDateTimeVn(m.created_at)}</span>
                                </div>
                                <p className="whitespace-pre-wrap leading-relaxed">
                                  {m.message}
                                </p>
                              </div>
                            ))}
                          </div>
                        )}

                        <form
                          onSubmit={(e) => {
                            e.preventDefault();
                            void handleSendAdminReply({
                              key: replyKey,
                              orderId: order.id,
                            });
                          }}
                          className="mt-2.5 flex items-center gap-2"
                        >
                          <Input
                            type="text"
                            value={draft}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({
                                ...prev,
                                [replyKey]: e.target.value,
                              }))
                            }
                            placeholder="Nhập tin nhắn trả lời khách trên trang đơn hàng..."
                            className="h-9 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
                          />
                          <Button
                            type="submit"
                            disabled={isReplying || !draft.trim()}
                            className="h-9 shrink-0 rounded-xl bg-[var(--brand-a4)] px-3.5 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
                          >
                            {isReplying ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Send className="h-3.5 w-3.5" />
                            )}
                            <span>Trả lời</span>
                          </Button>
                        </form>
                      </div>
                    );
                  })()}

                  {/* Strict step-by-step controls */}
                  {stage === "pending" && (
                    <div className="mt-4 flex flex-wrap items-center justify-end gap-2.5">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() => handleCancelOrder(order.id)}
                        className="min-h-[44px] rounded-2xl border-red-400/35 bg-red-500/10 px-4 text-sm font-bold text-red-200 hover:bg-red-500/20"
                      >
                        <Ban className="h-4 w-4" />
                        <span>Hủy đơn</span>
                      </Button>

                      <Button
                        type="button"
                        disabled={isBusy}
                        onClick={() => setConfirmModal({ type: "paid", order })}
                        className="min-h-[44px] rounded-2xl bg-emerald-400 px-5 text-sm font-extrabold text-[#070A1A] hover:bg-emerald-300"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Xác nhận đã nhận tiền thủ công</span>
                      </Button>
                    </div>
                  )}

                  {stage === "paid_waiting" && (
                    <div className="mt-4 flex items-center justify-between gap-3 rounded-2xl border border-sky-400/35 bg-sky-500/10 p-4">
                      <label
                        htmlFor={`start-${order.id}`}
                        className="flex cursor-pointer items-center gap-3 text-sm font-bold text-white"
                      >
                        <Checkbox
                          id={`start-${order.id}`}
                          checked={false}
                          disabled={isBusy}
                          onCheckedChange={() => {
                            setModalStartAssignee(order.assigned_to ?? "");
                            setConfirmModal({ type: "start", order });
                          }}
                          className="h-5 w-5 border-sky-300 data-[state=checked]:bg-sky-400"
                        />
                        <span>Bắt đầu làm đơn {order.payment_code}</span>
                      </label>
                      <span className="text-xs text-sky-200">
                        Tích để chuyển sang Đang làm
                      </span>
                    </div>
                  )}

                  {stage === "in_progress" && (
                    <div className="mt-4 space-y-3 rounded-2xl border border-indigo-400/35 bg-indigo-500/10 p-4">
                      <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 text-xs font-semibold text-indigo-200">
                          <CheckCircle2 className="h-4 w-4 text-indigo-300" />
                          <span>
                            Đã bắt đầu làm lúc {formatDateTimeVn(order.started_at)}
                          </span>
                        </div>
                        <Button
                          type="button"
                          disabled={isBusy}
                          onClick={() => {
                            setModalDeliveryUrl(order.delivery_url ?? "");
                            setModalDeliveryNote(order.delivery_note ?? "");
                            setModalDeliveryMode("link");
                            setModalDeliveryFile(null);
                            setDeliveryUploadError(null);
                            setConfirmModal({ type: "deliver", order });
                          }}
                          className="min-h-[46px] rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-extrabold text-[var(--brand-ink)] hover:bg-white"
                        >
                          <Send className="h-4 w-4" />
                          <span>Xác nhận đã xong</span>
                        </Button>
                      </div>

                      <form
                        onSubmit={(e) => {
                          e.preventDefault();
                          void handleSendOrderProgress(order.id);
                        }}
                        className="rounded-xl border border-indigo-400/25 bg-black/25 p-3"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-bold text-indigo-200">
                          <span className="inline-flex items-center gap-1.5">
                            <Mail className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
                            Gửi báo cáo tiến độ qua email &amp; timeline
                          </span>
                          <div className="flex flex-wrap items-center gap-1">
                            {[30, 50, 70, 90].map((pct) => {
                              const active =
                                (progressPercentDrafts[order.id] ?? null) === pct;
                              return (
                                <button
                                  key={pct}
                                  type="button"
                                  onClick={() =>
                                    setProgressPercentDrafts((prev) => ({
                                      ...prev,
                                      [order.id]: active ? null : pct,
                                    }))
                                  }
                                  className={cn(
                                    "rounded-md border px-2 py-0.5 text-[10px] font-bold transition-colors",
                                    active
                                      ? "border-[var(--brand-a4)] bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                                      : "border-white/15 bg-white/[0.05] text-white/80 hover:bg-white/15",
                                  )}
                                >
                                  {pct}%
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="mt-2 flex items-center gap-2">
                          <Input
                            type="text"
                            value={progressDrafts[order.id] ?? ""}
                            onChange={(e) =>
                              setProgressDrafts((prev) => ({
                                ...prev,
                                [order.id]: e.target.value,
                              }))
                            }
                            placeholder="VD: Đã xong 50% bố cục slide, đang hoàn thiện biểu đồ & hiệu ứng..."
                            className="h-9 rounded-xl border-indigo-400/25 bg-white/[0.05] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
                          />
                          <Button
                            type="submit"
                            disabled={
                              busyProgressOrderId === order.id ||
                              !(progressDrafts[order.id] ?? "").trim()
                            }
                            className="h-9 shrink-0 rounded-xl bg-indigo-400 px-3.5 text-xs font-extrabold text-[#070A1A] hover:bg-indigo-300"
                          >
                            {busyProgressOrderId === order.id ? (
                              <Loader2 className="h-3.5 w-3.5 animate-spin" />
                            ) : (
                              <Mail className="h-3.5 w-3.5" />
                            )}
                            <span>Báo tiến độ</span>
                          </Button>
                        </div>
                      </form>
                    </div>
                  )}

                  {stage === "delivered" && (
                    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-4 text-xs text-emerald-100">
                      <div className="space-y-1">
                        <div>
                          Đã giao lúc{" "}
                          <strong>{formatDateTimeVn(order.delivered_at)}</strong>
                          {order.warranty_until && (
                            <>
                              {" "}
                              • Bảo hành đến{" "}
                              <strong>
                                {formatDateTimeVn(order.warranty_until)}
                              </strong>
                            </>
                          )}
                        </div>
                        {order.delivery_note && (
                          <div className="text-emerald-100/85">
                            Ghi chú: {order.delivery_note}
                          </div>
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        {order.delivery_url && (
                          <a
                            href={order.delivery_url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-400 px-3.5 py-2 font-bold text-[#070A1A] hover:bg-emerald-300"
                          >
                            <span>Mở file đã giao</span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <Button
                          type="button"
                          variant="outline"
                          disabled={isBusy}
                          onClick={() =>
                            setConfirmModal({ type: "delete_order", order })
                          }
                          className="h-9 rounded-xl border-red-400/35 bg-red-500/10 px-3 text-xs font-bold text-red-200 hover:bg-red-500/20"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                          <span>Xóa đơn</span>
                        </Button>
                      </div>
                    </div>
                  )}

                  {stage === "closed" && (
                    <div className="mt-4 flex justify-end">
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isBusy}
                        onClick={() =>
                          setConfirmModal({ type: "delete_order", order })
                        }
                        className="h-9 rounded-xl border-red-400/35 bg-red-500/10 px-3 text-xs font-bold text-red-200 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>Xóa đơn</span>
                      </Button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
      )}

      {/* TAB 2: BÁO GIÁ & HỘP THƯ */}
      {adminTab === "inbox" && (
        <div className="mt-6 space-y-10">
          {/* Quick link to Anonymous Feedback Inbox */}
          <div className="glass-surface flex flex-wrap items-center justify-between gap-3 rounded-3xl p-4 sm:px-5">
            <div>
              <div className="text-sm font-bold text-white">
                Hòm thư Góp ý ẩn danh từ khách
              </div>
              <p className="text-xs text-[var(--brand-mu)]">
                Xem toàn bộ góp ý ẩn danh và xuất thành file Markdown để nhóm cải tiến.
              </p>
            </div>
            <Link
              href="/admin/feedback"
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-2xl border border-[var(--brand-a4)]/45 bg-[var(--brand-a4)]/15 px-4 text-xs font-extrabold text-[var(--brand-a4)] transition-colors hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
            >
              <span>Mở hòm thư góp ý</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>
          </div>

      {/* Chatbot Out-of-scope Inbox */}
      <section className="space-y-4">
        <div className="flex items-center gap-2 text-lg font-bold text-white">
          <MessageCircle className="h-5 w-5 text-[var(--brand-a4)]" />
          <h2>Hộp thư Chatbot ngoài lề ({chatbotThreads.length})</h2>
        </div>

        {chatbotThreads.length === 0 ? (
          <div className="glass-surface rounded-3xl p-7 text-center text-sm text-[var(--brand-mu)]">
            Chưa có câu hỏi ngoài lề nào từ Chatbot. Khi khách hỏi câu ngoài gợi ý, tin nhắn sẽ hiện ở đây để Admin trả lời trực tiếp.
          </div>
        ) : (
          <div className="space-y-3">
            {chatbotThreads.map((thread) => {
              const replyKey = `session:${thread.sessionId}`;
              const draft = replyDrafts[replyKey] ?? "";
              const isReplying = busyReplyKey === replyKey;
              return (
                <div
                  key={thread.sessionId}
                  className="glass-surface rounded-3xl p-5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--brand-line)] pb-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-white">
                        {thread.customerName}
                      </span>
                      <span className="rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-2.5 py-0.5 font-mono text-[11px] text-[var(--brand-mu)]">
                        Phiên {thread.sessionId.slice(0, 10)}
                      </span>
                      {thread.needsReply ? (
                        <span className="rounded-full border border-amber-400/40 bg-amber-500/15 px-2.5 py-0.5 text-[11px] font-bold text-amber-200">
                          Chờ Admin trả lời
                        </span>
                      ) : (
                        <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                          Đã trả lời
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] text-[var(--brand-mu)]">
                        Cập nhật: {formatDateTimeVn(thread.lastAt)}
                      </span>
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isReplying}
                        onClick={() =>
                          void handleDeleteChatbotThread(thread.sessionId)
                        }
                        className="h-8 rounded-xl border-red-400/35 bg-red-500/10 px-2.5 text-xs font-bold text-red-200 hover:bg-red-500/20"
                      >
                        {isReplying ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>Xóa</span>
                      </Button>
                    </div>
                  </div>

                  <div className="mt-3 max-h-56 space-y-2 overflow-y-auto pr-1 text-xs">
                    {thread.messages.map((m) => (
                      <div
                        key={m.id}
                        className={cn(
                          "rounded-xl px-3 py-2",
                          m.sender === "admin"
                            ? "ml-6 border border-[var(--brand-a4)]/30 bg-[var(--brand-a4)]/15 text-white"
                            : "mr-6 border border-white/10 bg-white/[0.05] text-white",
                        )}
                      >
                        <div className="mb-0.5 flex items-center justify-between gap-2 text-[10px] text-[var(--brand-mu)]">
                          <span className="font-semibold text-white/90">
                            {m.sender === "admin"
                              ? `Admin (${m.sender_name || "Studio"})`
                              : m.sender_name || "Khách web"}
                          </span>
                          <span>{formatDateTimeVn(m.created_at)}</span>
                        </div>
                        <p className="whitespace-pre-wrap leading-relaxed">
                          {m.message}
                        </p>
                      </div>
                    ))}
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      void handleSendAdminReply({
                        key: replyKey,
                        sessionId: thread.sessionId,
                      });
                    }}
                    className="mt-3 flex items-center gap-2"
                  >
                    <Input
                      type="text"
                      value={draft}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({
                          ...prev,
                          [replyKey]: e.target.value,
                        }))
                      }
                      placeholder="Nhập câu trả lời (sẽ hiện trực tiếp trên Chatbot của khách)..."
                      className="h-10 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white placeholder:text-[var(--brand-mu)]/60"
                    />
                    <Button
                      type="submit"
                      disabled={isReplying || !draft.trim()}
                      className="h-10 shrink-0 rounded-xl bg-[var(--brand-a4)] px-4 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
                    >
                      {isReplying ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Send className="h-3.5 w-3.5" />
                      )}
                      <span>Trả lời</span>
                    </Button>
                  </form>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Quote requests */}
      <section className="mt-12 space-y-4">
        <div className="flex items-center gap-2 text-lg font-bold text-white">
          <FileText className="h-5 w-5 text-[var(--brand-a4)]" />
          <h2>Yêu cầu báo giá ({requests.length})</h2>
        </div>

        {requests.length === 0 ? (
          <div className="glass-surface rounded-3xl p-7 text-center text-sm text-[var(--brand-mu)]">
            Chưa có yêu cầu báo giá nào.
          </div>
        ) : (
          <div className="space-y-3">
            {requests.map((req) => {
              const isReqBusy = busyReqId === req.id;
              const statusLabel =
                req.status === "completed"
                  ? "Hoàn thành"
                  : req.status === "quoted"
                    ? "Đã báo giá"
                    : req.status === "contacted"
                      ? "Đã liên hệ"
                      : req.status === "cancelled"
                        ? "Đã hủy"
                        : "Mới";
              const currentPriceInput =
                quotePrices[req.id] ??
                (req.quoted_price_vnd ? String(req.quoted_price_vnd) : "");
              const currentNoteInput =
                quoteNotes[req.id] ?? req.quote_note ?? "";

              return (
                <div
                  key={req.id}
                  className="glass-surface rounded-3xl p-5 text-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-bold text-white">
                        {req.customer_name}
                      </span>{" "}
                      ·{" "}
                      <span className="text-[var(--brand-a4)]">
                        {req.contact}
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="rounded-full border border-[var(--brand-line)] bg-white/[0.06] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-a4)]">
                        {req.service_name || "Báo giá"}
                      </span>
                      <span
                        className={cn(
                          "rounded-full border px-2.5 py-0.5 text-xs font-bold",
                          req.status === "completed"
                            ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-200"
                            : req.status === "quoted"
                              ? "border-[var(--brand-a4)]/50 bg-[var(--brand-a4)]/20 text-[var(--brand-a4)]"
                              : req.status === "contacted"
                                ? "border-sky-400/40 bg-sky-500/15 text-sky-200"
                                : "border-amber-400/40 bg-amber-500/15 text-amber-200",
                        )}
                      >
                        {statusLabel}
                      </span>
                    </div>
                  </div>
                  <p className="mt-2 whitespace-pre-wrap text-xs leading-relaxed text-[var(--brand-mu)]">
                    {req.details}
                  </p>

                  <AttachmentChips files={req.attachment_urls} />

                  {/* Current quote summary */}
                  {req.quoted_price_vnd && (
                    <div className="mt-3 rounded-2xl border border-[var(--brand-a4)]/35 bg-[var(--brand-a4)]/10 px-3.5 py-2.5 text-xs text-white">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 font-bold text-[var(--brand-a4)]">
                          <Tag className="h-3.5 w-3.5" />
                          Đã báo giá: {formatVnd(req.quoted_price_vnd)}
                        </span>
                        {req.quote_payment_code && (
                          <span className="font-mono text-[11px] text-white/90">
                            Mã CK: {req.quote_payment_code}
                          </span>
                        )}
                      </div>
                      {req.quote_note && (
                        <p className="mt-1 text-[var(--brand-mu)]">
                          Ghi chú: {req.quote_note}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Admin on-web quoting form */}
                  {req.status !== "completed" && req.status !== "cancelled" && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        void handleQuoteRequest(req);
                      }}
                      className="mt-3 grid gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.03] p-3 sm:grid-cols-[160px_1fr_auto]"
                    >
                      <Input
                        type="number"
                        min={1000}
                        step={1000}
                        value={currentPriceInput}
                        onChange={(e) =>
                          setQuotePrices((prev) => ({
                            ...prev,
                            [req.id]: e.target.value,
                          }))
                        }
                        placeholder="Giá báo (VNĐ)"
                        className="h-9 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
                      />
                      <Input
                        type="text"
                        value={currentNoteInput}
                        onChange={(e) =>
                          setQuoteNotes((prev) => ({
                            ...prev,
                            [req.id]: e.target.value,
                          }))
                        }
                        placeholder="Ghi chú báo giá (thời gian giao, chi tiết hạng mục...)"
                        className="h-9 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-xs text-white"
                      />
                      <Button
                        type="submit"
                        disabled={isReqBusy}
                        className="h-9 rounded-xl bg-[var(--brand-a4)] px-3.5 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
                      >
                        {isReqBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Tag className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {req.quoted_price_vnd ? "Cập nhật giá" : "Gửi báo giá"}
                        </span>
                      </Button>
                    </form>
                  )}
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[var(--brand-line)] pt-3">
                    <span className="text-[11px] text-[var(--brand-mu)]/80">
                      Gửi lúc {formatDateTimeVn(req.created_at)}
                    </span>
                    <div className="flex flex-wrap items-center gap-2">
                      {req.status !== "contacted" &&
                        req.status !== "completed" && (
                          <Button
                            type="button"
                            variant="outline"
                            disabled={isReqBusy}
                            onClick={() =>
                              handleUpdateRequestStatus(req.id, "contacted")
                            }
                            className="h-9 rounded-xl border-sky-400/35 bg-sky-500/10 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/20"
                          >
                            Đã liên hệ
                          </Button>
                        )}
                      {req.status !== "completed" && (
                        <Button
                          type="button"
                          disabled={isReqBusy}
                          onClick={() =>
                            handleUpdateRequestStatus(req.id, "completed")
                          }
                          className="h-9 rounded-xl bg-emerald-400 px-3 text-xs font-extrabold text-[#070A1A] hover:bg-emerald-300"
                        >
                          Hoàn thành
                        </Button>
                      )}
                      <Button
                        type="button"
                        variant="outline"
                        disabled={isReqBusy}
                        onClick={() => handleDeleteRequest(req.id)}
                        className="h-9 rounded-xl border-red-400/35 bg-red-500/10 px-3 text-xs font-bold text-red-200 hover:bg-red-500/20"
                      >
                        {isReqBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Trash2 className="h-3.5 w-3.5" />
                        )}
                        <span>Xóa</span>
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
        </div>
      )}

      {/* Confirmation Dialog */}
      {confirmModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !busyId) setConfirmModal(null);
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            className="w-full max-w-md rounded-3xl border border-[var(--brand-line)] bg-[#0B0A24] p-6 text-white shadow-2xl"
          >
            {confirmModal.type === "reset_revenue" && (
              <>
                <h3 className="font-display text-xl font-extrabold">
                  Reset Doanh thu đã thu về 0đ?
                </h3>
                <p className="mt-2 text-sm text-[var(--brand-mu)]">
                  Hệ thống sẽ tính doanh thu lại từ{" "}
                  <strong className="text-white">0đ</strong> bắt đầu từ thời
                  điểm hiện tại (không làm mất lịch sử đơn hàng).
                </p>
                {revenueResetAt && (
                  <div className="mt-3">
                    <Button
                      type="button"
                      variant="outline"
                      disabled={savingStats}
                      onClick={() => void handleClearRevenueReset()}
                      className="h-9 rounded-xl border-sky-400/35 bg-sky-500/10 px-3 text-xs font-bold text-sky-200 hover:bg-sky-500/20"
                    >
                      Khôi phục tổng doanh thu toàn thời gian
                    </Button>
                  </div>
                )}
              </>
            )}

            {confirmModal.type === "delete_order" && (
              <>
                <h3 className="font-display text-xl font-extrabold">
                  Xóa đơn {confirmModal.order.payment_code}?
                </h3>
                <p className="mt-2 text-sm text-[var(--brand-mu)]">
                  Đơn hàng của{" "}
                  <strong className="text-white">
                    {confirmModal.order.customer_name}
                  </strong>{" "}
                  sẽ bị xóa khỏi danh sách. Nếu bạn muốn giữ hoặc chỉnh con số{" "}
                  <strong className="text-emerald-300">Đã giao</strong> tùy ý,
                  hãy bấm nút <strong>Sửa</strong> ngay trên thẻ Đã giao nhé.
                </p>
              </>
            )}

            {confirmModal.type === "paid" && (
              <>
                <h3 className="font-display text-xl font-extrabold">
                  Xác nhận đã nhận tiền đơn {confirmModal.order.payment_code}?
                </h3>
                <p className="mt-2 text-sm text-[var(--brand-mu)]">
                  Xác nhận đã nhận đủ{" "}
                  <strong className="text-white">
                    {formatVnd(confirmModal.order.total_vnd)}
                  </strong>{" "}
                  từ khách <strong>{confirmModal.order.customer_name}</strong>?
                  Đơn sẽ chuyển sang trạng thái Đã thanh toán (chờ làm).
                </p>
              </>
            )}

            {confirmModal.type === "start" && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-xl font-extrabold">
                    Bắt đầu làm đơn {confirmModal.order.payment_code}?
                  </h3>
                  <p className="mt-2 text-sm text-[var(--brand-mu)]">
                    Chọn <strong className="text-white">1 người phụ trách trọn gói</strong>{" "}
                    để làm hết đơn này từ đầu đến khi giao bài.
                  </p>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  {ASSIGNEE_OPTIONS.map((member) => {
                    const active = modalStartAssignee === member;
                    return (
                      <button
                        key={member}
                        type="button"
                        onClick={() => setModalStartAssignee(member)}
                        className={cn(
                          "min-h-[44px] rounded-2xl border text-sm font-extrabold transition-colors",
                          active
                            ? "border-sky-300 bg-sky-400 text-[#070A1A]"
                            : "border-[var(--brand-line)] bg-white/[0.05] text-white hover:bg-white/10",
                        )}
                      >
                        {member}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {confirmModal.type === "deliver" && (
              <div className="space-y-4">
                <div>
                  <h3 className="font-display text-xl font-extrabold">
                    Xác nhận hoàn thành &amp; giao đơn{" "}
                    {confirmModal.order.payment_code}?
                  </h3>
                  <p className="mt-1.5 text-sm text-[var(--brand-mu)]">
                    Bảo hành chỉnh sửa 1 lần trong{" "}
                    <strong className="text-white">24 giờ</strong> sẽ bắt đầu
                    tính từ bây giờ.
                  </p>
                </div>

                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <Label className="text-xs font-semibold text-white">
                      Sản phẩm bàn giao (Link hoặc File — không bắt buộc)
                    </Label>
                  </div>

                  {/* Mode Switcher: Link vs Upload File */}
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[var(--brand-line)] bg-white/[0.03] p-1">
                    <button
                      type="button"
                      onClick={() => setModalDeliveryMode("link")}
                      className={cn(
                        "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors",
                        modalDeliveryMode === "link"
                          ? "bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                          : "text-[var(--brand-mu)] hover:text-white",
                      )}
                    >
                      <Link2 className="h-3.5 w-3.5" />
                      <span>Dán link</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setModalDeliveryMode("file")}
                      className={cn(
                        "inline-flex min-h-[36px] items-center justify-center gap-1.5 rounded-lg text-xs font-bold transition-colors",
                        modalDeliveryMode === "file"
                          ? "bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                          : "text-[var(--brand-mu)] hover:text-white",
                      )}
                    >
                      <Upload className="h-3.5 w-3.5" />
                      <span>Tải file lên</span>
                    </button>
                  </div>

                  {modalDeliveryMode === "link" ? (
                    <Input
                      id="modal_delivery_url"
                      type="url"
                      value={modalDeliveryUrl}
                      onChange={(e) => {
                        setModalDeliveryUrl(e.target.value);
                        if (modalDeliveryFile && e.target.value !== modalDeliveryFile.url) {
                          setModalDeliveryFile(null);
                        }
                      }}
                      placeholder="https://drive.google.com/... hoặc Canva / HTML / Onshape"
                      className="h-11 rounded-xl border-[var(--brand-line)] bg-white/[0.06] text-sm text-white"
                    />
                  ) : (
                    <div className="space-y-2">
                      <input
                        ref={deliveryFileInputRef}
                        type="file"
                        accept=".pptx,.ppt,.pdf,.zip,.rar,.7z,.png,.jpg,.jpeg,.webp,.svg,.html,.stl,.step,.stp,.obj,.f3d,.dwg,.dxf,.doc,.docx,.xls,.xlsx"
                        onChange={handleUploadDeliveryFile}
                        className="hidden"
                      />

                      {modalDeliveryFile ? (
                        <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-100">
                          <div className="flex min-w-0 items-center gap-2">
                            <FileText className="h-4 w-4 shrink-0 text-emerald-300" />
                            <div className="min-w-0">
                              <div className="truncate font-bold text-white">
                                {modalDeliveryFile.name}
                              </div>
                              <div className="text-[11px] text-emerald-200/80">
                                {modalDeliveryFile.size >= 1024 * 1024
                                  ? `${(modalDeliveryFile.size / (1024 * 1024)).toFixed(1)} MB`
                                  : `${Math.max(1, Math.round(modalDeliveryFile.size / 1024))} KB`}{" "}
                                • Đã tải lên sẵn sàng giao
                              </div>
                            </div>
                          </div>
                          <button
                            type="button"
                            aria-label="Gỡ file đã tải"
                            onClick={() => {
                              setModalDeliveryFile(null);
                              setModalDeliveryUrl("");
                            }}
                            className="rounded-lg p-1.5 text-emerald-200 hover:bg-red-500/20 hover:text-red-200"
                          >
                            <X className="h-4 w-4" />
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          disabled={uploadingDeliveryFile}
                          onClick={() => deliveryFileInputRef.current?.click()}
                          className="flex w-full flex-col items-center justify-center gap-1.5 rounded-2xl border border-dashed border-[var(--brand-a4)]/50 bg-white/[0.04] px-4 py-5 text-center transition-colors hover:border-[var(--brand-a4)] hover:bg-white/[0.08] disabled:opacity-60"
                        >
                          {uploadingDeliveryFile ? (
                            <>
                              <Loader2 className="h-6 w-6 animate-spin text-[var(--brand-a4)]" />
                              <span className="text-xs font-bold text-white">
                                Đang tải file sản phẩm lên...
                              </span>
                            </>
                          ) : (
                            <>
                              <Upload className="h-6 w-6 text-[var(--brand-a4)]" />
                              <span className="text-xs font-bold text-white">
                                Chọn file từ máy để giao trực tiếp
                              </span>
                              <span className="text-[11px] text-[var(--brand-mu)]">
                                PPTX, PDF, ZIP, PNG/JPG, HTML, STL/STEP/CAD… (tối đa 50MB)
                              </span>
                            </>
                          )}
                        </button>
                      )}

                      {deliveryUploadError && (
                        <p className="text-xs font-medium text-red-300">
                          {deliveryUploadError}
                        </p>
                      )}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <Label
                    htmlFor="modal_delivery_note"
                    className="text-xs font-semibold text-white"
                  >
                    Ghi chú cho khách (không bắt buộc)
                  </Label>
                  <textarea
                    id="modal_delivery_note"
                    rows={3}
                    value={modalDeliveryNote}
                    onChange={(e) => setModalDeliveryNote(e.target.value)}
                    placeholder="Ví dụ: Link Canva đã bật quyền chỉnh sửa, bạn cần sửa gì nhắn nhóm trong 24h nhé..."
                    className="w-full rounded-xl border border-[var(--brand-line)] bg-white/[0.06] px-3.5 py-2.5 text-sm text-white placeholder:text-[var(--brand-mu)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]"
                  />
                </div>
              </div>
            )}

            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
              <Button
                type="button"
                variant="outline"
                disabled={Boolean(busyId) || savingStats}
                onClick={() => setConfirmModal(null)}
                className="min-h-[44px] rounded-2xl border-[var(--brand-line)] bg-white/5 px-4 text-sm text-white hover:bg-white/10"
              >
                Hủy
              </Button>
              <Button
                type="button"
                disabled={Boolean(busyId) || savingStats || uploadingDeliveryFile}
                onClick={executeConfirmModal}
                className={cn(
                  "min-h-[44px] rounded-2xl px-5 text-sm font-extrabold",
                  confirmModal.type === "delete_order"
                    ? "bg-red-500 text-white hover:bg-red-400"
                    : "bg-[var(--brand-a4)] text-[var(--brand-ink)] hover:bg-white",
                )}
              >
                {busyId || savingStats ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang lưu...</span>
                  </>
                ) : (
                  <span>
                    {confirmModal.type === "delete_order"
                      ? "Xóa vĩnh viễn"
                      : confirmModal.type === "reset_revenue"
                        ? "Reset về 0đ"
                        : "Đồng ý"}
                  </span>
                )}
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
