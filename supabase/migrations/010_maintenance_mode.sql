-- 010_maintenance_mode.sql
-- Thêm chế độ Bảo trì web bật/tắt 1 chạm trên /admin

ALTER TABLE public.studio_admin_stats
  ADD COLUMN IF NOT EXISTS maintenance_mode boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS maintenance_message text NULL;

-- RPC công khai chỉ đọc trạng thái bảo trì (không lộ số liệu doanh thu/admin)
CREATE OR REPLACE FUNCTION public.get_maintenance_status()
RETURNS TABLE (
  maintenance_mode boolean,
  maintenance_message text
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT
    coalesce(s.maintenance_mode, false) AS maintenance_mode,
    s.maintenance_message
  FROM public.studio_admin_stats s
  WHERE s.id = 1
  LIMIT 1;
$$;

GRANT EXECUTE ON FUNCTION public.get_maintenance_status() TO anon, authenticated;
