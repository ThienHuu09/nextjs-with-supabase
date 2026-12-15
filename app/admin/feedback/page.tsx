import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { hasAdminClientConfig } from "@/lib/supabase/admin";
import { getAllAnonymousFeedback } from "@/lib/supabase/anonymous-feedback";
import { isStudioAdmin } from "@/lib/supabase/studio-admin";

export default function AdminFeedbackPage() {
  return (
    <Suspense fallback={<main className="min-h-screen bg-[var(--brand-bg)] p-8 text-white">Đang tải feedback...</main>}>
      <AdminFeedbackContent />
    </Suspense>
  );
}

async function AdminFeedbackContent() {
  if (!(await isStudioAdmin())) redirect("/auth/login");
  if (!hasAdminClientConfig()) {
    return (
      <main className="mx-auto max-w-3xl p-8 text-white">
        Chưa cấu hình quyền truy cập dữ liệu quản trị trên server.
      </main>
    );
  }

  const { data, error } = await getAllAnonymousFeedback();

  return (
    <main className="min-h-screen bg-[var(--brand-bg)] px-4 py-12 text-[var(--brand-tx)] sm:px-6">
      <div className="mx-auto max-w-3xl space-y-6">
        <Link href="/" className="text-sm text-[var(--brand-a4)] hover:underline">
          ← Về trang chủ
        </Link>
        <header className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-[var(--brand-a4)]">Quản trị</p>
            <h1 className="mt-1 font-display text-3xl font-extrabold text-white">
              Góp ý ẩn danh
            </h1>
            <p className="mt-2 text-sm text-[var(--brand-mu)]">
              Chỉ lưu nội dung góp ý, không có tài khoản hay thời điểm gửi.
            </p>
          </div>
          <a
            href="/admin/feedback/export"
            className="rounded-xl border border-[var(--brand-line)] px-4 py-2 text-sm font-semibold text-white hover:bg-white/10"
          >
            Tải tất cả thành Markdown
          </a>
        </header>

        {error ? (
          <p role="alert" className="rounded-xl border border-red-400/30 bg-red-500/10 p-4 text-sm text-red-100">
            Không tải được feedback. Hãy kiểm tra migration và cấu hình server.
          </p>
        ) : data?.length ? (
          <ol className="space-y-3">
            {data.map((item, index) => (
              <li key={item.id} className="rounded-2xl border border-[var(--brand-line)] bg-white/[0.04] p-5">
                <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-[var(--brand-a4)]">
                  Góp ý {index + 1}
                </p>
                <p className="whitespace-pre-wrap text-sm leading-relaxed">
                  {item.feedback}
                </p>
              </li>
            ))}
          </ol>
        ) : (
          <p className="rounded-2xl border border-[var(--brand-line)] p-5 text-sm text-[var(--brand-mu)]">
            Chưa có góp ý nào.
          </p>
        )}
      </div>
    </main>
  );
}
