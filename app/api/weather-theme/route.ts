import { NextResponse } from "next/server";
import { isValidWeatherThemeSetting } from "@/lib/seasonal-theme";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";

export async function GET() {
  if (!hasEnvVars) {
    return NextResponse.json({ theme: "auto" });
  }

  try {
    if (hasAdminClientConfig()) {
      const admin = createAdminClient();
      const { data, error } = await admin
        .from("studio_admin_stats")
        .select("weather_theme")
        .eq("id", 1)
        .maybeSingle();

      if (!error && data && isValidWeatherThemeSetting(data.weather_theme)) {
        return NextResponse.json(
          { theme: data.weather_theme },
          { headers: { "Cache-Control": "no-store" } },
        );
      }
    }

    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_weather_theme");
    if (!error && isValidWeatherThemeSetting(data)) {
      return NextResponse.json(
        { theme: data },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
  } catch {
    // Graceful fallback if migration hasn't been applied yet
  }

  return NextResponse.json(
    { theme: "auto" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
