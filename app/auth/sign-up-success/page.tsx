"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2 } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";

export default function Page() {
  const router = useRouter();
  const [seconds, setSeconds] = useState(3);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setSeconds((prev) => (prev > 1 ? prev - 1 : 0));
    }, 1000);

    const timeout = window.setTimeout(() => {
      router.replace("/");
      router.refresh();
    }, 3000);

    return () => {
      window.clearInterval(interval);
      window.clearTimeout(timeout);
    };
  }, [router]);

  return (
    <main className="flex min-h-svh w-full items-center justify-center p-6 md:p-10">
      <div className="w-full max-w-sm">
        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader className="text-center">
              <CheckCircle2 className="mx-auto mb-2 h-11 w-11 text-emerald-400" />
              <CardTitle className="text-2xl">Đăng ký thành công!</CardTitle>
              <CardDescription>
                Kiểm tra email để xác nhận tài khoản (nếu được yêu cầu)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4 text-center">
              <p className="text-sm text-muted-foreground">
                Tài khoản của bạn đã được tạo. Hệ thống sẽ tự động quay về trang
                chủ sau <strong className="text-foreground">{seconds}s</strong>
                ...
              </p>
              <Link
                href="/"
                className="inline-flex min-h-[44px] w-full items-center justify-center rounded-xl bg-primary px-4 text-sm font-semibold text-primary-foreground hover:opacity-90"
              >
                Về trang chủ ngay
              </Link>
            </CardContent>
          </Card>
        </div>
      </div>
    </main>
  );
}
