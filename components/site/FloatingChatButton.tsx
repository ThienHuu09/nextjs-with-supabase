"use client";

import { useEffect, useRef, useState } from "react";
import {
  Bot,
  ExternalLink,
  Headphones,
  MessageCircle,
  Phone,
  Send,
  X,
} from "lucide-react";
import { sendSupportQuestionAction } from "@/app/actions";
import { useDeviceType } from "@/lib/hooks/useDeviceType";
import { cn } from "@/lib/utils";
import { useCart } from "./CartProvider";

interface ChatMessage {
  id: string;
  sender: "bot" | "user" | "admin";
  senderName?: string | null;
  text: string;
}

const CHAT_SESSION_KEY = "studio_chat_session_v1";

interface QuickFaq {
  id: string;
  label: string;
  answer: string;
}

const QUICK_FAQS: QuickFaq[] = [
  {
    id: "format",
    label: "Giao file gì? Có tự sửa được không?",
    answer:
      "Gói Sinh viên & Gói Phở sáng bàn giao file Canva hoặc PowerPoint (.pptx) để bạn tự sửa chữ/ảnh thoải mái. Gói Sinh viên RMIT bàn giao link Slide HTML tương tác cao cấp; Bản vẽ CAD 3D bàn giao link Onshape kèm file STEP/STL.",
  },
  {
    id: "time",
    label: "Làm mất bao lâu? Có làm gấp không?",
    answer:
      "Đơn thường hoàn thành trong 24–48 giờ tùy độ dài bài. Nếu cần gấp trong ngày, bạn tick \"Cần gấp trong ngày (x2 giá)\" ngay trên thẻ gói để nhóm ưu tiên làm ngay.",
  },
  {
    id: "warranty",
    label: "Chính sách bảo hành chỉnh sửa?",
    answer:
      "Mọi dịch vụ đều được bảo hành chỉnh sửa miễn phí 1 lần trong vòng 24 giờ sau khi nhóm giao bài (chỉnh bố cục, màu sắc, lỗi chính tả hoặc bổ sung ý nhỏ).",
  },
  {
    id: "tracking",
    label: "Chuyển khoản xong nhận bài ở đâu?",
    answer:
      "Sau khi quét QR và bấm \"Tôi đã chuyển khoản xong\", bạn lưu lại link theo dõi đơn (hoặc mở mục \"Đơn hàng\" trên menu) để xem timeline tiến độ trực tiếp và bấm tải file ngay khi xong.",
  },
  {
    id: "quote",
    label: "Đặt Poster hoặc CAD 3D thế nào?",
    answer:
      "Poster và Bản vẽ CAD 3D tính giá theo độ phức tạp. Bạn chỉ cần điền mô tả ở mục \"Yêu cầu báo giá\" trên trang chủ, nhóm sẽ xem và báo giá sớm nhất qua liên hệ bạn để lại.",
  },
];

const TECH_CONTACTS = [
  {
    name: "Kỹ thuật Hữu (Facebook)",
    sub: "Nhắn trực tiếp Facebook Hữu",
    href: "https://www.facebook.com/share/1DJdKJ1GDo/",
    badge: "FB",
    color: "border-blue-400/35 bg-blue-500/20 text-blue-200",
  },
  {
    name: "Kỹ thuật Cường (Facebook)",
    sub: "Nhắn trực tiếp Facebook Cường",
    href: "https://www.facebook.com/share/1Eb4R3oAi6/",
    badge: "FB",
    color: "border-indigo-400/35 bg-indigo-500/20 text-indigo-200",
  },
];

