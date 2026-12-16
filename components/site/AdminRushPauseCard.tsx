"use client";

import { useEffect, useState, useTransition } from "react";
import { Loader2, Zap, ZapOff } from "lucide-react";
import { toggleRushOrdersPausedAction } from "@/app/actions";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function AdminRushPauseCard({
  initialPaused,
  initialMessage,
}: {
  initialPaused: boolean;
  initialMessage: string | null;
}) {
  const [paused, setPaused] = useState(initialPaused);
  const [msgDraft, setMsgDraft] = useState(initialMessage ?? "");
  const [feedback, setFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setPaused(initialPaused);
    setMsgDraft(initialMessage ?? "");
  }, [initialPaused, initialMessage]);

  const handleToggle = (nextPaused: boolean) => {
    setFeedback(null);
    startTransition(async () => {
      const res = await toggleRushOrdersPausedAction({
        paused: nextPaused,
        message: msgDraft,
      });
      if (!res.ok) {
        setFeedback({ type: "error", text: res.message });
        return;
      }
      setPaused(Boolean(res.rushOrdersPaused));
      setFeedback({ type: "success", text: res.message });
    });
  };

  return (
    <div
      className={cn(
        "mt-4 rounded-3xl border p-4 transition-colors sm:p-5",
        paused
          ? "border-amber-400/45 bg-amber-500/12"
          : "border-[var(--brand-line)] bg-white/[0.03]",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <span
            className={cn(
              "mt-0.5 grid h-10 w-10 shrink-0 place-items-center rounded-2xl border",
              paused
                ? "border-amber-400/50 bg-amber-500/20 text-amber-300"
                : "border-[var(--brand-a3)]/40 bg-[var(--brand-a1)]/20 text-[var(--brand-a4)]",
            )}
          >
            {paused ? (
              <ZapOff className="h-5 w-5" />
            ) : (
              <Zap className="h-5 w-5" />
            )}
          </span>
          <div>
            <div className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-white">
              <span>Lịch nhận đơn gấp (x2 trong ngày):</span>
              {paused ? (
                <span className="rounded-full border border-amber-400/50 bg-amber-500/25 px-2.5 py-0.5 text-xs font-extrabold text-amber-200">
                  Đang tạm tắt
                </span>
              ) : (
                <span className="rounded-full border border-emerald-400/40 bg-emerald-500/20 px-2.5 py-0.5 text-xs font-extrabold text-emerald-200">
                  Đang mở bình thường
                </span>
              )}
            </div>
            <p className="mt-0.5 text-xs text-[var(--brand-mu)]">
              Bật khi nhóm đang bận thi cử hoặc quá tải để tạm ẩn tùy chọn Cần
              gấp trong ngày.
            </p>
          </div>
        </div>

        <Button
          type="button"
          disabled={isPending}
          onClick={() => handleToggle(!paused)}
          className={cn(
            "min-h-[40px] gap-2 rounded-2xl px-4 text-xs font-extrabold sm:text-sm",
            paused
              ? "bg-emerald-400 text-[#070A1A] hover:bg-emerald-300"
              : "bg-amber-400 text-[#070A1A] hover:bg-amber-300",
          )}
        >
          {isPending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : paused ? (
            <Zap className="h-4 w-4" />
          ) : (
            <ZapOff className="h-4 w-4" />
          )}
          <span>
            {paused ? "Mở lại nhận đơn gấp" : "Tạm tắt nhận đơn gấp hôm nay"}
          </span>
        </Button>
      </div>

      <div className="mt-3 flex flex-col gap-2 sm:flex-row sm:items-center">
        <Input
          type="text"
          maxLength={300}
          value={msgDraft}
          onChange={(e) => setMsgDraft(e.target.value)}
          placeholder="Lý do hiện cho khách (VD: Nhóm đang ôn thi giữa kỳ, tạm ngưng đơn gấp hôm nay...)"
          className="h-9 flex-1 rounded-xl border-[var(--brand-line)] bg-black/25 text-xs text-white placeholder:text-[var(--brand-mu)]/60"
        />
        {paused && (
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => handleToggle(true)}
            className="h-9 shrink-0 rounded-xl border-amber-400/40 bg-amber-500/15 px-3 text-xs font-bold text-amber-100 hover:bg-amber-500/25"
          >
            Lưu lời nhắn
          </Button>
        )}
      </div>

      {feedback && (
        <p
          role={feedback.type === "success" ? "status" : "alert"}
          className={cn(
            "mt-2 text-xs font-semibold",
            feedback.type === "success" ? "text-emerald-300" : "text-red-300",
          )}
        >
          {feedback.text}
        </p>
      )}
    </div>
  );
}
