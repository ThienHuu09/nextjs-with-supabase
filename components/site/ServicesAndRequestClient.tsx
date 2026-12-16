"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  Layers,
  Loader2,
  Send,
  ShieldCheck,
  ShoppingBag,
  Zap,
} from "lucide-react";
import { submitRequestAction, type SubmitRequestState } from "@/app/actions";
import { computeEstimatedPrice, formatVnd } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { OrderAttachment, ServiceWithAddons } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useCart } from "./CartProvider";
import { ScrollReveal, TiltCard } from "./Effects";
import { FileAttachmentPicker } from "./FileAttachmentPicker";

const initialState: SubmitRequestState = { status: "idle" };

interface CardConfig {
  addonIds: string[];
  isRush: boolean;
}

export function ServicesAndRequestClient({
  services,
  rushOrdersPaused = false,
  rushPausedMessage = null,
}: {
  services: ServiceWithAddons[];
  rushOrdersPaused?: boolean;
  rushPausedMessage?: string | null;
}) {
  const { addItem, openCart, itemCount } = useCart();

  // Per-card quick configuration for fixed-price packages
  const [cardConfigs, setCardConfigs] = useState<Record<string, CardConfig>>(
    {},
  );
  const [justAddedId, setJustAddedId] = useState<string | null>(null);

  // Form state for #gui-yeu-cau: ONLY quote-based services (Poster, CAD 3D) to avoid confusion with fixed Cart packages
  const quoteServices = services.filter((s) => s.price_type === "quote");
  const formServices = quoteServices.length > 0 ? quoteServices : services;
  const defaultQuoteOrFirst = formServices[0]?.id ?? "";
  const [selectedServiceId, setSelectedServiceId] =
    useState<string>(defaultQuoteOrFirst);
  const [selectedAddonIds, setSelectedAddonIds] = useState<string[]>([]);
  const [isRush, setIsRush] = useState(false);
  const [quoteFiles, setQuoteFiles] = useState<OrderAttachment[]>([]);
  const [showSuccessBanner, setShowSuccessBanner] = useState(false);
  const [defaultCustomerName, setDefaultCustomerName] = useState("");
  const [defaultContact, setDefaultContact] = useState("");

  const formRef = useRef<HTMLFormElement>(null);
  const [state, formAction, isPending] = useActionState(
    submitRequestAction,
    initialState,
  );

  useEffect(() => {
    if (
      !process.env.NEXT_PUBLIC_SUPABASE_URL ||
      !process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
    ) {
      return;
    }
    const supabase = createClient();
    supabase.auth.getUser().then(async ({ data }) => {
      const user = data.user;
      if (user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("full_name, email")
          .eq("id", user.id)
          .maybeSingle();
        const name = profile?.full_name ||
          (user.user_metadata?.full_name as string | undefined) ||
          (user.user_metadata?.name as string | undefined) || "";
        if (name) setDefaultCustomerName(name);
        if (profile?.email || user.email) setDefaultContact(profile?.email || user.email || "");
      }
    });
  }, []);

  const selectedService =
    formServices.find((s) => s.id === selectedServiceId) ?? formServices[0];

  const getCardConfig = (serviceId: string): CardConfig =>
    cardConfigs[serviceId] ?? { addonIds: [], isRush: false };

  const toggleCardAddon = (serviceId: string, addonId: string) => {
    setCardConfigs((prev) => {
      const cur = prev[serviceId] ?? { addonIds: [], isRush: false };
      const nextAddons = cur.addonIds.includes(addonId)
        ? cur.addonIds.filter((id) => id !== addonId)
        : [...cur.addonIds, addonId];
      return { ...prev, [serviceId]: { ...cur, addonIds: nextAddons } };
    });
  };

  const toggleCardRush = (serviceId: string) => {
    setCardConfigs((prev) => {
      const cur = prev[serviceId] ?? { addonIds: [], isRush: false };
      return { ...prev, [serviceId]: { ...cur, isRush: !cur.isRush } };
    });
  };

  const handleAddToCart = (service: ServiceWithAddons) => {
    if (service.price_type !== "fixed" || service.price_vnd === null) return;
    const cfg = getCardConfig(service.id);
    const chosenAddons = service.addons.filter((a) =>
      cfg.addonIds.includes(a.id),
    );
    const addonsTotalVnd = chosenAddons.reduce(
      (sum, a) => sum + a.price_vnd,
      0,
    );

    addItem({
      serviceId: service.id,
      serviceName: service.name,
      basePriceVnd: service.price_vnd,
      addonIds: chosenAddons.map((a) => a.id),
      addonNames: chosenAddons.map((a) => a.name),
      addonsTotalVnd,
      isRush: service.allows_rush ? cfg.isRush : false,
      rushMultiplier: Number(service.rush_multiplier || 2),
    });

    setJustAddedId(service.id);
    window.setTimeout(() => {
      setJustAddedId((cur) => (cur === service.id ? null : cur));
    }, 1500);
  };

  const handleSelectService = (serviceId: string, scrollToForm = false) => {
    setSelectedServiceId(serviceId);
    const nextSvc = services.find((s) => s.id === serviceId);
    const allowedAddonIds = new Set((nextSvc?.addons ?? []).map((a) => a.id));
    setSelectedAddonIds((prev) => prev.filter((id) => allowedAddonIds.has(id)));
    if (!nextSvc?.allows_rush) {
      setIsRush(false);
    }
    setShowSuccessBanner(false);
    if (scrollToForm) {
      document
        .getElementById("gui-yeu-cau")
        ?.scrollIntoView({ behavior: "smooth" });
    }
  };

  const toggleAddon = (addonId: string) => {
    setSelectedAddonIds((prev) =>
      prev.includes(addonId)
        ? prev.filter((id) => id !== addonId)
        : [...prev, addonId],
    );
  };

  useEffect(() => {
    if (state.status === "success") {
      formRef.current?.reset();
      setSelectedServiceId(defaultQuoteOrFirst);
      setSelectedAddonIds([]);
      setIsRush(false);
      setQuoteFiles([]);
      setShowSuccessBanner(true);
    } else if (state.status === "error") {
      setShowSuccessBanner(false);
    }
  }, [state, defaultQuoteOrFirst]);

  const estimate = computeEstimatedPrice(
    selectedService,
    selectedAddonIds,
    isRush,
  );

  return (
    <>
      {/* SECTION 3: DỊCH VỤ & GIÁ */}
      <section id="dich-vu" className="relative py-20 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(720px circle at 10% 10%, rgba(91,75,239,0.22), transparent 62%)",
            WebkitMaskImage:
              "linear-gradient(transparent, #000 20%, #000 80%, transparent)",
            maskImage:
              "linear-gradient(transparent, #000 20%, #000 80%, transparent)",
          }}
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <ScrollReveal>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--brand-a4)]">
                  <Layers className="h-3.5 w-3.5" />
                  Bảng giá công khai
                </span>
                <h2 className="mt-3 font-display text-3xl font-extrabold text-[var(--brand-tx)] sm:text-5xl">
                  Dịch vụ &amp; Giá
                </h2>
              </div>
              <div className="flex flex-col items-start gap-2.5 sm:items-end">
                <p className="max-w-md text-sm text-[var(--brand-mu)] sm:text-right sm:text-base">
                  Các gói giá cố định có thể thêm nhiều gói vào giỏ &amp; thanh
                  toán QR SePay ngay. Dịch vụ báo giá gửi yêu cầu ở form bên
                  dưới.
                </p>
                {itemCount > 0 && (
                  <button
                    type="button"
                    onClick={openCart}
                    className="inline-flex min-h-[40px] items-center gap-2 rounded-full border border-[var(--brand-a4)]/50 bg-[rgba(169,155,255,0.14)] px-4 text-xs font-bold text-[var(--brand-a4)] transition-colors hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
                  >
                    <ShoppingBag className="h-4 w-4" />
                    <span>{`Mở giỏ hàng (${itemCount} gói)`}</span>
                  </button>
                )}
              </div>
            </div>
          </ScrollReveal>

          {rushOrdersPaused && (
            <div className="mt-6 flex items-start gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/12 px-4 py-3.5 text-sm text-amber-100">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <div className="font-bold text-amber-200">
                  Tạm ngưng nhận đơn gấp trong ngày
                </div>
                <p className="mt-0.5 text-xs text-amber-100/85 sm:text-sm">
                  {rushPausedMessage ||
                    "Nhóm hiện đang bận lịch học/thi nên tạm ngưng gói Cần gấp trong ngày. Các gói tiêu chuẩn vẫn nhận đặt bình thường!"}
                </p>
              </div>
            </div>
          )}

          {services.length === 0 ? (
            <div className="glass-surface mt-10 rounded-3xl p-8 text-center text-sm text-[var(--brand-mu)]">
              Hiện chưa có dịch vụ nào đang mở.
            </div>
          ) : (
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {services.map((service, idx) => {
                const isFixed =
                  service.price_type === "fixed" && service.price_vnd !== null;
                const rushMultiplier = Number(service.rush_multiplier || 2);
                const cfg = getCardConfig(service.id);
                const cardEstimate = isFixed
                  ? computeEstimatedPrice(service, cfg.addonIds, cfg.isRush)
                  : null;
                const isJustAdded = justAddedId === service.id;

                return (
                  <ScrollReveal
                    key={service.id}
                    delayMs={idx * 70}
                    className="flex"
                  >
                    <TiltCard
                      className={cn(
                        "glass-surface flex w-full flex-col justify-between p-6 sm:p-7",
                        isJustAdded
                          ? "border-emerald-400/70 shadow-[0_24px_54px_-24px_rgba(16,185,129,0.55)]"
                          : "hover:border-[var(--brand-a3)]/50 hover:shadow-[0_20px_48px_-26px_var(--brand-glow)]",
                      )}
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <h3 className="font-display text-2xl font-extrabold text-white">
                            {service.name}
                          </h3>
                          <span className="shrink-0 rounded-full border border-[var(--brand-line)] bg-[rgba(169,155,255,0.14)] px-2.5 py-0.5 text-xs font-semibold text-[var(--brand-a4)]">
                            {isFixed ? "QR SePay" : "Báo giá"}
                          </span>
                        </div>

                        {service.tagline && (
                          <p className="mt-2 text-sm font-medium text-[var(--brand-a4)]">
                            {service.tagline}
                          </p>
                        )}

                        {service.description && (
                          <p className="mt-2.5 text-sm leading-relaxed text-[var(--brand-mu)]">
                            {service.description}
                          </p>
                        )}

                        <div className="mt-5 border-t border-[var(--brand-line)] pt-5">
                          {isFixed && cardEstimate?.totalVnd !== null ? (
                            <div className="flex items-baseline gap-2">
                              <div className="font-display text-4xl font-extrabold text-white">
                                {formatVnd(cardEstimate!.totalVnd!)}
                              </div>
                              {(cfg.addonIds.length > 0 || cfg.isRush) && (
                                <span className="text-xs font-medium text-[var(--brand-a4)]">
                                  (đã gồm tùy chọn)
                                </span>
                              )}
                            </div>
                          ) : (
                            <div className="font-display text-2xl font-extrabold text-[var(--brand-a4)]">
                              {service.price_note || "Báo giá theo yêu cầu"}
                            </div>
                          )}
                        </div>

                        {/* Interactive Add-ons & Rush for fixed services, info list for quote */}
                        <div className="mt-4 space-y-2">
                          {service.addons.map((addon) =>
                            isFixed ? (
                              <label
                                key={addon.id}
                                className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-transparent bg-white/[0.03] px-3 py-2 text-sm text-[var(--brand-tx)]/90 transition-colors hover:border-[var(--brand-line)]"
                              >
                                <span className="flex items-center gap-2.5">
                                  <Checkbox
                                    checked={cfg.addonIds.includes(addon.id)}
                                    onCheckedChange={() =>
                                      toggleCardAddon(service.id, addon.id)
                                    }
                                    className="h-4 w-4 border-[var(--brand-a3)] data-[state=checked]:bg-[var(--brand-a4)] data-[state=checked]:text-[var(--brand-ink)]"
                                  />
                                  <span className="text-xs sm:text-sm">
                                    {addon.name}
                                  </span>
                                </span>
                                <span className="shrink-0 text-xs font-bold text-[var(--brand-a4)]">
                                  +{formatVnd(addon.price_vnd)}
                                </span>
                              </label>
                            ) : (
                              <div
                                key={addon.id}
                                className="flex items-start gap-2 text-sm text-[var(--brand-tx)]/90"
                              >
                                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-a4)]" />
                                <span>
                                  +{formatVnd(addon.price_vnd)}{" "}
                                  {addon.name.toLowerCase()}
                                </span>
                              </div>
                            ),
                          )}

                          {service.allows_rush &&
                            (rushOrdersPaused ? (
                              <div className="flex items-center gap-2 rounded-xl border border-amber-400/25 bg-amber-500/10 px-3 py-2 text-xs font-medium text-amber-200/90">
                                <Zap className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                                <span>Tạm ngưng nhận đơn gấp hôm nay</span>
                              </div>
                            ) : isFixed ? (
                              <label className="flex min-h-[40px] cursor-pointer items-center justify-between gap-2 rounded-xl border border-[var(--brand-line)] bg-[rgba(169,155,255,0.07)] px-3 py-2 text-xs font-semibold text-[var(--brand-a4)] sm:text-sm">
                                <span className="flex items-center gap-2.5">
                                  <Checkbox
                                    checked={cfg.isRush}
                                    onCheckedChange={() =>
                                      toggleCardRush(service.id)
                                    }
                                    className="h-4 w-4 border-[var(--brand-a3)] data-[state=checked]:bg-[var(--brand-a4)] data-[state=checked]:text-[var(--brand-ink)]"
                                  />
                                  <Zap className="h-3.5 w-3.5 shrink-0 text-[var(--brand-a3)]" />
                                  <span>Cần gấp trong ngày</span>
                                </span>
                                <span className="shrink-0 rounded-full bg-[var(--brand-a4)] px-2 py-0.5 text-[11px] font-extrabold text-[var(--brand-ink)]">
                                  x
                                  {Number.isInteger(rushMultiplier)
                                    ? rushMultiplier
                                    : rushMultiplier.toFixed(1)}
                                </span>
                              </label>
                            ) : (
                              <div className="flex items-start gap-2 text-sm font-medium text-[var(--brand-a4)]">
                                <Zap className="mt-0.5 h-4 w-4 shrink-0 text-[var(--brand-a3)]" />
                                <span>
                                  Cần gấp trong ngày: x
                                  {Number.isInteger(rushMultiplier)
                                    ? rushMultiplier
                                    : rushMultiplier.toFixed(1)}{" "}
                                  giá
                                </span>
                              </div>
                            ))}
                        </div>
                      </div>

                      <div className="mt-6 pt-2">
                        {isFixed ? (
                          <Button
                            type="button"
                            onClick={() => handleAddToCart(service)}
                            className={cn(
                              "min-h-[48px] w-full rounded-2xl text-sm font-bold transition-all",
                              isJustAdded
                                ? "bg-emerald-400 text-[#070A1A] hover:bg-emerald-300"
                                : "bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a2)] text-white shadow-[0_8px_24px_-8px_var(--brand-glow)] hover:brightness-110",
                            )}
                          >
                            {isJustAdded ? (
                              <>
                                <Check className="h-4 w-4" />
                                <span>Đã thêm vào giỏ!</span>
                              </>
                            ) : (
                              <>
                                <ShoppingBag className="h-4 w-4" />
                                <span>Thêm vào giỏ hàng</span>
                              </>
                            )}
                          </Button>
                        ) : service.slug === "cad-3d" ? (
                          <div className="space-y-2">
                            <Link
                              href="/in-3d?service=print_3d"
                              className="inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a2)] px-4 text-sm font-bold text-white shadow-[0_8px_24px_-8px_var(--brand-glow)] transition-all hover:brightness-110"
                            >
                              <span>Đặt in 3D &amp; Tính giá tự động</span>
                              <ArrowRight className="h-4 w-4" />
                            </Link>
                            <Link
                              href="/in-3d?service=design_3d"
                              className="inline-flex min-h-[42px] w-full items-center justify-center gap-1.5 rounded-2xl border border-[var(--brand-line)] bg-[rgba(169,155,255,0.1)] px-4 text-xs font-bold text-[var(--brand-a4)] transition-all hover:border-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
                            >
                              <span>Yêu cầu thiết kế file 3D</span>
                            </Link>
                          </div>
                        ) : (
                          <Button
                            type="button"
                            onClick={() => handleSelectService(service.id, true)}
                            className="min-h-[48px] w-full rounded-2xl border border-[var(--brand-line)] bg-[rgba(169,155,255,0.12)] text-sm font-bold text-[var(--brand-a4)] transition-all hover:border-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
                          >
                            <span>Gửi yêu cầu báo giá</span>
                            <ArrowRight className="h-4 w-4" />
                          </Button>
                        )}
                      </div>
                    </TiltCard>
                  </ScrollReveal>
                );
              })}
            </div>
          )}

          {/* Ghi chú bảo hành */}
          <ScrollReveal delayMs={180}>
            <div className="glass-surface mt-8 flex flex-col gap-3 rounded-3xl p-5 sm:flex-row sm:items-center sm:justify-between sm:px-7 sm:py-5">
              <div className="flex items-center gap-3.5">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-[var(--brand-a2)] to-[var(--brand-a1)] text-white shadow-[0_8px_24px_-8px_var(--brand-glow)]">
                  <ShieldCheck className="h-5 w-5" />
                </span>
                <div>
                  <div className="text-sm font-bold text-white sm:text-base">
                    Chính sách bảo hành
                  </div>
                  <p className="text-sm text-[var(--brand-mu)]">
                    Bảo hành chỉnh sửa lại 1 lần trong vòng 24 giờ sau khi
                    giao, áp dụng cho mọi dịch vụ.
                  </p>
                </div>
              </div>
              <span className="inline-flex w-fit shrink-0 items-center rounded-full border border-[var(--brand-line)] bg-[rgba(201,193,255,0.14)] px-3.5 py-1 text-xs font-bold text-[var(--brand-a4)]">
                1 lần / 24h
              </span>
            </div>
          </ScrollReveal>
        </div>
      </section>

      {/* SECTION 4: FORM GỬI YÊU CẦU */}
      <section id="gui-yeu-cau" className="relative py-20 sm:py-28">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(650px circle at 50% 0%, rgba(124,108,255,0.24), transparent 68%)",
          }}
        />

        <div className="relative mx-auto max-w-4xl px-4 sm:px-6">
          <ScrollReveal>
            <div className="text-center">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--brand-a4)]">
                <Send className="h-3.5 w-3.5" />
                Báo giá &amp; Tư vấn riêng
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-[var(--brand-tx)] sm:text-5xl">
                Yêu cầu báo giá
              </h2>
              <p className="mx-auto mt-3 max-w-xl text-sm text-[var(--brand-mu)] sm:text-base">
                Dành riêng cho <strong>Poster</strong> và{" "}
                <strong>Bản vẽ CAD 3D</strong> (các gói Slide có giá sẵn vui
                lòng bấm <strong>Thêm vào giỏ hàng</strong> ở bảng giá phía trên).
              </p>
            </div>
          </ScrollReveal>

          <ScrollReveal delayMs={100}>
            <div className="glass-surface mt-10 rounded-[28px] p-6 shadow-[0_30px_70px_-30px_rgba(91,75,239,0.55)] sm:p-10">
              {showSuccessBanner && state.status === "success" && (
                <div
                  role="status"
                  className="mb-6 flex items-start gap-3 rounded-2xl border border-emerald-400/40 bg-emerald-500/15 p-4 text-emerald-100"
                >
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
                  <div className="text-sm leading-relaxed">
                    <div className="font-bold text-white">
                      Gửi yêu cầu thành công!
                    </div>
                    <p className="mt-0.5 text-emerald-100/90">
                      {state.message}
                    </p>
                  </div>
                </div>
              )}

              {state.status === "error" && state.message && (
                <div
                  role="alert"
                  className="mb-6 flex items-start gap-3 rounded-2xl border border-red-400/40 bg-red-500/15 p-4 text-red-100"
                >
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-300" />
                  <div className="text-sm leading-relaxed">
                    <div className="font-bold text-white">
                      Chưa thể gửi yêu cầu
                    </div>
                    <p className="mt-0.5 text-red-100/90">{state.message}</p>
                  </div>
                </div>
              )}

              <form ref={formRef} action={formAction} className="space-y-6">
                {/* Honeypot anti-bot field */}
                <div className="hidden" aria-hidden="true">
                  <label htmlFor="website">Website</label>
                  <input
                    id="website"
                    name="website"
                    type="text"
                    tabIndex={-1}
                    autoComplete="off"
                  />
                </div>

                <div className="grid gap-5 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label
                      htmlFor="customer_name"
                      className="text-sm font-semibold text-white"
                    >
                      Họ tên <span className="text-[var(--brand-a3)]">*</span>
                    </Label>
                    <Input
                      id="customer_name"
                      name="customer_name"
                      required
                      maxLength={100}
                      defaultValue={defaultCustomerName}
                      placeholder="Ví dụ: Nguyễn Minh Anh"
                      className="h-12 rounded-xl border-[var(--brand-line)] bg-white/[0.06] px-4 text-base text-white placeholder:text-[var(--brand-mu)]/60 focus-visible:ring-[var(--brand-a4)]"
                    />
                    {state.fieldErrors?.customer_name && (
                      <p className="text-xs font-medium text-red-300">
                        {state.fieldErrors.customer_name}
                      </p>
                    )}
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="contact"
                      className="text-sm font-semibold text-white"
                    >
                      Liên hệ (Zalo / Instagram / Email){" "}
                      <span className="text-[var(--brand-a3)]">*</span>
                    </Label>
                    <Input
                      id="contact"
                      name="contact"
                      required
                      maxLength={200}
                      defaultValue={defaultContact}
                      placeholder="SĐT Zalo, @instagram hoặc email"
                      className="h-12 rounded-xl border-[var(--brand-line)] bg-white/[0.06] px-4 text-base text-white placeholder:text-[var(--brand-mu)]/60 focus-visible:ring-[var(--brand-a4)]"
                    />
                    {state.fieldErrors?.contact && (
                      <p className="text-xs font-medium text-red-300">
                        {state.fieldErrors.contact}
                      </p>
                    )}
                  </div>
                </div>

                {/* Chọn dịch vụ */}
                <div className="space-y-2.5">
                  <Label
                    htmlFor="service_id"
                    className="text-sm font-semibold text-white"
                  >
                    Chọn dịch vụ{" "}
                    <span className="text-[var(--brand-a3)]">*</span>
                  </Label>
                  <select
                    id="service_id"
                    name="service_id"
                    value={selectedService?.id ?? ""}
                    onChange={(e) => handleSelectService(e.target.value, false)}
                    required
                    className="h-12 w-full rounded-xl border border-[var(--brand-line)] bg-[#110F33] px-4 text-base text-white focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]"
                  >
                    {formServices.map((svc) => (
                      <option
                        key={svc.id}
                        value={svc.id}
                        className="bg-[#0B0A24] text-white"
                      >
                        {svc.name} —{" "}
                        {svc.price_type === "fixed" && svc.price_vnd !== null
                          ? formatVnd(svc.price_vnd)
                          : svc.price_note || "Báo giá sau"}
                      </option>
                    ))}
                  </select>
                  {state.fieldErrors?.service_id && (
                    <p className="text-xs font-medium text-red-300">
                      {state.fieldErrors.service_id}
                    </p>
                  )}
                </div>

                {/* Add-ons của dịch vụ đã chọn */}
                {selectedService && selectedService.addons.length > 0 && (
                  <div className="space-y-3 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] p-4">
                    <div className="text-sm font-semibold text-white">
                      Tùy chọn thêm cho {selectedService.name}
                    </div>
                    <div className="space-y-2.5">
                      {selectedService.addons.map((addon) => {
                        const checked = selectedAddonIds.includes(addon.id);
                        return (
                          <label
                            key={addon.id}
                            htmlFor={`addon-${addon.id}`}
                            className="flex min-h-[44px] cursor-pointer items-center justify-between gap-3 rounded-xl border border-transparent bg-white/[0.03] px-3.5 py-2.5 transition-colors hover:border-[var(--brand-line)]"
                          >
                            <div className="flex items-center gap-3">
                              <Checkbox
                                id={`addon-${addon.id}`}
                                checked={checked}
                                onCheckedChange={() => toggleAddon(addon.id)}
                                className="h-5 w-5 border-[var(--brand-a3)] data-[state=checked]:bg-[var(--brand-a4)] data-[state=checked]:text-[var(--brand-ink)]"
                              />
                              {checked && (
                                <input
                                  type="hidden"
                                  name="addon_ids"
                                  value={addon.id}
                                />
                              )}
                              <span className="text-sm font-medium text-white">
                                {addon.name}
                              </span>
                            </div>
                            <span className="shrink-0 text-sm font-bold text-[var(--brand-a4)]">
                              +{formatVnd(addon.price_vnd)}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Cần gấp trong ngày (chỉ hiện khi dịch vụ cho phép & chưa tạm ngưng đơn gấp) */}
                {selectedService?.allows_rush && !rushOrdersPaused && (
                  <label
                    htmlFor="is_rush"
                    className="flex min-h-[48px] cursor-pointer items-center justify-between gap-3 rounded-2xl border border-[var(--brand-line)] bg-[rgba(169,155,255,0.08)] px-4 py-3 transition-colors hover:border-[var(--brand-a4)]/60"
                  >
                    <div className="flex items-center gap-3">
                      <Checkbox
                        id="is_rush"
                        checked={isRush}
                        onCheckedChange={(v) => setIsRush(v === true)}
                        className="h-5 w-5 border-[var(--brand-a3)] data-[state=checked]:bg-[var(--brand-a4)] data-[state=checked]:text-[var(--brand-ink)]"
                      />
                      <input
                        type="hidden"
                        name="is_rush"
                        value={isRush ? "true" : "false"}
                      />
                      <div>
                        <div className="flex items-center gap-1.5 text-sm font-semibold text-white">
                          <Zap className="h-4 w-4 text-[var(--brand-a4)]" />
                          <span>Cần gấp trong ngày</span>
                        </div>
                        <p className="text-xs text-[var(--brand-mu)]">
                          Ưu tiên xử lý hoàn thành ngay trong ngày
                        </p>
                      </div>
                    </div>
                    <span className="shrink-0 rounded-full bg-[var(--brand-a4)] px-2.5 py-1 text-xs font-extrabold text-[var(--brand-ink)]">
                      x
                      {Number.isInteger(Number(selectedService.rush_multiplier))
                        ? Number(selectedService.rush_multiplier)
                        : Number(selectedService.rush_multiplier).toFixed(1)}{" "}
                      giá
                    </span>
                  </label>
                )}

                {/* Mô tả yêu cầu & Hạn chót */}
                <div className="space-y-2">
                  <Label
                    htmlFor="details"
                    className="text-sm font-semibold text-white"
                  >
                    Mô tả yêu cầu{" "}
                    <span className="text-[var(--brand-a3)]">*</span>
                  </Label>
                  <textarea
                    id="details"
                    name="details"
                    required
                    minLength={5}
                    maxLength={5000}
                    rows={4}
                    placeholder="Chủ đề bài thuyết trình / poster / chi tiết CAD 3D, số lượng slide, phong cách mong muốn hoặc link tài liệu (Google Drive/Docs)..."
                    className="w-full rounded-xl border border-[var(--brand-line)] bg-white/[0.06] px-4 py-3 text-base text-white placeholder:text-[var(--brand-mu)]/60 focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]"
                  />
                  {state.fieldErrors?.details && (
                    <p className="text-xs font-medium text-red-300">
                      {state.fieldErrors.details}
                    </p>
                  )}
                </div>

                <div className="space-y-2">
                  <Label className="text-sm font-semibold text-white">
                    Đính kèm file tham khảo (không bắt buộc)
                  </Label>
                  <FileAttachmentPicker
                    files={quoteFiles}
                    onChange={setQuoteFiles}
                  />
                  <input
                    type="hidden"
                    name="attachment_urls"
                    value={JSON.stringify(quoteFiles)}
                  />
                </div>

                <div className="space-y-2">
                  <Label
                    htmlFor="deadline"
                    className="flex items-center gap-2 text-sm font-semibold text-white"
                  >
                    <Clock className="h-4 w-4 text-[var(--brand-a3)]" />
                    <span>Hạn chót mong muốn (không bắt buộc)</span>
                  </Label>
                  <Input
                    id="deadline"
                    name="deadline"
                    type="datetime-local"
                    className="h-12 rounded-xl border-[var(--brand-line)] bg-white/[0.06] px-4 text-base text-white [color-scheme:dark] focus-visible:ring-[var(--brand-a4)]"
                  />
                  {state.fieldErrors?.deadline && (
                    <p className="text-xs font-medium text-red-300">
                      {state.fieldErrors.deadline}
                    </p>
                  )}
                </div>

                {/* Giá tạm tính */}
                <div className="rounded-2xl border border-[var(--brand-a3)]/35 bg-gradient-to-r from-[rgba(91,75,239,0.22)] to-[rgba(169,155,255,0.12)] p-5">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-[var(--brand-tx)]">
                      Giá tạm tính
                    </span>
                    <span className="font-display text-2xl font-extrabold text-[var(--brand-a4)] sm:text-3xl">
                      {estimate.isQuote || estimate.totalVnd === null
                        ? "Sẽ báo giá sau"
                        : formatVnd(estimate.totalVnd)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-[var(--brand-mu)]">
                    Giá tạm tính, xác nhận sau khi nhận yêu cầu.
                  </p>
                </div>

                <Button
                  type="submit"
                  disabled={isPending || services.length === 0}
                  className="min-h-[52px] w-full rounded-2xl bg-[var(--brand-a4)] text-base font-extrabold text-[var(--brand-ink)] shadow-[0_14px_34px_-10px_var(--brand-a3)] transition-all hover:bg-white disabled:opacity-60"
                >
                  {isPending ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin" />
                      <span>Đang gửi yêu cầu...</span>
                    </>
                  ) : (
                    <>
                      <Send className="h-5 w-5" />
                      <span>Gửi yêu cầu ngay</span>
                    </>
                  )}
                </Button>

                <p className="text-center text-xs leading-relaxed text-[var(--brand-mu)]">
                  Báo giá, tiến độ và hoàn thành đơn sẽ được gửi qua email (
                  <span className="font-mono text-[var(--brand-a4)]">
                    3dslidestudio@gmail.com
                  </span>
                  ). Nếu không thấy mail, bạn nhớ kiểm tra thêm mục{" "}
                  <strong className="text-white">Thư rác (Spam)</strong> nhé!
                </p>
              </form>
            </div>
          </ScrollReveal>
        </div>
      </section>
    </>
  );
}
