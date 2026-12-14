-- 002_cart_orders_sepay.sql
-- Nâng cấp:
-- 1) Đổi vai trò Bùi Nhật Cường -> Co-developer
-- 2) Gắn user_id vào requests để lưu lịch sử yêu cầu báo giá cho khách đã đăng nhập
-- 3) Tạo bảng cart_orders & cart_order_items (tách riêng để không xung đột bảng orders cũ nếu có)

-- 1. Cập nhật vai trò Co-developer cho Bùi Nhật Cường
UPDATE public.members
SET role = 'Co-developer'
WHERE full_name ILIKE '%Cường%';

-- 2. Thêm user_id (nullable) vào bảng requests hiện có
ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_requests_user_id ON public.requests(user_id);

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'requests' AND policyname = 'Users can view own requests'
  ) THEN
    CREATE POLICY "Users can view own requests"
      ON public.requests
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;
END $$;

-- 3. Tạo bảng cart_orders (đơn hàng giỏ hàng + thanh toán SePay)
CREATE TABLE IF NOT EXISTS public.cart_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  payment_code text NOT NULL UNIQUE,
  user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  customer_name text NOT NULL,
  contact text NOT NULL,
  details text,
  deadline timestamptz,
  total_vnd integer NOT NULL CHECK (total_vnd > 0),
  payment_status text NOT NULL DEFAULT 'pending'
    CHECK (payment_status IN ('pending', 'paid', 'expired', 'cancelled')),
  sepay_transaction_id text UNIQUE,
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cart_orders_user_id ON public.cart_orders(user_id);
CREATE INDEX IF NOT EXISTS idx_cart_orders_payment_code ON public.cart_orders(payment_code);
CREATE INDEX IF NOT EXISTS idx_cart_orders_created_at ON public.cart_orders(created_at DESC);

-- 4. Tạo bảng cart_order_items (chi tiết từng gói trong giỏ hàng)
CREATE TABLE IF NOT EXISTS public.cart_order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.cart_orders(id) ON DELETE CASCADE,
  service_id uuid NOT NULL REFERENCES public.services(id) ON DELETE RESTRICT,
  service_name text NOT NULL,
  addon_ids uuid[] NOT NULL DEFAULT '{}',
  addon_names text[] NOT NULL DEFAULT '{}',
  is_rush boolean NOT NULL DEFAULT false,
  quantity integer NOT NULL DEFAULT 1 CHECK (quantity > 0),
  unit_price_vnd integer NOT NULL CHECK (unit_price_vnd >= 0),
  line_total_vnd integer NOT NULL CHECK (line_total_vnd >= 0),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_cart_order_items_order_id ON public.cart_order_items(order_id);

-- 5. Cấp quyền rõ ràng cho anon & authenticated
GRANT SELECT, INSERT ON public.cart_orders TO anon, authenticated;
GRANT SELECT, INSERT ON public.cart_order_items TO anon, authenticated;
GRANT ALL ON public.cart_orders TO service_role;
GRANT ALL ON public.cart_order_items TO service_role;

-- 6. Bật RLS cho cart_orders & cart_order_items
ALTER TABLE public.cart_orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.cart_order_items ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cart_orders' AND policyname = 'Users can view own cart_orders'
  ) THEN
    CREATE POLICY "Users can view own cart_orders"
      ON public.cart_orders
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cart_order_items' AND policyname = 'Users can view own cart_order_items'
  ) THEN
    CREATE POLICY "Users can view own cart_order_items"
      ON public.cart_order_items
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.cart_orders o
          WHERE o.id = cart_order_items.order_id
            AND o.user_id = auth.uid()
        )
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cart_orders' AND policyname = 'Anyone can insert cart_orders'
  ) THEN
    CREATE POLICY "Anyone can insert cart_orders"
      ON public.cart_orders
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (
        payment_status = 'pending'
        AND (user_id IS NULL OR user_id = auth.uid())
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cart_order_items' AND policyname = 'Anyone can insert cart_order_items'
  ) THEN
    CREATE POLICY "Anyone can insert cart_order_items"
      ON public.cart_order_items
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (true);
  END IF;
END $$;
