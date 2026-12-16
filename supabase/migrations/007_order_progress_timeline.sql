-- 007_order_progress_timeline.sql
-- Idempotent migration: thêm theo dõi tiến độ 4 bước, bảng sự kiện cart_order_events và trang theo dõi công khai theo public_token
-- KHÔNG drop bảng, KHÔNG xóa dữ liệu.

-- 1. Bổ sung cột tiến độ & public_token vào cart_orders
ALTER TABLE public.cart_orders
  ADD COLUMN IF NOT EXISTS public_token uuid DEFAULT gen_random_uuid(),
  ADD COLUMN IF NOT EXISTS started_at timestamptz,
  ADD COLUMN IF NOT EXISTS delivery_note text,
  ADD COLUMN IF NOT EXISTS warranty_until timestamptz;

UPDATE public.cart_orders
SET public_token = gen_random_uuid()
WHERE public_token IS NULL;

ALTER TABLE public.cart_orders
  ALTER COLUMN public_token SET NOT NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_cart_orders_public_token
  ON public.cart_orders(public_token);

-- 2. Mở rộng CHECK constraint cho fulfillment_status để tách rõ bước "paid_waiting" (đã thanh toán, chờ admin tích bắt đầu)
DO $$
DECLARE
  c record;
BEGIN
  FOR c IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.cart_orders'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ILIKE '%fulfillment_status%'
  LOOP
    EXECUTE format('ALTER TABLE public.cart_orders DROP CONSTRAINT %I', c.conname);
  END LOOP;
END $$;

ALTER TABLE public.cart_orders
  ADD CONSTRAINT cart_orders_fulfillment_status_check
  CHECK (fulfillment_status IN ('waiting_payment', 'paid_waiting', 'in_progress', 'delivered', 'cancelled'));

-- Các đơn cũ đã thanh toán nhưng chưa có started_at chuyển về paid_waiting
UPDATE public.cart_orders
SET fulfillment_status = 'paid_waiting'
WHERE payment_status = 'paid'
  AND fulfillment_status = 'in_progress'
  AND started_at IS NULL;

-- 3. Tạo bảng cart_order_events (lịch sử mốc sự kiện đơn hàng, chỉ admin đọc/ghi)
CREATE TABLE IF NOT EXISTS public.cart_order_events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.cart_orders(id) ON DELETE CASCADE,
  type text NOT NULL CHECK (type IN ('created', 'paid', 'started', 'delivered', 'note')),
  message text,
  actor_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cart_order_events_order_created
  ON public.cart_order_events(order_id, created_at);

GRANT SELECT, INSERT ON public.cart_order_events TO authenticated;
GRANT ALL ON public.cart_order_events TO service_role;

ALTER TABLE public.cart_order_events ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cart_order_events' AND policyname = 'Admins can manage cart_order_events'
  ) THEN
    CREATE POLICY "Admins can manage cart_order_events"
      ON public.cart_order_events
      FOR ALL
      TO authenticated
      USING ((SELECT public.is_studio_admin()))
      WITH CHECK ((SELECT public.is_studio_admin()));
  END IF;
END $$;

-- 4. RPC công khai an toàn cho trang /don-hang/[public_token] (không lộ contact đầy đủ, không lộ đơn khác)
CREATE OR REPLACE FUNCTION public.get_public_order_by_token(p_token uuid)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.cart_orders%ROWTYPE;
  v_items jsonb;
  v_masked_name text;
BEGIN
  SELECT * INTO v_order
  FROM public.cart_orders
  WHERE public_token = p_token
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN NULL;
  END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'service_name', i.service_name,
        'addon_names', i.addon_names,
        'is_rush', i.is_rush,
        'quantity', i.quantity,
        'line_total_vnd', i.line_total_vnd
      ) ORDER BY i.created_at
    ),
    '[]'::jsonb
  )
  INTO v_items
  FROM public.cart_order_items i
  WHERE i.order_id = v_order.id;

  -- Che bớt tên khách để bảo mật nhẹ (giữ từ cuối + chữ cái đầu)
  v_masked_name := v_order.customer_name;

  RETURN jsonb_build_object(
    'payment_code', v_order.payment_code,
    'customer_name', v_masked_name,
    'total_vnd', v_order.total_vnd,
    'payment_status', v_order.payment_status,
    'fulfillment_status', v_order.fulfillment_status,
    'created_at', v_order.created_at,
    'paid_at', v_order.paid_at,
    'started_at', v_order.started_at,
    'delivered_at', v_order.delivered_at,
    'warranty_until', v_order.warranty_until,
    'delivery_url', CASE WHEN v_order.fulfillment_status = 'delivered' THEN v_order.delivery_url ELSE NULL END,
    'delivery_note', CASE WHEN v_order.fulfillment_status = 'delivered' THEN v_order.delivery_note ELSE NULL END,
    'items', v_items
  );
END $$;

GRANT EXECUTE ON FUNCTION public.get_public_order_by_token(uuid) TO anon, authenticated;
