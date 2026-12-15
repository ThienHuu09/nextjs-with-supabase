-- 011_admin_assignee_notes.sql
-- Thêm cột phân công người làm (Hữu / Cường / Khánh / Cả nhóm) và ghi chú nội bộ (chỉ Admin thấy)

ALTER TABLE public.cart_orders
  ADD COLUMN IF NOT EXISTS assigned_to text NULL,
  ADD COLUMN IF NOT EXISTS internal_note text NULL;
