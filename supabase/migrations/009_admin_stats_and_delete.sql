-- 009_admin_stats_and_delete.sql
-- 1) Bảng studio_admin_stats lưu mốc reset doanh thu & tùy chỉnh số đơn đã giao cho Admin
-- 2) Cho phép Admin xóa các đơn hàng đã giao / đã hủy để dọn danh sách /admin

CREATE TABLE IF NOT EXISTS public.studio_admin_stats (
  id integer PRIMARY KEY CHECK (id = 1),
  revenue_reset_at timestamptz NULL,
  delivered_count_override integer NULL CHECK (
    delivered_count_override IS NULL OR delivered_count_override >= 0
  ),
  updated_at timestamptz NOT NULL DEFAULT now()
);

INSERT INTO public.studio_admin_stats (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;

GRANT SELECT, INSERT, UPDATE ON public.studio_admin_stats TO authenticated;
GRANT ALL ON public.studio_admin_stats TO service_role;

ALTER TABLE public.studio_admin_stats ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'studio_admin_stats'
      AND policyname = 'Admins can manage studio_admin_stats'
  ) THEN
    CREATE POLICY "Admins can manage studio_admin_stats"
      ON public.studio_admin_stats
      FOR ALL TO authenticated
      USING (public.is_studio_admin())
      WITH CHECK (public.is_studio_admin());
  END IF;
END $$;

-- Cho phép Admin xóa đơn hàng trên cart_orders (tự cascade items/events/chat)
GRANT DELETE ON public.cart_orders TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'cart_orders'
      AND policyname = 'Admins can delete cart_orders'
  ) THEN
    CREATE POLICY "Admins can delete cart_orders"
      ON public.cart_orders
      FOR DELETE TO authenticated
      USING (public.is_studio_admin());
  END IF;
END $$;
