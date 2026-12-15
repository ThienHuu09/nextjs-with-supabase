"use client";

import { useState } from "react";
import { ChevronDown, HelpCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollReveal } from "./Effects";

interface FaqItem {
  question: string;
  answer: string;
}

const FAQ_ITEMS: FaqItem[] = [
  {
    question: "Nhóm bàn giao file định dạng gì? Có tự chỉnh sửa lại được không?",
    answer:
      "Gói Sinh viên và Gói Phở sáng bàn giao file Canva hoặc PowerPoint (.pptx) để bạn tự sửa chữ/ảnh thoải mái. Gói Sinh viên RMIT bàn giao link Slide HTML tương tác cao cấp; Bản vẽ CAD 3D bàn giao link Onshape kèm file STEP/STL.",
  },
  {
    question: "Thời gian hoàn thành mất bao lâu? Cần gấp trong ngày được không?",
    answer:
      "Đơn thông thường hoàn thành trong 24–48 giờ tùy độ dài bài. Nếu bạn cần gấp trong ngày, chỉ cần tick chọn \"Cần gấp trong ngày (x2 giá)\" ngay trên thẻ gói để nhóm ưu tiên xử lý trước.",
  },
  {
    question: "Chính sách bảo hành chỉnh sửa sau khi giao như thế nào?",
    answer:
      "Mọi dịch vụ đều được bảo hành chỉnh sửa lại miễn phí 1 lần trong vòng 24 giờ sau khi nhóm giao bài (chỉnh bố cục, màu sắc, lỗi chính tả hoặc bổ sung ý nhỏ).",
  },
  {
    question: "Chuyển khoản xong thì mình theo dõi tiến độ và nhận bài ở đâu?",
    answer:
      "Sau khi quét QR VPBank và bấm \"Tôi đã chuyển khoản xong\", nhóm sẽ kiểm tra và xác nhận đơn. Bạn chỉ cần mở mục \"Đơn hàng\" trên thanh menu để xem tiến độ (Thanh toán → Đang thiết kế → Nhận bài làm) và bấm nút tải bài trực tiếp.",
  },
  {
    question: "Muốn đặt Poster hoặc Bản vẽ CAD 3D thì tính giá thế nào?",
    answer:
      "Vì Poster và Bản vẽ CAD 3D tùy thuộc vào độ phức tạp và số chi tiết, bạn hãy gửi mô tả ở form \"Yêu cầu báo giá\" ngay phía trên. Nhóm sẽ xem và báo giá cụ thể qua Zalo, Instagram hoặc Email trong thời gian sớm nhất.",
  },
];

export function FaqSection() {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  return (
    <section id="hoi-dap" className="relative py-16 sm:py-24">
      <div className="relative mx-auto max-w-4xl px-4 sm:px-6">
        <ScrollReveal>
          <div className="text-center">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--brand-a4)]">
              <HelpCircle className="h-3.5 w-3.5" />
              Giải đáp nhanh
            </span>
            <h2 className="mt-3 font-display text-3xl font-extrabold text-[var(--brand-tx)] sm:text-4xl">
              Câu hỏi thường gặp
            </h2>
            <p className="mx-auto mt-2.5 max-w-xl text-sm text-[var(--brand-mu)] sm:text-base">
              Những câu hỏi khách hay thắc mắc trước khi đặt bài — cần tư vấn
              riêng bạn bấm nút nhắn tin ở góc dưới nhé.
            </p>
          </div>
        </ScrollReveal>

        <ScrollReveal delayMs={80}>
          <div className="mt-8 space-y-3">
            {FAQ_ITEMS.map((item, idx) => {
              const isOpen = openIndex === idx;
              return (
                <div
                  key={item.question}
                  className="glass-surface overflow-hidden rounded-2xl transition-colors hover:border-[var(--brand-a4)]/45"
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenIndex(isOpen ? null : idx)}
                    className="flex min-h-[54px] w-full items-center justify-between gap-3 px-5 py-4 text-left text-sm font-bold text-white sm:text-base"
                  >
                    <span>{item.question}</span>
                    <ChevronDown
                      className={cn(
                        "h-4 w-4 shrink-0 text-[var(--brand-a4)] transition-transform duration-300",
                        isOpen && "rotate-180",
                      )}
                    />
                  </button>

                  <div
                    className={cn(
                      "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                      isOpen
                        ? "grid-rows-[1fr] opacity-100"
                        : "grid-rows-[0fr] opacity-0",
                    )}
                  >
                    <div className="overflow-hidden">
                      <p className="border-t border-[var(--brand-line)] px-5 pb-4 pt-3 text-sm leading-relaxed text-[var(--brand-mu)]">
                        {item.answer}
                      </p>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollReveal>
      </div>
    </section>
  );
}
