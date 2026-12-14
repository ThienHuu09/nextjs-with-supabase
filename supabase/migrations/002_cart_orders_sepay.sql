-- 002_cart_orders_sepay.sql
-- Nâng cấp:
-- 1) Đổi vai trò Bùi Nhật Cường -> Co-developer
-- 2) Gắn user_id vào requests để lưu lịch sử yêu cầu báo giá cho khách đã đăng nhập
-- 3) Tạo bảng orders & order_items cho giỏ hàng nhiều gói + thanh toán QR SePay tự động

-- 1. Cập nhật vai trò Co-developer cho Bùi Nhật Cường
UPDATE public.members
SET role = 'Co-developer'
WHERE full_name ILIKE '%Cường%';

-- 2. Thêm user_id (nullable) vào bảng requests hiện có
ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;

CREATE INDEX IF NOT EXISTS idx_requests_user_id ON public.requests(user_id);

-- Cho phép khách đã đăng nhập xem lại yêu cầu báo giá của chính mình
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

-- 3. Tạo bảng orders (đơn hàng giỏ hàng + thanh toán SePay)
CREATE TABLE IF NOT EXISTS public.orders (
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

CREATE INDEX IF NOT EXISTS idx_orders_user_id ON public.orders(user_id);
CREATE INDEX IF NOT EXISTS idx_orders_payment_code ON public.orders(payment_code);
CREATE INDEX IF NOT EXISTS idx_orders_created_at ON public.orders(created_at DESC);

-- 4. Tạo bảng order_items (chi tiết từng gói trong giỏ hàng)
CREATE TABLE IF NOT EXISTS public.order_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  order_id uuid NOT NULL REFERENCES public.orders(id) ON DELETE CASCADE,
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

CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON public.order_items(order_id);

-- 5. Bật RLS cho orders & order_items
ALTER TABLE public.orders ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.order_items ENABLE ROW LEVEL SECURITY;

-- Khách đã đăng nhập chỉ xem được đơn hàng của chính mình
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'Users can view own orders'
  ) THEN
    CREATE POLICY "Users can view own orders"
      ON public.orders
      FOR SELECT
      TO authenticated
      USING (auth.uid() = user_id);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'order_items' AND policyname = 'Users can view own order items'
  ) THEN
    CREATE POLICY "Users can view own order items"
      ON public.order_items
      FOR SELECT
      TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.orders o
          WHERE o.id = order_items.order_id
            AND o.user_id = auth.uid()
        )
      );
  END IF;

  -- Cho phép tạo đơn hàng từ anon / authenticated nếu chưa cấu hình service_role ở local
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'orders' AND policyname = 'Anyone can insert orders'
  ) THEN
    CREATE POLICY "Anyone can insert orders"
      ON public.orders
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (
        payment_status = 'pending'
        AND (user_id IS NULL OR user_id = auth.uid())
      );
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'order_items' AND policyname = 'Anyone can insert order items'
  ) THEN
    CREATE POLICY "Anyone can insert order items"
      ON public.order_items
      FOR INSERT
      TO anon, authenticated
      WITH CHECK (true);
  END IF;
END $$;
