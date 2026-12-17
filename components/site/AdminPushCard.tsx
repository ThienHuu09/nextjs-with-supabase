"use client";

import { useEffect, useState } from "react";
import {
  Bell,
  BellOff,
  BellRing,
  CheckCircle2,
  Download,
  Loader2,
  Smartphone,
} from "lucide-react";
import { Button } from "@/components/ui/button";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

function urlBase64ToUint8Array(base64String: string): Uint8Array<ArrayBuffer> {
  const padding = "=".repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding).replace(/-/g, "+").replace(/_/g, "/");
  const rawData = window.atob(base64);
  const buffer = new ArrayBuffer(rawData.length);
  const outputArray = new Uint8Array(buffer);
  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export function AdminPushCard() {
  const [supported, setSupported] = useState(false);
  const [configured, setConfigured] = useState(true);
  const [publicKey, setPublicKey] = useState<string | null>(null);
  const [deviceCount, setDeviceCount] = useState<number>(0);
  const [subscribed, setSubscribed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [testing, setTesting] = useState(false);
  const [installPrompt, setInstallPrompt] =
    useState<BeforeInstallPromptEvent | null>(null);
  const [isIos, setIsIos] = useState(false);
  const [isStandalone, setIsStandalone] = useState(false);
  const [notice, setNotice] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    const canPush =
      typeof window !== "undefined" &&
      "serviceWorker" in navigator &&
      "PushManager" in window &&
      "Notification" in window;
    setSupported(canPush);

    const ua = navigator.userAgent || "";
    setIsIos(/iPad|iPhone|iPod/.test(ua));
    setIsStandalone(
      window.matchMedia("(display-mode: standalone)").matches ||
        Boolean((navigator as unknown as { standalone?: boolean }).standalone),
    );

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setInstallPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener("beforeinstallprompt", onBeforeInstall);

    const init = async () => {
      try {
        const res = await fetch("/api/admin/push/subscribe", {
          cache: "no-store",
        });
        if (res.ok) {
          const data = (await res.json()) as {
            configured: boolean;
            publicKey: string | null;
            deviceCount: number;
          };
          setConfigured(data.configured);
          setPublicKey(data.publicKey);
          setDeviceCount(data.deviceCount);
        }
      } catch {
        // Ignore
      }

      if (canPush) {
        try {
          const reg = await navigator.serviceWorker.register("/sw.js");
          const existing = await reg.pushManager.getSubscription();
          setSubscribed(Boolean(existing));
        } catch {
          // Ignore SW registration failure in dev
        }
      }
    };

    void init();
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
    };
  }, []);

  const handleSubscribe = async () => {
    if (!supported) {
      setNotice({
        type: "error",
        text: "Trình duyệt này chưa hỗ trợ Web Push. Trên iPhone, hãy bấm Chia sẻ → Thêm vào Màn hình chính trước nhé!",
      });
      return;
    }
    if (!configured || !publicKey) {
      setNotice({
        type: "error",
        text: "Chưa cấu hình NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY trên Vercel.",
      });
      return;
    }

    setBusy(true);
    setNotice(null);
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setNotice({
          type: "error",
          text: "Bạn đã từ chối quyền thông báo. Hãy bật lại trong cài đặt trình duyệt.",
        });
        return;
      }

      const reg = await navigator.serviceWorker.register("/sw.js");
      await navigator.serviceWorker.ready;
      const sub = await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(publicKey),
      });

      const res = await fetch("/api/admin/push/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(sub.toJSON()),
      });

      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(data.error || "Không thể lưu thiết bị nhận thông báo.");
      }

      setSubscribed(true);
      setDeviceCount((c) => Math.max(1, c + 1));
      setNotice({
        type: "success",
        text: "Đã bật thông báo đẩy trên thiết bị này! Đơn mới, chuyển khoản & chat khách sẽ báo ngay (song song Discord).",
      });
    } catch (err: unknown) {
      setNotice({
        type: "error",
        text:
          err instanceof Error
            ? err.message
            : "Không thể bật thông báo đẩy. Vui lòng thử lại.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleUnsubscribe = async () => {
    setBusy(true);
    setNotice(null);
    try {
      const reg = await navigator.serviceWorker.getRegistration("/sw.js");
      const sub = await reg?.pushManager.getSubscription();
      if (sub) {
        const endpoint = sub.endpoint;
        await sub.unsubscribe();
        await fetch("/api/admin/push/subscribe", {
          method: "DELETE",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ endpoint }),
        });
      }
      setSubscribed(false);
      setDeviceCount((c) => Math.max(0, c - 1));
      setNotice({
        type: "success",
        text: "Đã tắt thông báo đẩy trên thiết bị này.",
      });
    } catch {
      setNotice({ type: "error", text: "Không thể tắt thông báo lúc này." });
    } finally {
      setBusy(false);
    }
  };

  const handleTestPush = async () => {
    setTesting(true);
    setNotice(null);
    try {
      const res = await fetch("/api/admin/push/test", { method: "POST" });
      const data = (await res.json()) as { ok?: boolean; message?: string };
      setNotice({
        type: data.ok ? "success" : "error",
        text: data.message || "Đã gửi thử thông báo.",
      });
    } catch {
      setNotice({ type: "error", text: "Không thể gửi thông báo thử." });
    } finally {
      setTesting(false);
    }
  };

  const handleInstallApp = async () => {
    if (!installPrompt) return;
    await installPrompt.prompt();
    const choice = await installPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setInstallPrompt(null);
    }
  };

  return (
    <div className="glass-surface mt-5 rounded-3xl border border-violet-400/30 bg-violet-500/[0.08] p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span className="grid h-10 w-10 shrink-0 place-items-center rounded-2xl border border-violet-400/40 bg-violet-500/20 text-[var(--brand-a4)]">
            {subscribed ? (
              <BellRing className="h-5 w-5 text-emerald-300" />
            ) : (
              <Smartphone className="h-5 w-5" />
            )}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-white">
              <span>App Admin &amp; Thông báo đẩy (PWA)</span>
              {subscribed ? (
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-[11px] font-bold text-emerald-200">
                  <CheckCircle2 className="h-3 w-3" />
                  Đang bật trên máy này
                </span>
              ) : (
                <span className="rounded-full border border-white/15 bg-white/5 px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-mu)]">
                  {deviceCount} thiết bị đang nhận
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[var(--brand-mu)]">
              Nhận thông báo đơn mới, báo chuyển khoản, yêu cầu 3D &amp; chat
              trực tiếp trên điện thoại/PC ngay cả khi tắt trình duyệt (chạy
              song song với Discord).
            </p>
            {isIos && !isStandalone && (
              <p className="mt-1 text-[11px] font-medium text-amber-200">
                Trên iPhone/iPad: bấm nút <strong>Chia sẻ (↑)</strong> →{" "}
                <strong>Thêm vào Màn hình chính</strong>, sau đó mở App vừa cài
                để bật thông báo đẩy.
              </p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {installPrompt && !isStandalone && (
            <Button
              type="button"
              variant="outline"
              onClick={() => void handleInstallApp()}
              className="h-10 rounded-xl border-[var(--brand-a4)]/45 bg-white/[0.06] px-3.5 text-xs font-bold text-white hover:bg-white/15"
            >
              <Download className="h-3.5 w-3.5 text-[var(--brand-a4)]" />
              <span>Cài làm App</span>
            </Button>
          )}

          {subscribed ? (
            <>
              <Button
                type="button"
                disabled={testing}
                onClick={() => void handleTestPush()}
                className="h-10 rounded-xl bg-[var(--brand-a4)] px-3.5 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
              >
                {testing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Bell className="h-3.5 w-3.5" />
                )}
                <span>Gửi thử</span>
              </Button>
              <Button
                type="button"
                variant="outline"
                disabled={busy}
                onClick={() => void handleUnsubscribe()}
                className="h-10 rounded-xl border-white/15 bg-white/5 px-3 text-xs font-bold text-[var(--brand-mu)] hover:text-white"
              >
                <BellOff className="h-3.5 w-3.5" />
                <span>Tắt máy này</span>
              </Button>
            </>
          ) : (
            <Button
              type="button"
              disabled={busy}
              onClick={() => void handleSubscribe()}
              className="h-10 rounded-xl bg-[var(--brand-a4)] px-4 text-xs font-extrabold text-[var(--brand-ink)] hover:bg-white"
            >
              {busy ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <BellRing className="h-3.5 w-3.5" />
              )}
              <span>Bật thông báo đẩy</span>
            </Button>
          )}
        </div>
      </div>

      {notice && (
        <div
          className={`mt-3 rounded-xl border px-3.5 py-2 text-xs font-semibold ${
            notice.type === "success"
              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
              : "border-red-400/40 bg-red-500/15 text-red-200"
          }`}
        >
          {notice.text}
        </div>
      )}

      <details className="mt-3 rounded-2xl border border-white/10 bg-black/20 px-3.5 py-2.5 text-xs text-[var(--brand-mu)]">
        <summary className="cursor-pointer font-bold text-white/90 hover:text-[var(--brand-a4)]">
          Hướng dẫn cài App Admin lên Điện thoại &amp; Máy tính (3 bước)
        </summary>
        <div className="mt-2 space-y-1.5 leading-relaxed">
          <p>
            <strong className="text-white">• Android (Chrome):</strong> Mở{" "}
            <span className="font-mono text-[var(--brand-a4)]">/admin</span> →
            bấm <strong>Cài làm App</strong> (hoặc dấu <strong>⋮</strong> góc
            trên phải → <strong>Cài đặt ứng dụng</strong>) → mở App vừa cài →
            bấm <strong>Bật thông báo đẩy</strong>.
          </p>
          <p>
            <strong className="text-white">• iPhone / iPad (Safari):</strong>{" "}
            Bắt buộc dùng <strong>Safari</strong> (không dùng Chrome/Zalo) → bấm
            nút <strong>Chia sẻ (↑)</strong> →{" "}
            <strong>Thêm vào Màn hình chính</strong> → mở icon{" "}
            <strong>3D&amp;Slide</strong> vừa tạo trên màn hình chính → bấm{" "}
            <strong>Bật thông báo đẩy</strong>.
          </p>
          <p>
            <strong className="text-white">• Máy tính (Chrome / Edge):</strong>{" "}
            Bấm biểu tượng <strong>Cài đặt (⊕)</strong> ngay cuối thanh địa chỉ
            URL (hoặc nút <strong>Cài làm App</strong> ở trên) → bấm{" "}
            <strong>Bật thông báo đẩy</strong> → bấm <strong>Gửi thử</strong>{" "}
            để kiểm tra!
          </p>
        </div>
      </details>
    </div>
  );
}
