"use client";

import { useState, type FormEvent } from "react";
import { CheckCircle2, Lock, Send } from "lucide-react";
import { createAnonymousClient } from "@/lib/supabase/anonymous";
import { Button } from "@/components/ui/button";

export function AnonymousFeedbackForm({
  idPrefix = "footer",
  compact = false,
  onSuccess,
}: {
  idPrefix?: string;
  compact?: boolean;
  onSuccess?: () => void;
}) {
  const [feedback, setFeedback] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const textareaId = `${idPrefix}-anonymous-feedback`;
  const honeypotId = `${idPrefix}-feedback-website`;

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (honeypot) {
      setIsSuccess(true);
      setMessage("Cảm ơn bạn đã gửi góp ý.");
      setFeedback("");
      onSuccess?.();
      return;
    }

    const value = feedback.trim();
    if (value.length < 10 || value.length > 2000) {
      setIsSuccess(false);
      setMessage("Góp ý cần có từ 10 đến 2.000 ký tự.");
      return;
    }

    setIsSubmitting(true);
    setMessage(null);
    setIsSuccess(false);
    try {
      const supabase = createAnonymousClient();
      const { error } = await supabase
        .from("anonymous_feedback")
        .insert({ feedback: value });
      if (error) throw error;
      setFeedback("");
      setIsSuccess(true);
      setMessage("Cảm ơn bạn. Góp ý đã được gửi ẩn danh thành công.");
      onSuccess?.();
    } catch {
      setMessage("Chưa gửi được góp ý. Vui lòng thử lại sau.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={submit}
      className={compact ? "w-full space-y-3.5 text-left" : "w-full max-w-xl space-y-3 text-left"}
    >
      {!compact && (
        <label htmlFor={textareaId} className="block font-semibold text-white">
          Góp ý phát triển 3D&amp;Slide Studio
        </label>
      )}

      <div className="flex items-start gap-2.5 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] px-3.5 py-2.5 text-xs leading-relaxed text-[var(--brand-mu)]">
        <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--brand-a4)]" />
        <p>
          Không cần đăng nhập và không lưu tên, email hay tài khoản. Vui lòng
          không ghi thông tin cá nhân vào nội dung góp ý.
        </p>
      </div>

      <div className="space-y-1.5">
        <textarea
          id={textareaId}
          value={feedback}
          onChange={(event) => {
            setFeedback(event.target.value);
            if (isSuccess) setIsSuccess(false);
          }}
          maxLength={2000}
          minLength={10}
          required
          rows={compact ? 5 : 4}
          placeholder="Bạn muốn chúng mình cải thiện giao diện, tốc độ làm bài hay bổ sung tính năng gì?"
          className="w-full resize-none rounded-2xl border border-[var(--brand-line)] bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-[var(--brand-mu)]/70 focus:border-[var(--brand-a4)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]/60"
        />
        <div className="flex items-center justify-between text-[11px] text-[var(--brand-mu)]">
          <span>Tối thiểu 10 ký tự</span>
          <span
            className={
              feedback.trim().length > 0 && feedback.trim().length < 10
                ? "text-amber-300"
                : "text-[var(--brand-mu)]"
            }
          >
            {feedback.length}/2.000
          </span>
        </div>
      </div>

      <div aria-hidden="true" className="hidden">
        <label htmlFor={honeypotId}>Website</label>
        <input
          id={honeypotId}
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>

      {message && (
        <div
          role={isSuccess ? "status" : "alert"}
          className={
            isSuccess
              ? "flex items-center gap-2 rounded-xl border border-emerald-400/35 bg-emerald-500/15 px-3.5 py-2.5 text-sm text-emerald-100"
              : "rounded-xl border border-red-400/35 bg-red-500/15 px-3.5 py-2.5 text-sm text-red-100"
          }
        >
          {isSuccess && <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-300" />}
          <span>{message}</span>
        </div>
      )}

      <div className="flex items-center justify-end gap-3 pt-1">
        <Button
          type="submit"
          disabled={isSubmitting}
          className="min-h-[44px] w-full rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-bold text-[var(--brand-ink)] shadow-[0_10px_26px_-10px_var(--brand-a3)] transition-all hover:bg-white sm:w-auto"
        >
          <Send className="h-4 w-4" />
          <span>{isSubmitting ? "Đang gửi..." : "Gửi góp ý ẩn danh"}</span>
        </Button>
      </div>
    </form>
  );
}
