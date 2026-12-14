import { Suspense } from "react";
import Link from "next/link";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

async function ErrorContent({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  const params = await searchParams;
  const rawError = params?.error ?? "";
  const isPkceError = rawError.toLowerCase().includes("pkce");

  return (
    <div className="space-y-4">
      {isPkceError ? (
        <div className="space-y-2 text-sm leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">
            Link đăng nhập này được mở trên trình duyệt hoặc thiết bị khác với
            lúc bạn nhập email.
          </p>
          <p>
            Để đăng nhập ngay, bạn hãy bấm nút bên dưới và nhập lại email ngay
            trên thiết bị này — hoặc dùng <strong>mã xác thực 6 số</strong>{" "}
            trong email (hoặc đăng nhập bằng Email &amp; Mật khẩu).
          </p>
        </div>
      ) : rawError ? (
        <p className="text-sm text-muted-foreground">Chi tiết lỗi: {rawError}</p>
      ) : (
        <p className="text-sm text-muted-foreground">
          Đã xảy ra lỗi không xác định trong quá trình xác thực.
        </p>
      )}

      <div className="flex flex-col gap-2 pt-2">
        <Link
          href="/auth/login"
          className="inline-flex min-h-[42px] w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Quay lại trang đăng nhập
        </Link>
        <Link
          href="/"
          className="text-center text-xs text-muted-foreground underline underline-offset-4 hover:text-foreground"
        >
          ← Về trang chủ
        </Link>
      </div>
    </div>
  );
}

export default function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return (
    <div className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-2xl">
                Chưa thể xác thực đăng nhập
              </CardTitle>
            </CardHeader>
            <CardContent>
              <Suspense>
                <ErrorContent searchParams={searchParams} />
              </Suspense>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
