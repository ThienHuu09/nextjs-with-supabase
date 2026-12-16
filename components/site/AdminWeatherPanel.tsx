"use client";

import { useEffect, useState, useTransition } from "react";
import { Check, CloudSnow, Loader2, Sparkles } from "lucide-react";
import { updateWeatherThemeAction } from "@/app/actions";
import {
  WEATHER_THEME_OPTIONS,
  type WeatherThemeSetting,
} from "@/lib/seasonal-theme";
import { cn } from "@/lib/utils";

export function AdminWeatherPanel({
  initialTheme,
}: {
  initialTheme: WeatherThemeSetting;
}) {
  const [selected, setSelected] = useState<WeatherThemeSetting>(initialTheme);
  const [statusMsg, setStatusMsg] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [isPending, startTransition] = useTransition();

  useEffect(() => {
    setSelected(initialTheme);
  }, [initialTheme]);

  const handleSelect = (nextTheme: WeatherThemeSetting) => {
    if (nextTheme === selected || isPending) return;
    const prev = selected;
    setSelected(nextTheme);
    setStatusMsg(null);

    // Trigger instant live preview on screen
    window.dispatchEvent(
      new CustomEvent("studio:weather-theme-changed", { detail: nextTheme }),
    );

    startTransition(async () => {
      const res = await updateWeatherThemeAction(nextTheme);
      if (!res.ok) {
        setSelected(prev);
        window.dispatchEvent(
          new CustomEvent("studio:weather-theme-changed", { detail: prev }),
        );
        setStatusMsg({ type: "error", text: res.message });
        return;
      }
      setStatusMsg({ type: "success", text: res.message });
    });
  };

  return (
    <section className="glass-surface mt-8 rounded-3xl p-5 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <span className="grid h-10 w-10 place-items-center rounded-2xl border border-[var(--brand-a3)]/40 bg-[var(--brand-a1)]/20 text-[var(--brand-a4)]">
            <CloudSnow className="h-5 w-5" />
          </span>
          <div>
            <h2 className="font-display text-lg font-extrabold text-white sm:text-xl">
              Điều chỉnh Thời tiết &amp; Sự kiện
            </h2>
            <p className="text-xs text-[var(--brand-mu)]">
              Chọn chế độ tự động theo lịch hoặc bật thủ công sự kiện (Tết, Trung
              Thu, Halloween, Giáng Sinh, Lễ lớn VN...)
            </p>
          </div>
        </div>

        <span className="inline-flex items-center gap-1.5 rounded-full border border-[var(--brand-line)] bg-white/[0.05] px-3 py-1 text-xs font-bold text-[var(--brand-a4)]">
          {isPending ? (
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
          ) : (
            <Sparkles className="h-3.5 w-3.5" />
          )}
          <span>
            {WEATHER_THEME_OPTIONS.find((o) => o.id === selected)?.label ??
              "Tự động"}
          </span>
        </span>
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
        {WEATHER_THEME_OPTIONS.map((opt) => {
          const isActive = selected === opt.id;
          return (
            <button
              key={opt.id}
              type="button"
              disabled={isPending}
              onClick={() => handleSelect(opt.id)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-2xl border p-3 text-left transition-all",
                isActive
                  ? "border-[var(--brand-a4)] bg-[rgba(169,155,255,0.18)] shadow-[0_8px_24px_-10px_var(--brand-glow)]"
                  : "border-[var(--brand-line)] bg-white/[0.03] hover:border-[var(--brand-a3)]/50 hover:bg-white/[0.07]",
              )}
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-white">
                  {opt.label}
                </span>
                {isActive && (
                  <span className="grid h-5 w-5 shrink-0 place-items-center rounded-full bg-[var(--brand-a4)] text-[var(--brand-ink)]">
                    <Check className="h-3 w-3" />
                  </span>
                )}
              </div>
              <span className="text-[11px] leading-snug text-[var(--brand-mu)]">
                {opt.description}
              </span>
            </button>
          );
        })}
      </div>

      {statusMsg && (
        <div
          role={statusMsg.type === "success" ? "status" : "alert"}
          className={cn(
            "mt-3 rounded-xl border px-3.5 py-2 text-xs font-medium",
            statusMsg.type === "success"
              ? "border-emerald-400/35 bg-emerald-500/15 text-emerald-100"
              : "border-red-400/35 bg-red-500/15 text-red-100",
          )}
        >
          {statusMsg.text}
        </div>
      )}
    </section>
  );
}
