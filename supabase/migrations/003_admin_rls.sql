-- 003_admin_rls.sql
-- 1) Cho phép 3 Admin xem & duyệt đơn hàng trên /admin ngay cả khi chưa cấu hình SUPABASE_SERVICE_ROLE_KEY
-- 2) Tạo hàm RPC an toàn get_order_payment_status chỉ trả trạng thái thanh toán theo mã đơn (không lộ thông tin cá nhân)

-- Cập nhật danh sách email Admin của nhóm (có thể thêm email của Hữu và Khánh vào mảng bên dưới)
CREATE OR REPLACE FUNCTION public.is_studio_admin()
RETURNS boolean
LANGUAGE sql
STABLE
AS $$
  SELECT lower(coalesce(auth.jwt() ->> 'email', '')) = ANY (ARRAY[
    'nhatcuongbui123@gmail.com',
    'cuongbui2032009@gmail.com',
    'thienhuu2702@gmail.com',
    '10giakhanhtran9@gmail.com'
  ]);
$$;

GRANT UPDATE ON public.cart_orders TO authenticated;
GRANT SELECT ON public.requests TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cart_orders' AND policyname = 'Admins can view all cart_orders'
  ) THEN
    CREATE POLICY "Admins can view all cart_orders"
      ON public.cart_orders FOR SELECT TO authenticated
      USING (public.is_studio_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cart_orders' AND policyname = 'Admins can update cart_orders'
  ) THEN
    CREATE POLICY "Admins can update cart_orders"
      ON public.cart_orders FOR UPDATE TO authenticated
      USING (public.is_studio_admin())
      WITH CHECK (public.is_studio_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'cart_order_items' AND policyname = 'Admins can view all cart_order_items'
  ) THEN
    CREATE POLICY "Admins can view all cart_order_items"
      ON public.cart_order_items FOR SELECT TO authenticated
      USING (public.is_studio_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'requests' AND policyname = 'Admins can view all requests'
  ) THEN
    CREATE POLICY "Admins can view all requests"
      ON public.requests FOR SELECT TO authenticated
      USING (public.is_studio_admin());
  END IF;
END $$;

-- RPC an toàn cho màn hình QR kiểm tra trạng thái thanh toán mỗi 3 giây
CREATE OR REPLACE FUNCTION public.get_order_payment_status(p_payment_code text)
RETURNS TABLE (
  payment_code text,
  payment_status text,
  paid_at timestamptz,
  total_vnd integer
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT o.payment_code, o.payment_status, o.paid_at, o.total_vnd
  FROM public.cart_orders o
  WHERE upper(o.payment_code) = upper(trim(p_payment_code))
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_payment_status(text) TO anon, authenticated;
