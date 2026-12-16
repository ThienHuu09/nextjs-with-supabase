-- 005_order_delivery.sql
-- Thêm tiến độ làm bài & link trả sản phẩm cho khách trên cart_orders

ALTER TABLE public.cart_orders
  ADD COLUMN IF NOT EXISTS fulfillment_status text NOT NULL DEFAULT 'waiting_payment'
    CHECK (fulfillment_status IN ('waiting_payment', 'in_progress', 'delivered', 'cancelled')),
  ADD COLUMN IF NOT EXISTS delivery_url text,
  ADD COLUMN IF NOT EXISTS delivered_at timestamptz;

UPDATE public.cart_orders
SET fulfillment_status = 'in_progress'
WHERE payment_status = 'paid' AND fulfillment_status = 'waiting_payment';

UPDATE public.cart_orders
SET fulfillment_status = 'cancelled'
WHERE payment_status IN ('cancelled', 'expired') AND fulfillment_status = 'waiting_payment';
