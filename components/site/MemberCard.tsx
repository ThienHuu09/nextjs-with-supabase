"use client";

import { useState } from "react";
import { Award, ChevronDown, ExternalLink } from "lucide-react";
import type { MemberWithPortfolio } from "@/lib/types";
import { cn } from "@/lib/utils";
import { TiltCard } from "./Effects";
import { LanyardCard } from "./LanyardCard";

function normalizeMemberRole(member: MemberWithPortfolio): string {
  const nameLower = member.full_name.toLowerCase();
  const roleLower = member.role.trim().toLowerCase();
  if (
    (nameLower.includes("cường") || nameLower.includes("cuong")) &&
    roleLower === "thành viên"
  ) {
    return "Co-developer";
  }
  return member.role;
}

export function MemberCard({
  member,
  index,
}: {
  member: MemberWithPortfolio;
  index: number;
}) {
  const [expanded, setExpanded] = useState(false);

  const normalizedMember: MemberWithPortfolio = {
    ...member,
    role: normalizeMemberRole(member),
  };

  const hasExpandableContent =
    Boolean(normalizedMember.bio) ||
    normalizedMember.portfolio_items.length > 0;
  const itemCount = normalizedMember.portfolio_items.length;

  return (
    <div className="flex flex-1 flex-col">
      <LanyardCard member={normalizedMember} index={index} />

      <TiltCard className="glass-surface mt-5 flex flex-1 flex-col gap-4 p-5 hover:border-[var(--brand-a4)]/50 hover:shadow-[0_24px_50px_-26px_rgba(124,108,255,0.75)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="font-display text-2xl font-extrabold text-white">
              {normalizedMember.full_name}
            </h3>
            <p className="mt-1 text-sm font-semibold text-[var(--brand-a4)]">
              {normalizedMember.role}
            </p>
          </div>
          {itemCount > 0 && (
            <span className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--brand-line)] bg-[rgba(169,155,255,0.12)] px-2.5 py-1 text-xs font-semibold text-[var(--brand-a4)]">
              <Award className="h-3.5 w-3.5" />
              {itemCount}
            </span>
          )}
        </div>

        {hasExpandableContent && (
          <div>
            <button
              type="button"
              aria-expanded={expanded}
              onClick={() => setExpanded((prev) => !prev)}
              className="flex min-h-[44px] w-full items-center justify-between gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] px-4 py-2.5 text-left text-sm font-semibold text-[var(--brand-tx)] transition-colors hover:border-[var(--brand-a4)]/60 hover:bg-white/[0.08]"
            >
              <span className="flex items-center gap-2">
                <Award className="h-4 w-4 text-[var(--brand-a3)]" />
                <span>
                  {expanded
                    ? "Thu gọn giới thiệu & thành tích"
                    : itemCount > 0
                      ? `Xem giới thiệu & thành tích (${itemCount})`
                      : "Xem giới thiệu"}
                </span>
              </span>
              <ChevronDown
                className={cn(
                  "h-4 w-4 shrink-0 text-[var(--brand-a4)] transition-transform duration-300",
                  expanded && "rotate-180",
                )}
              />
            </button>

            <div
              className={cn(
                "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
                expanded
                  ? "grid-rows-[1fr] opacity-100"
                  : "grid-rows-[0fr] opacity-0",
              )}
            >
              <div className="overflow-hidden">
                <div className="space-y-3 pt-3.5">
                  {normalizedMember.bio && (
                    <p className="text-sm leading-relaxed text-[var(--brand-mu)]">
                      {normalizedMember.bio}
                    </p>
                  )}

                  {normalizedMember.portfolio_items.length > 0 && (
                    <div className="space-y-2">
                      {normalizedMember.portfolio_items.map((item) => (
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
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {normalizedMember.external_url && (
          <div className="mt-auto pt-1">
            <a
              href={normalizedMember.external_url}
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
    </div>
  );
}
