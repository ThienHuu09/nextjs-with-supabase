import { Sparkles } from "lucide-react";
import type { MemberWithPortfolio } from "@/lib/types";
import { ScrollReveal } from "./Effects";
import { MemberCard } from "./MemberCard";

export function MembersSection({
  members,
}: {
  members: MemberWithPortfolio[];
}) {
  return (
    <section id="thanh-vien" className="relative py-20 sm:py-28">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            "radial-gradient(720px circle at 92% 8%, rgba(91,75,239,0.2), transparent 62%)",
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
                <Sparkles className="h-3.5 w-3.5" />
                Đội ngũ thực hiện
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-[var(--brand-tx)] sm:text-5xl">
                Thành viên
              </h2>
            </div>
            <p className="max-w-md text-sm text-[var(--brand-mu)] sm:text-base">
              Ba sinh viên với thế mạnh AI, Robotics, Truyền thông và Thiết kế.
              Lật thẻ hoặc bấm mở rộng để xem chi tiết giới thiệu và thành tích.
            </p>
          </div>
        </ScrollReveal>

        {members.length === 0 ? (
          <div className="glass-surface mt-10 rounded-3xl p-8 text-center text-sm text-[var(--brand-mu)]">
            Chưa có thông tin thành viên.
          </div>
        ) : (
          <div className="mt-10 grid gap-8 lg:grid-cols-3">
            {members.map((member, index) => (
              <ScrollReveal
                key={member.id}
                delayMs={index * 90}
                className="flex flex-col"
              >
                <MemberCard member={member} index={index} />
              </ScrollReveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
