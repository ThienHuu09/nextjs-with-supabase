"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, KeyRound, Mail } from "lucide-react";
import { createClient as createRawSupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type AuthMode = "email-direct" | "password";

export function LoginForm({
  className,
  ...props
}: React.ComponentPropsWithoutRef<"div">) {
  const [mode, setMode] = useState<AuthMode>("email-direct");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [otpCode, setOtpCode] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [infoMessage, setInfoMessage] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const router = useRouter();

  const handlePasswordLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      const { error } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (error) throw error;
      router.push("/don-hang");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Đã xảy ra lỗi khi đăng nhập. Vui lòng thử lại.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleSendMagicLink = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setIsLoading(true);
    setError(null);
    setInfoMessage(null);

    try {
      // Use implicit flow so Magic Link works across ANY device/browser (e.g. Mac -> iPhone Gmail)
      const implicitClient = createRawSupabaseClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
        {
          auth: {
            flowType: "implicit",
            persistSession: false,
            autoRefreshToken: false,
            detectSessionInUrl: false,
          },
        },
      );

      const { error } = await implicitClient.auth.signInWithOtp({
        email: email.trim(),
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/don-hang`,
        },
      });
      if (error) throw error;
      setOtpSent(true);
      setInfoMessage(
        "Đã gửi link đăng nhập tới hộp thư của bạn! Bạn có thể bấm link từ điện thoại hay máy tính đều vào thẳng tài khoản.",
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Không thể gửi email đăng nhập. Vui lòng thử lại.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  const handleVerifyOtp = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const supabase = createClient();
    setIsLoading(true);
    setError(null);

    try {
      const cleanEmail = email.trim();
      const cleanToken = otpCode.trim();
      let { error } = await supabase.auth.verifyOtp({
        email: cleanEmail,
        token: cleanToken,
        type: "email",
      });
      if (error) {
        const retry = await supabase.auth.verifyOtp({
          email: cleanEmail,
          token: cleanToken,
          type: "magiclink",
        });
        error = retry.error;
      }
      if (error) throw error;
      router.push("/don-hang");
      router.refresh();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Mã xác thực không đúng hoặc đã hết hạn.",
      );
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Đăng nhập</CardTitle>
          <CardDescription>
            Đăng nhập trực tiếp bằng Email hoặc dùng tài khoản mật khẩu thông
            thường
          </CardDescription>
        </CardHeader>
        <CardContent>
          {/* Mode switcher */}
          <div className="mb-6 grid grid-cols-2 gap-1.5 rounded-xl border border-border bg-muted/40 p-1">
            <button
              type="button"
              onClick={() => {
                setMode("email-direct");
                setError(null);
              }}
              className={cn(
                "flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-all sm:text-sm",
                mode === "email-direct"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>Trực tiếp bằng Email</span>
            </button>
            <button
              type="button"
              onClick={() => {
                setMode("password");
                setError(null);
              }}
              className={cn(
                "flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg px-2 text-xs font-semibold transition-all sm:text-sm",
                mode === "password"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground",
              )}
            >
              <KeyRound className="h-4 w-4 shrink-0" />
              <span>Email &amp; Mật khẩu</span>
            </button>
          </div>

          {mode === "email-direct" ? (
            <div className="space-y-5">
              <form onSubmit={handleSendMagicLink} className="space-y-4">
                <div className="grid gap-2">
                  <Label htmlFor="direct-email">Email của bạn</Label>
                  <Input
                    id="direct-email"
                    type="email"
                    placeholder="ban@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                {infoMessage && (
                  <div className="flex items-start gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-200">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{infoMessage}</span>
                  </div>
                )}

                {error && <p className="text-sm text-red-500">{error}</p>}

                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading
                    ? "Đang gửi..."
                    : otpSent
                      ? "Gửi lại link / mã qua Email"
                      : "Đăng nhập trực tiếp bằng Email"}
                </Button>
              </form>

              {otpSent && (
                <form
                  onSubmit={handleVerifyOtp}
                  className="space-y-3 border-t border-border pt-4"
                >
                  <div className="grid gap-2">
                    <Label htmlFor="otp-code">
                      Hoặc nhập mã 6 số trong email (nếu có)
                    </Label>
                    <Input
                      id="otp-code"
                      type="text"
                      inputMode="numeric"
                      placeholder="123456"
                      maxLength={8}
                      required
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                    />
                  </div>
                  <Button
                    type="submit"
                    variant="secondary"
                    className="w-full"
                    disabled={isLoading}
                  >
                    {isLoading ? "Đang xác thực..." : "Xác nhận mã"}
                  </Button>
                </form>
              )}
            </div>
          ) : (
            <form onSubmit={handlePasswordLogin}>
              <div className="flex flex-col gap-5">
                <div className="grid gap-2">
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    placeholder="ban@example.com"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>
                <div className="grid gap-2">
                  <div className="flex items-center">
                    <Label htmlFor="password">Mật khẩu</Label>
                    <Link
                      href="/auth/forgot-password"
                      className="ml-auto inline-block text-sm underline-offset-4 hover:underline"
                    >
                      Quên mật khẩu?
                    </Link>
                  </div>
                  <Input
                    id="password"
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                  />
                </div>
                {error && <p className="text-sm text-red-500">{error}</p>}
                <Button type="submit" className="w-full" disabled={isLoading}>
                  {isLoading ? "Đang đăng nhập..." : "Đăng nhập"}
                </Button>
              </div>
            </form>
          )}

          <div className="mt-5 border-t border-border pt-4 text-center text-sm">
            Muốn tạo tài khoản có mật khẩu?{" "}
            <Link
              href="/auth/sign-up"
              className="font-semibold underline underline-offset-4"
            >
              Đăng ký thông thường
            </Link>
          </div>
          <div className="mt-2 text-center text-xs text-muted-foreground">
            <Link href="/" className="underline underline-offset-4">
              ← Quay về trang chủ
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