function matchFaqReply(rawInput: string): string | null {
  const q = rawInput.toLowerCase();

  if (
    q.includes("file") ||
    q.includes("pptx") ||
    q.includes("powerpoint") ||
    q.includes("canva") ||
    q.includes("html") ||
    q.includes("onshape") ||
    q.includes("định dạng") ||
    q.includes("tự sửa")
  ) {
    return QUICK_FAQS[0].answer;
  }

  if (
    q.includes("bao lâu") ||
    q.includes("mấy ngày") ||
    q.includes("gấp") ||
    q.includes("thời gian") ||
    q.includes("kịp") ||
    q.includes("deadline")
  ) {
    return QUICK_FAQS[1].answer;
  }

  if (
    q.includes("bảo hành") ||
    q.includes("chỉnh sửa") ||
    q.includes("sửa lại") ||
    q.includes("miễn phí")
  ) {
    return QUICK_FAQS[2].answer;
  }

  if (
    q.includes("thanh toán") ||
    q.includes("chuyển khoản") ||
    q.includes("nhận bài") ||
    q.includes("tiến độ") ||
    q.includes("tải bài") ||
    q.includes("qr")
  ) {
    return QUICK_FAQS[3].answer;
  }

  if (
    q.includes("poster") ||
    q.includes("cad") ||
    q.includes("3d") ||
    q.includes("báo giá")
  ) {
    return QUICK_FAQS[4].answer;
  }

  if (q.includes("giá") || q.includes("bao nhiêu") || q.includes("gói")) {
    return "Nhóm hiện có 3 gói Slide giá cố định: Gói Sinh viên (30.000đ), Gói Phở sáng (50.000đ), Gói Sinh viên RMIT (100.000đ), cộng thêm Poster & Bản vẽ CAD 3D báo giá theo yêu cầu. Bạn xem chi tiết ở mục Dịch vụ & Giá nhé!";
  }

  return null;
}

