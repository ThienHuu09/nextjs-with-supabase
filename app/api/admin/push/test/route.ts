import { NextResponse } from "next/server";
import { isAdminEmail } from "@/lib/admin-auth";
import { createClient } from "@/lib/supabase/server";
import { isWebPushConfigured, sendAdminPushNotification } from "@/lib/web-push";

export async function POST() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email) || !user.email) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  if (!isWebPushConfigured()) {
    return NextResponse.json(
      {
        ok: false,
        message:
          "Chưa cấu hình VAPID keys (NEXT_PUBLIC_VAPID_PUBLIC_KEY & VAPID_PRIVATE_KEY) trên Vercel.",
      },
      { status: 400 },
    );
  }

  const res = await sendAdminPushNotification(
    {
      title: "🔔 Test thông báo App Admin 3D&Slide Studio",
      body: "Thông báo đẩy hoạt động mượt mà! Đơn mới, báo giá và chat khách sẽ báo ngay tại đây (song song Discord).",
      url: "/admin",
      tag: `admin-test-${Date.now()}`,
    },
    { onlyEmail: user.email },
  );

  if (res.sent === 0) {
    return NextResponse.json({
      ok: false,
      message:
        "Chưa có thiết bị nào của bạn đăng ký nhận thông báo. Hãy bấm \"Bật thông báo đẩy\" trước nhé!",
    });
  }

  return NextResponse.json({
    ok: true,
    sent: res.sent,
    message: `Đã gửi thông báo thử tới ${res.sent} thiết bị của bạn!`,
  });
}
