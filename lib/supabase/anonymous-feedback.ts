import { createAdminClient } from "@/lib/supabase/admin";

const PAGE_SIZE = 500;

export async function getAllAnonymousFeedback() {
  const admin = createAdminClient();
  const rows: Array<{ id: string; feedback: string }> = [];

  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await admin
      .from("anonymous_feedback")
      .select("id, feedback")
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);

    if (error) return { data: null, error };
    rows.push(...(data ?? []));
    if (!data || data.length < PAGE_SIZE) break;
  }

  return { data: rows, error: null };
}
