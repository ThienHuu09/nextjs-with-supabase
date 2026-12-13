import { Award, ExternalLink, Sparkles } from "lucide-react";
import type { MemberWithPortfolio } from "@/lib/types";
import { LanyardCard } from "./LanyardCard";
import { ScrollReveal, TiltCard } from "./Effects";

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
              Kéo dây đeo để lắc hoặc nhấn lật thẻ xem nhanh thành tích.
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
                <LanyardCard member={member} index={index} />

                <TiltCard className="glass-surface mt-5 flex flex-1 flex-col gap-4 p-6 hover:border-[var(--brand-a4)]/50 hover:shadow-[0_24px_50px_-26px_rgba(124,108,255,0.75)]">
                  <div>
                    <h3 className="font-display text-2xl font-extrabold text-white">
                      {member.full_name}
                    </h3>
                    <p className="mt-1 text-sm font-semibold text-[var(--brand-a4)]">
                      {member.role}
                    </p>
                    {member.bio && (
                      <p className="mt-3 text-sm leading-relaxed text-[var(--brand-mu)]">
                        {member.bio}
                      </p>
                    )}
                  </div>

                  {member.portfolio_items.length > 0 && (
                    <div className="space-y-2.5 pt-1">
                      <div className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-[var(--brand-a3)]">
                        <Award className="h-3.5 w-3.5" />
                        <span>Thành tích &amp; Portfolio</span>
                      </div>

                      <div className="space-y-2">
                        {member.portfolio_items.map((item) => (
                          <div
                            key={item.id}
                            className="rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] p-3.5 transition-colors hover:border-[var(--brand-a3)]/50"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              {item.badge && (
                                <span className="inline-flex items-center rounded-full border border-[var(--brand-line)] bg-[rgba(169,155,255,0.14)] px-2.5 py-0.5 text-[11px] font-semibold text-[var(--brand-a4)]">
                                  {item.badge}
                                </span>
                              )}
                              {item.year && (
                                <span className="text-xs font-semibold text-[var(--brand-mu)]">
                                  {item.year}
                                </span>
                              )}
                            </div>

                            <div className="mt-1.5 text-sm font-bold leading-snug text-white">
                              {item.title}
                            </div>

                            {item.description && (
                              <p className="mt-1 text-xs leading-relaxed text-[var(--brand-mu)]">
                                {item.description}
                              </p>
                            )}

                            {item.link_url && (
                              <a
                                href={item.link_url}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-[var(--brand-a4)] underline underline-offset-4 hover:text-white"
                              >
                                <span>Xem chi tiết</span>
                                <ExternalLink className="h-3 w-3" />
                              </a>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                  {member.external_url && (
                    <div className="mt-auto pt-2">
                      <a
                        href={member.external_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-[var(--brand-line)] bg-[rgba(169,155,255,0.1)] px-4 py-2.5 text-sm font-semibold text-[var(--brand-a4)] transition-all hover:border-[var(--brand-a4)] hover:bg-[var(--brand-a4)] hover:text-[var(--brand-ink)]"
                      >
                        <span>Xem portfolio</span>
                        <ExternalLink className="h-4 w-4" />
                      </a>
                    </div>
                  )}
                </TiltCard>
              </ScrollReveal>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
