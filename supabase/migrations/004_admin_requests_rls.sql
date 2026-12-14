-- 004_admin_requests_rls.sql
-- Cho phép 3 Admin cập nhật trạng thái (đã liên hệ / hoàn thành) và xóa yêu cầu báo giá test/spam trên /admin

GRANT UPDATE, DELETE ON public.requests TO authenticated;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'requests' AND policyname = 'Admins can update requests'
  ) THEN
    CREATE POLICY "Admins can update requests"
      ON public.requests FOR UPDATE TO authenticated
      USING (public.is_studio_admin())
      WITH CHECK (public.is_studio_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'requests' AND policyname = 'Admins can delete requests'
  ) THEN
    CREATE POLICY "Admins can delete requests"
      ON public.requests FOR DELETE TO authenticated
      USING (public.is_studio_admin());
  END IF;
END $$;
