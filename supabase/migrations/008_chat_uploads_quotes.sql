-- 008_chat_uploads_quotes.sql
-- 1) Chat 2 chiều cho Chatbot nổi (theo session_id) & Chat riêng từng đơn hàng (theo order_id)
-- 2) File đính kèm (Ảnh, PDF, Word, Excel, PowerPoint, ZIP) trên Supabase Storage + cart_orders + requests
-- 3) Admin báo giá trực tiếp cho yêu cầu báo giá (requests)

-- 1. Cột đính kèm file trên cart_orders & requests + cột báo giá trên requests
ALTER TABLE public.cart_orders
  ADD COLUMN IF NOT EXISTS attachment_urls jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.requests
  ADD COLUMN IF NOT EXISTS attachment_urls jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS quoted_price_vnd integer CHECK (quoted_price_vnd IS NULL OR quoted_price_vnd > 0),
  ADD COLUMN IF NOT EXISTS quote_note text,
  ADD COLUMN IF NOT EXISTS quoted_at timestamptz,
  ADD COLUMN IF NOT EXISTS quote_payment_code text;

CREATE UNIQUE INDEX IF NOT EXISTS idx_requests_quote_payment_code
  ON public.requests(quote_payment_code)
  WHERE quote_payment_code IS NOT NULL;

-- 2. Bảng support_messages (hỗ trợ cả Chatbot ngoài lề theo session_id lẫn Chat riêng từng đơn theo order_id)
CREATE TABLE IF NOT EXISTS public.support_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  session_id text,
  order_id uuid REFERENCES public.cart_orders(id) ON DELETE CASCADE,
  sender text NOT NULL CHECK (sender IN ('customer', 'admin')),
  sender_name text,
  message text NOT NULL CHECK (char_length(message) BETWEEN 1 AND 2000),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (session_id IS NOT NULL OR order_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS idx_support_messages_session ON public.support_messages(session_id, created_at);
CREATE INDEX IF NOT EXISTS idx_support_messages_order ON public.support_messages(order_id, created_at);

GRANT SELECT, INSERT, DELETE ON public.support_messages TO authenticated;
GRANT INSERT ON public.support_messages TO anon;
GRANT ALL ON public.support_messages TO service_role;

ALTER TABLE public.support_messages ENABLE ROW LEVEL SECURITY;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'support_messages' AND policyname = 'Admins can manage all support_messages'
  ) THEN
    CREATE POLICY "Admins can manage all support_messages"
      ON public.support_messages FOR ALL TO authenticated
      USING ((SELECT public.is_studio_admin()))
      WITH CHECK ((SELECT public.is_studio_admin()));
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'support_messages' AND policyname = 'Customers can insert chatbot messages'
  ) THEN
    CREATE POLICY "Customers can insert chatbot messages"
      ON public.support_messages FOR INSERT TO anon, authenticated
      WITH CHECK (sender = 'customer' AND session_id IS NOT NULL AND order_id IS NULL);
  END IF;
END $$;

-- 3. RPC an toàn cho khách đọc tin nhắn Chatbot theo session_id của chính mình
CREATE OR REPLACE FUNCTION public.get_support_messages_by_session(p_session_id text)
RETURNS TABLE (
  id uuid,
  sender text,
  sender_name text,
  message text,
  created_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, m.sender, m.sender_name, m.message, m.created_at
  FROM public.support_messages m
  WHERE m.session_id = p_session_id
    AND m.order_id IS NULL
  ORDER BY m.created_at ASC
  LIMIT 100;
$$;

GRANT EXECUTE ON FUNCTION public.get_support_messages_by_session(text) TO anon, authenticated;

-- 4. RPC an toàn cho khách đọc & gửi tin nhắn trong khung chat riêng của đơn hàng /don-hang/[token]
CREATE OR REPLACE FUNCTION public.get_order_chat_by_token(p_token uuid)
RETURNS TABLE (
  id uuid,
  sender text,
  sender_name text,
  message text,
  created_at timestamptz
)
LANGUAGE sql
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT m.id, m.sender, m.sender_name, m.message, m.created_at
  FROM public.support_messages m
  JOIN public.cart_orders o ON o.id = m.order_id
  WHERE o.public_token = p_token
  ORDER BY m.created_at ASC
  LIMIT 100;
$$;

GRANT EXECUTE ON FUNCTION public.get_order_chat_by_token(uuid) TO anon, authenticated;

CREATE OR REPLACE FUNCTION public.post_order_chat_by_token(
  p_token uuid,
  p_message text
)
RETURNS jsonb
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_order public.cart_orders%ROWTYPE;
  v_clean text;
  v_msg_id uuid;
BEGIN
  v_clean := trim(coalesce(p_message, ''));
  IF char_length(v_clean) < 1 OR char_length(v_clean) > 2000 THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Tin nhắn không hợp lệ.');
  END IF;

  SELECT * INTO v_order
  FROM public.cart_orders
  WHERE public_token = p_token
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('ok', false, 'error', 'Không tìm thấy đơn hàng.');
  END IF;

  INSERT INTO public.support_messages (order_id, sender, sender_name, message)
  VALUES (v_order.id, 'customer', v_order.customer_name, v_clean)
  RETURNING id INTO v_msg_id;

  RETURN jsonb_build_object(
    'ok', true,
    'id', v_msg_id,
    'payment_code', v_order.payment_code,
    'customer_name', v_order.customer_name
  );
END $$;

GRANT EXECUTE ON FUNCTION public.post_order_chat_by_token(uuid, text) TO anon, authenticated;

-- 5. Tạo Supabase Storage bucket cho file đính kèm đơn hàng (10MB/file)
INSERT INTO storage.buckets (id, name, public, file_size_limit)
VALUES ('order-attachments', 'order-attachments', true, 10485760)
ON CONFLICT (id) DO NOTHING;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Public read order-attachments'
  ) THEN
    CREATE POLICY "Public read order-attachments"
      ON storage.objects FOR SELECT TO public
      USING (bucket_id = 'order-attachments');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects' AND policyname = 'Anyone can upload order-attachments'
  ) THEN
    CREATE POLICY "Anyone can upload order-attachments"
      ON storage.objects FOR INSERT TO anon, authenticated
      WITH CHECK (bucket_id = 'order-attachments');
  END IF;
END $$;
