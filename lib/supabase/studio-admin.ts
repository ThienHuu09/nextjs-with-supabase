import { createClient } from "@/lib/supabase/server";

export async function isStudioAdmin() {
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return false;

  const { data, error } = await supabase.rpc("is_studio_admin");
  return !error && data === true;
}
