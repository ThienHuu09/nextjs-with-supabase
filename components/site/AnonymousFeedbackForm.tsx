"use client";

import { useState, type FormEvent } from "react";
import { createAnonymousClient } from "@/lib/supabase/anonymous";
import { Button } from "@/components/ui/button";

export function AnonymousFeedbackForm() {
  const [feedback, setFeedback] = useState("");
  const [honeypot, setHoneypot] = useState("");
  const [message, setMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (honeypot) {
      setIsSuccess(true);
      setMessage("Cảm ơn bạn đã gửi góp ý.");
      setFeedback("");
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
      setMessage("Cảm ơn bạn. Góp ý đã được gửi ẩn danh.");
    } catch {
      setMessage("Chưa gửi được góp ý. Vui lòng thử lại sau.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <form onSubmit={submit} className="w-full max-w-xl space-y-3 text-left">
      <label htmlFor="anonymous-feedback" className="block font-semibold text-white">
        Góp ý phát triển 3D&amp;Slide Studio
      </label>
      <p className="text-xs leading-relaxed text-[var(--brand-mu)]">
        Không cần đăng nhập và không hỏi tên, email hay tài khoản. Vui lòng đừng
        ghi thông tin cá nhân vào nội dung. Hệ thống không gắn góp ý với hồ sơ
        người dùng; nhà cung cấp hạ tầng vẫn có thể lưu nhật ký kỹ thuật.
      </p>
      <textarea
        id="anonymous-feedback"
        value={feedback}
        onChange={(event) => setFeedback(event.target.value)}
        maxLength={2000}
        minLength={10}
        required
        rows={4}
        placeholder="Bạn muốn chúng mình cải thiện hoặc phát triển thêm điều gì?"
        className="w-full rounded-2xl border border-[var(--brand-line)] bg-white/[0.06] px-4 py-3 text-sm text-white placeholder:text-[var(--brand-mu)]/70 focus:outline-none focus:ring-2 focus:ring-[var(--brand-a4)]"
      />
      <div aria-hidden="true" className="hidden">
        <label htmlFor="feedback-website">Website</label>
        <input
          id="feedback-website"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(event) => setHoneypot(event.target.value)}
        />
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" variant="outline" disabled={isSubmitting}>
          {isSubmitting ? "Đang gửi..." : "Gửi góp ý ẩn danh"}
        </Button>
        {message && (
          <p role={isSuccess ? "status" : "alert"} className="text-sm text-[var(--brand-tx)]">
            {message}
          </p>
        )}
      </div>
    </form>
  );
}
