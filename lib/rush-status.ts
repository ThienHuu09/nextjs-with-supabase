import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";

export interface RushStatus {
  rushOrdersPaused: boolean;
  rushPausedMessage: string | null;
}

export async function getRushStatus(): Promise<RushStatus> {
  if (!hasEnvVars) {
    return { rushOrdersPaused: false, rushPausedMessage: null };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_rush_status");
    if (error || !data) {
      return { rushOrdersPaused: false, rushPausedMessage: null };
    }
    const row = (Array.isArray(data) ? data[0] : data) as
      | { rush_orders_paused?: boolean; rush_paused_message?: string | null }
      | undefined;

    return {
      rushOrdersPaused: Boolean(row?.rush_orders_paused),
      rushPausedMessage: row?.rush_paused_message ?? null,
    };
  } catch {
    return { rushOrdersPaused: false, rushPausedMessage: null };
  }
}
