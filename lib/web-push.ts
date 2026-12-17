import * as webpush from "web-push";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";

export interface AdminPushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

function configureVapid(): boolean {
  const publicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim();
  const privateKey = process.env.VAPID_PRIVATE_KEY?.trim();
  if (!publicKey || !privateKey) return false;

  const subject =
    process.env.VAPID_SUBJECT?.trim() || "mailto:3dslidestudio@gmail.com";
  webpush.setVapidDetails(subject, publicKey, privateKey);
  return true;
}

export function isWebPushConfigured(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY?.trim() &&
      process.env.VAPID_PRIVATE_KEY?.trim(),
  );
}

/**
 * Sends a Web Push notification to all subscribed Admin devices (or a single admin email).
 * Never throws so it never blocks checkout, webhooks, or Discord alerts.
 */
export async function sendAdminPushNotification(
  payload: AdminPushPayload,
  options?: { onlyEmail?: string },
): Promise<{ sent: number; failed: number }> {
  if (!configureVapid() || !hasAdminClientConfig()) {
    return { sent: 0, failed: 0 };
  }

  try {
    const db = createAdminClient();
    let query = db
      .from("admin_push_subscriptions")
      .select("id, endpoint, p256dh, auth, admin_email");

    if (options?.onlyEmail) {
      query = query.eq("admin_email", options.onlyEmail.toLowerCase());
    }

    const { data: subs, error } = await query;
    if (error || !subs || subs.length === 0) {
      return { sent: 0, failed: 0 };
    }

    const jsonPayload = JSON.stringify({
      title: payload.title,
      body: payload.body,
      url: payload.url || "/admin",
      tag: payload.tag || "studio-admin",
    });

    let sent = 0;
    let failed = 0;
    const staleIds: string[] = [];

    await Promise.allSettled(
      subs.map(async (sub) => {
        try {
          await webpush.sendNotification(
            {
              endpoint: sub.endpoint as string,
              keys: {
                p256dh: sub.p256dh as string,
                auth: sub.auth as string,
              },
            },
            jsonPayload,
            { TTL: 60 * 60 * 12 },
          );
          sent += 1;
        } catch (err: unknown) {
          failed += 1;
          const statusCode =
            typeof err === "object" && err !== null && "statusCode" in err
              ? Number((err as { statusCode?: number }).statusCode)
              : 0;
          if (statusCode === 404 || statusCode === 410) {
            staleIds.push(sub.id as string);
          }
        }
      }),
    );

    if (staleIds.length > 0) {
      await db
        .from("admin_push_subscriptions")
        .delete()
        .in("id", staleIds)
        .then(() => undefined, () => undefined);
    }

    return { sent, failed };
  } catch {
    return { sent: 0, failed: 0 };
  }
}
