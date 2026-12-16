"use client";

import { useEffect, useState } from "react";
import { ChevronDown, Sparkles, Users } from "lucide-react";
import { useDeviceType } from "@/lib/hooks/useDeviceType";
import type { MemberWithPortfolio } from "@/lib/types";
import { cn } from "@/lib/utils";
import { ScrollReveal } from "./Effects";
import { MemberCard } from "./MemberCard";

export function MembersSection({
  members,
}: {
  members: MemberWithPortfolio[];
}) {
  const { isMobile, mounted } = useDeviceType();
  // Default expanded on desktop; auto-collapse on mobile once device is detected
  const [expanded, setExpanded] = useState(true);
  const [userToggled, setUserToggled] = useState(false);

  useEffect(() => {
    if (!mounted || userToggled) return;
    setExpanded(!isMobile);
  }, [mounted, isMobile, userToggled]);

  const handleToggle = () => {
    setUserToggled(true);
    setExpanded((prev) => !prev);
  };

  return (
    <section
      id="thanh-vien"
      className="relative overflow-x-clip py-16 sm:py-24 lg:py-28"
    >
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
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3.5 py-1 text-xs font-semibold uppercase tracking-wider text-[var(--brand-a4)]">
                <Sparkles className="h-3.5 w-3.5" />
                Đội ngũ thực hiện
              </span>
              <h2 className="mt-3 font-display text-3xl font-extrabold text-[var(--brand-tx)] sm:text-5xl">
                Thành viên
              </h2>
            </div>

            {members.length > 0 && (
              <button
                type="button"
                aria-expanded={expanded}
                aria-controls="members-showcase-content"
                onClick={handleToggle}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-full border border-[var(--brand-line)] bg-white/[0.06] px-4 py-2 text-xs font-bold text-[var(--brand-a4)] backdrop-blur-md transition-all hover:border-[var(--brand-a4)] hover:bg-white/[0.12] hover:text-white sm:text-sm"
              >
                <Users className="h-4 w-4" />
                <span>
                  {expanded
                    ? "Thu gọn đội ngũ"
                    : `Mở rộng đội ngũ (${members.length})`}
                </span>
                <ChevronDown
                  className={cn(
                    "h-4 w-4 transition-transform duration-300",
                    expanded && "rotate-180",
                  )}
                />
              </button>
            )}
          </div>
        </ScrollReveal>

        {members.length === 0 ? (
          <div className="glass-surface mt-8 rounded-3xl p-8 text-center text-sm text-[var(--brand-mu)]">
            Chưa có thông tin thành viên.
          </div>
        ) : !expanded ? (
          /* COMPACT COLLAPSED VIEW (ideal for mobile & quick browsing) */
          <div
            id="members-showcase-content"
            className="glass-surface mt-6 rounded-3xl p-4 sm:p-5"
          >
            <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3.5">
                <div className="flex -space-x-3">
                  {members.map((member) => (
                    <div
                      key={member.id}
                      className="h-12 w-12 overflow-hidden rounded-full border-2 border-[#0B0A24] bg-[var(--brand-a1)] shadow-md"
                    >
                      {member.avatar_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={member.avatar_url}
                          alt={member.full_name}
                          className="h-full w-full object-cover object-top"
                        />
                      ) : (
                        <div className="grid h-full w-full place-items-center font-display text-sm font-extrabold text-white">
                          {member.full_name.charAt(0)}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-white">
                    {members.map((m) => m.full_name.split(" ").pop()).join(" · ")}
                  </div>
                  <p className="text-xs text-[var(--brand-mu)]">
                    Đội ngũ {members.length} thành viên — bấm để xem thẻ đeo 3D &amp; thành tích
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={handleToggle}
                className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-2 rounded-2xl bg-[var(--brand-a4)] px-5 text-sm font-bold text-[var(--brand-ink)] shadow-[0_8px_24px_-8px_var(--brand-a3)] transition-all hover:bg-white"
              >
                <span>Xem chi tiết thành viên</span>
                <ChevronDown className="h-4 w-4" />
              </button>
            </div>
          </div>
        ) : (
          /* EXPANDED FULL 3D LANYARD & ACHIEVEMENTS VIEW */
          <div
            id="members-showcase-content"
            className="mt-10 grid gap-8 lg:grid-cols-3"
          >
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
