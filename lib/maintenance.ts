import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";

export interface MaintenanceStatus {
  maintenanceMode: boolean;
  maintenanceMessage: string | null;
}

export async function getMaintenanceStatus(): Promise<MaintenanceStatus> {
  if (!hasEnvVars) {
    return { maintenanceMode: false, maintenanceMessage: null };
  }

  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_maintenance_status");
    if (error || !data) {
      return { maintenanceMode: false, maintenanceMessage: null };
    }
    const row = (Array.isArray(data) ? data[0] : data) as
      | { maintenance_mode?: boolean; maintenance_message?: string | null }
      | undefined;

    return {
      maintenanceMode: Boolean(row?.maintenance_mode),
      maintenanceMessage: row?.maintenance_message ?? null,
    };
  } catch {
    return { maintenanceMode: false, maintenanceMessage: null };
  }
}
