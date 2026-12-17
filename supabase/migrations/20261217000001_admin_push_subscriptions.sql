-- Admin Web Push Notification Subscriptions (PWA)
CREATE TABLE IF NOT EXISTS public.admin_push_subscriptions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  admin_email text NOT NULL,
  endpoint text NOT NULL UNIQUE,
  p256dh text NOT NULL,
  auth text NOT NULL,
  user_agent text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.admin_push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "No public access to push subscriptions" ON public.admin_push_subscriptions;
CREATE POLICY "No public access to push subscriptions"
  ON public.admin_push_subscriptions
  FOR ALL
  USING (false)
  WITH CHECK (false);
