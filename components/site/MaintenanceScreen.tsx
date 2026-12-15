import Link from "next/link";
import { ExternalLink, ShieldCheck, Wrench } from "lucide-react";

const CONTACTS = [
  {
    label: "Tư vấn Khánh (Instagram @_za.khens)",
    href: "https://instagram.com/_za.khens",
    badge: "IG",
  },
  {
    label: "Kỹ thuật Hữu (Facebook)",
    href: "https://www.facebook.com/share/1DJdKJ1GDo/",
    badge: "FB",
  },
  {
    label: "Kỹ thuật Cường (Facebook)",
    href: "https://www.facebook.com/share/1Eb4R3oAi6/",
    badge: "FB",
  },
];

export function MaintenanceScreen({
  message,
}: {
  message?: string | null;
}) {
  return (
    <div className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[var(--brand-bg)] px-4 py-16 text-[var(--brand-tx)]">
      <div
        aria-hidden
        className="pointer-events-none absolute -top-32 left-1/2 h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-[var(--brand-a1)]/20 blur-[120px]"
      />

      <div className="glass-surface relative z-10 w-full max-w-lg rounded-3xl border border-[var(--brand-line)] p-7 text-center sm:p-10">
        <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl border border-amber-400/40 bg-amber-500/15 text-amber-300">
          <Wrench className="h-8 w-8" />
        </div>

        <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-amber-400/35 bg-amber-500/15 px-3.5 py-1 text-xs font-extrabold uppercase tracking-wider text-amber-200">
          Trạng thái: Đang bảo trì hệ thống
        </div>

        <h1 className="mt-4 font-display text-2xl font-extrabold text-white sm:text-3xl">
          3D&amp;Slide Studio đang nâng cấp
        </h1>

        <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-[var(--brand-mu)]">
          {message?.trim() ||
            "Trang web hiện đang tạm ngưng hoạt động dịch vụ để cập nhật và nâng cấp trải nghiệm. Tụi mình sẽ mở lại trong thời gian sớm nhất!"}
        </p>

        <div className="mt-6 space-y-2 text-left">
          <div className="text-center text-xs font-bold uppercase tracking-wider text-[var(--brand-mu)]">
            Cần hỗ trợ gấp? Liên hệ trực tiếp nhóm
          </div>
          {CONTACTS.map((c) => (
            <a
              key={c.label}
              href={c.href}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] items-center justify-between gap-2 rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] px-4 py-2.5 text-xs font-bold text-white transition-colors hover:border-[var(--brand-a4)]/60 hover:bg-white/[0.08]"
            >
              <span className="flex items-center gap-2.5">
                <span className="grid h-7 w-7 place-items-center rounded-lg border border-[var(--brand-a4)]/40 bg-[var(--brand-a4)]/15 text-[10px] font-extrabold text-[var(--brand-a4)]">
                  {c.badge}
                </span>
                <span>{c.label}</span>
              </span>
              <ExternalLink className="h-3.5 w-3.5 text-[var(--brand-mu)]" />
            </a>
          ))}
        </div>

        <div className="mt-7 border-t border-[var(--brand-line)] pt-5">
          <Link
            href="/admin"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--brand-mu)] transition-colors hover:text-[var(--brand-a4)]"
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            <span>Đăng nhập Quản trị viên (Admin)</span>
          </Link>
        </div>
      </div>
    </div>
  );
}

export function AdminMaintenanceBanner() {
  return (
    <div className="fixed inset-x-0 bottom-4 z-50 mx-auto flex max-w-xl items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-[#1B1307]/95 px-4 py-3 text-xs text-amber-100 shadow-2xl backdrop-blur-md">
      <div className="flex items-center gap-2">
        <Wrench className="h-4 w-4 shrink-0 text-amber-300" />
        <span>
          <strong>Chế độ Bảo trì web đang BẬT</strong> — Khách truy cập đang
          thấy trang tạm ngưng (chỉ Admin xem được web).
        </span>
      </div>
      <Link
        href="/admin"
        className="shrink-0 rounded-xl bg-amber-400 px-3 py-1.5 font-extrabold text-[#070A1A] hover:bg-amber-300"
      >
        Tắt ở /admin
      </Link>
    </div>
  );
}