export function FloatingChatButton() {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"bot" | "contact">("bot");
  const [input, setInput] = useState("");
  const [sessionId, setSessionId] = useState<string>("");
  const [liveMessages, setLiveMessages] = useState<ChatMessage[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      sender: "bot",
      text: "Chào bạn! Mình là trợ lý 3D&Slide Studio. Chọn nhanh câu hỏi bên dưới hoặc gõ thắc mắc của bạn nhé!",
    },
  ]);

  const listEndRef = useRef<HTMLDivElement>(null);
  const { isMobile } = useDeviceType();
  const { isOpen: cartOpen, itemCount, activePayment } = useCart();

  // Initialize persistent sessionId in localStorage for 2-way admin replies
  useEffect(() => {
    try {
      let sid = window.localStorage.getItem(CHAT_SESSION_KEY);
      if (!sid || sid.length < 8) {
        sid = `chat-${crypto.randomUUID().slice(0, 12)}`;
        window.localStorage.setItem(CHAT_SESSION_KEY, sid);
      }
      setSessionId(sid);
    } catch {
      setSessionId(`chat-${Date.now()}`);
    }
  }, []);

  // Poll Admin replies every 10s while Chatbot tab is open
  useEffect(() => {
    if (!open || tab !== "bot" || !sessionId) return;
    let cancelled = false;

    const loadReplies = async () => {
      try {
        const res = await fetch(
          `/api/chat?sessionId=${encodeURIComponent(sessionId)}`,
          { cache: "no-store" },
        );
        if (!res.ok) return;
        const data = (await res.json()) as {
          messages?: Array<{
            id: string;
            sender: "customer" | "admin";
            sender_name: string | null;
            message: string;
          }>;
        };
        if (!cancelled && Array.isArray(data.messages)) {
          setLiveMessages(
            data.messages.map((m) => ({
              id: `db-${m.id}`,
              sender: m.sender === "admin" ? "admin" : "user",
              senderName: m.sender_name,
              text: m.message,
            })),
          );
        }
      } catch {
        // Retry on next tick
      }
    };

    loadReplies();
    const interval = window.setInterval(loadReplies, 10000);
    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [open, tab, sessionId]);

  useEffect(() => {
    if (open && tab === "bot") {
      listEndRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, liveMessages, open, tab]);

  // Hide while CartDrawer is open so it never overlaps modal controls
  if (cartOpen) return null;

  const hasMobileStickyCart =
    isMobile && (itemCount > 0 || Boolean(activePayment));

  const handleQuickFaq = (faq: QuickFaq) => {
    setMessages((prev) => [
      ...prev,
      { id: `u-${Date.now()}`, sender: "user", text: faq.label },
      { id: `b-${Date.now() + 1}`, sender: "bot", text: faq.answer },
    ]);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const text = input.trim();
    if (!text) return;

    setInput("");
    const matched = matchFaqReply(text);

    if (matched) {
      setMessages((prev) => [
        ...prev,
        { id: `u-${Date.now()}`, sender: "user", text },
        { id: `b-${Date.now() + 1}`, sender: "bot", text: matched },
      ]);
      return;
    }

    // Outside if-else rules: save to Supabase support_messages + forward to Discord so Admin can reply directly in /admin
    const activeSid = sessionId || `chat-${Date.now()}`;
    setMessages((prev) => [
      ...prev,
      {
        id: `b-${Date.now() + 1}`,
        sender: "bot",
        text: "Câu hỏi của bạn đã được gửi trực tiếp tới trang Admin! Câu trả lời của Admin sẽ hiện ngay tại khung chat này (tự cập nhật mỗi 10 giây).",
      },
    ]);

    await sendSupportQuestionAction({ sessionId: activeSid, question: text });
    setLiveMessages((prev) => [
      ...prev,
      { id: `local-${Date.now()}`, sender: "user", text },
    ]);
  };

  return (
    <div
      className={cn(
        "fixed right-4 z-30 flex flex-col items-end gap-2.5 transition-[bottom] duration-200 sm:right-6",
        hasMobileStickyCart ? "bottom-24" : "bottom-5",
      )}
    >
      {open && (
        <div
          role="dialog"
          aria-label="Chatbot tư vấn và liên hệ kỹ thuật"
          className="flex w-[335px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-3xl border border-[var(--brand-line)] bg-[#0B0A24]/95 shadow-[0_24px_60px_-14px_rgba(7,6,26,0.95)] backdrop-blur-xl"
        >
          {/* Header */}
          <div className="flex items-center justify-between gap-2 border-b border-[var(--brand-line)] px-4 py-3.5">
            <div className="flex items-center gap-2.5">
              <span className="grid h-8 w-8 place-items-center rounded-xl bg-gradient-to-br from-[var(--brand-a1)] to-[var(--brand-a3)] text-white">
                <Bot className="h-4 w-4" />
              </span>
              <div>
                <div className="font-display text-sm font-extrabold text-white">
                  Hỗ trợ 3D&amp;Slide Studio
                </div>
                <p className="text-[11px] text-emerald-300">
                  ● Trả lời tự động &amp; Kỹ thuật
                </p>
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng khung hỗ trợ"
              onClick={() => setOpen(false)}
              className="grid h-8 w-8 place-items-center rounded-full bg-white/5 text-[var(--brand-mu)] hover:bg-white/10 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* 2 Tabs: Chatbot | Liên hệ kỹ thuật */}
          <div className="grid grid-cols-2 gap-1 border-b border-[var(--brand-line)] bg-white/[0.03] p-1.5">
            <button
              type="button"
              onClick={() => setTab("bot")}
              className={cn(
                "flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors",
                tab === "bot"
                  ? "bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                  : "text-[var(--brand-mu)] hover:text-white",
              )}
            >
              <Bot className="h-3.5 w-3.5" />
              <span>Chatbot hỏi đáp</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("contact")}
              className={cn(
                "flex min-h-[36px] items-center justify-center gap-1.5 rounded-xl text-xs font-bold transition-colors",
                tab === "contact"
                  ? "bg-[var(--brand-a4)] text-[var(--brand-ink)]"
                  : "text-[var(--brand-mu)] hover:text-white",
              )}
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>Liên hệ kỹ thuật</span>
            </button>
          </div>

          {tab === "bot" ? (
            <>
              {/* Messages */}
              <div className="max-h-64 space-y-2.5 overflow-y-auto px-3.5 py-3 text-xs">
                {[...messages, ...liveMessages].map((msg) => (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex",
                      msg.sender === "user" ? "justify-end" : "justify-start",
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[86%] rounded-2xl px-3.5 py-2.5 leading-relaxed",
                        msg.sender === "user"
                          ? "rounded-br-sm bg-[var(--brand-a1)] text-white"
                          : msg.sender === "admin"
                            ? "rounded-bl-sm border border-emerald-400/40 bg-emerald-500/15 text-emerald-100"
                            : "rounded-bl-sm border border-[var(--brand-line)] bg-white/[0.06] text-[var(--brand-tx)]",
                      )}
                    >
                      {msg.sender === "admin" && (
                        <div className="mb-0.5 text-[10px] font-bold text-emerald-300">
                          Admin ({msg.senderName || "3D&Slide Studio"})
                        </div>
                      )}
                      {msg.text}
                    </div>
                  </div>
                ))}
                <div ref={listEndRef} />
              </div>

              {/* Quick FAQ Suggestion Pills */}
              <div className="border-t border-[var(--brand-line)] bg-white/[0.02] px-3 py-2.5">
                <div className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[var(--brand-mu)]">
                  Câu hỏi gợi ý:
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_FAQS.map((faq) => (
                    <button
                      key={faq.id}
                      type="button"
                      onClick={() => handleQuickFaq(faq)}
                      className="rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-2.5 py-1 text-left text-[11px] font-medium text-[var(--brand-a4)] transition-colors hover:border-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
                    >
                      {faq.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Free-text input */}
              <form
                onSubmit={handleSend}
                className="flex items-center gap-2 border-t border-[var(--brand-line)] p-2.5"
              >
                <input
                  type="text"
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder="Nhập câu hỏi của bạn..."
                  className="h-10 flex-1 rounded-xl border border-[var(--brand-line)] bg-white/[0.06] px-3 text-xs text-white placeholder:text-[var(--brand-mu)]/60 focus:outline-none focus:ring-1 focus:ring-[var(--brand-a4)]"
                />
                <button
                  type="submit"
                  aria-label="Gửi câu hỏi"
                  className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[var(--brand-a4)] text-[var(--brand-ink)] hover:bg-white"
                >
                  <Send className="h-4 w-4" />
                </button>
              </form>
            </>
          ) : (
            /* Contact Tech Tab */
            <div className="space-y-2.5 p-4">
              <div className="rounded-2xl border border-emerald-400/30 bg-emerald-500/10 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl border border-emerald-400/35 bg-emerald-500/20 text-emerald-300">
                      <Phone className="h-4 w-4" />
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">
                        Số điện thoại kỹ thuật
                      </div>
                      <a
                        href="tel:0862345510"
                        className="font-mono text-sm font-extrabold text-emerald-300 hover:underline"
                      >
                        0862 345 510
                      </a>
                    </div>
                  </div>
                </div>
              </div>

              {TECH_CONTACTS.map((c) => (
                <a
                  key={c.name}
                  href={c.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex min-h-[52px] items-center justify-between gap-2.5 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] px-3.5 py-2.5 transition-colors hover:border-[var(--brand-a4)]/60 hover:bg-white/[0.09]"
                >
                  <div className="flex items-center gap-2.5">
                    <span
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-xl border text-xs font-extrabold",
                        c.color,
                      )}
                    >
                      {c.badge}
                    </span>
                    <div>
                      <div className="text-xs font-bold text-white">
                        {c.name}
                      </div>
                      <div className="text-[11px] text-[var(--brand-mu)]">
                        {c.sub}
                      </div>
                    </div>
                  </div>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-[var(--brand-mu)]" />
                </a>
              ))}
            </div>
          )}
        </div>
      )}

      <button
        type="button"
        aria-expanded={open}
        aria-label={open ? "Đóng trợ lý tư vấn" : "Mở chatbot tư vấn & liên hệ"}
        onClick={() => setOpen((prev) => !prev)}
        className="inline-flex h-12 items-center gap-2 rounded-full border border-[var(--brand-a4)]/50 bg-gradient-to-r from-[var(--brand-a1)] to-[var(--brand-a2)] px-4 text-sm font-bold text-white shadow-[0_12px_32px_-8px_var(--brand-glow)] transition-transform hover:-translate-y-0.5 hover:brightness-110"
      >
        {open ? (
          <X className="h-5 w-5" />
        ) : (
          <MessageCircle className="h-5 w-5" />
        )}
        <span className="hidden sm:inline">
          {open ? "Đóng" : "Tư vấn & Liên hệ"}
        </span>
      </button>
    </div>
  );
}
