-- 006_security_hardening.sql
-- Siết chặt quyền INSERT bảng cart_order_items: chỉ cho phép thêm item vào đơn pending mới tạo của chính user (hoặc khách ẩn danh)

DROP POLICY IF EXISTS "Anyone can insert cart_order_items" ON public.cart_order_items;

CREATE POLICY "Anyone can insert cart_order_items for own pending order"
  ON public.cart_order_items
  FOR INSERT
  TO anon, authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1
      FROM public.cart_orders o
      WHERE o.id = cart_order_items.order_id
        AND o.payment_status = 'pending'
        AND o.created_at > now() - interval '10 minutes'
        AND (o.user_id IS NULL OR o.user_id = auth.uid())
    )
  );
