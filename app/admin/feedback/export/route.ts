import { NextResponse } from "next/server";
import { hasAdminClientConfig } from "@/lib/supabase/admin";
import { getAllAnonymousFeedback } from "@/lib/supabase/anonymous-feedback";
import { isStudioAdmin } from "@/lib/supabase/studio-admin";

export async function GET() {
  if (!(await isStudioAdmin())) {
    return new NextResponse("Không có quyền truy cập.", { status: 403 });
  }
  if (!hasAdminClientConfig()) {
    return new NextResponse("Thiếu cấu hình quản trị.", { status: 503 });
  }

  const { data, error } = await getAllAnonymousFeedback();
  if (error) return new NextResponse("Không thể tải feedback.", { status: 500 });

  const sections = (data ?? []).map((item, index) => {
    const longestBacktickRun = Math.max(
      0,
      ...(item.feedback.match(/`+/g) ?? []).map((run) => run.length),
    );
    const fence = "`".repeat(Math.max(3, longestBacktickRun + 1));
    return `## Góp ý ${index + 1}\n\n${fence}text\n${item.feedback}\n${fence}`;
  });
  const markdown = [
    "# Góp ý ẩn danh — 3D&Slide Studio",
    "",
    `Tổng số: ${sections.length}`,
    "",
    sections.length ? sections.join("\n\n---\n\n") : "Chưa có góp ý nào.",
    "",
  ].join("\n");

  return new NextResponse(markdown, {
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Content-Disposition": 'attachment; filename="3dslidestudio-feedback.md"',
      "Cache-Control": "private, no-store",
    },
  });
}
