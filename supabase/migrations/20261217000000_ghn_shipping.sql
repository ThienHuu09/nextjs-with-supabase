-- Optional GHN (Giao Hang Nhanh) shipping address & tracking code for 3D orders
ALTER TABLE public.cart_orders
  ADD COLUMN IF NOT EXISTS shipping_address text,
  ADD COLUMN IF NOT EXISTS ghn_order_code text;

CREATE OR REPLACE FUNCTION public.get_public_order_by_token(p_token uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
DECLARE
  v_order public.cart_orders%ROWTYPE;
  v_items jsonb;
  v_masked_name text;
BEGIN
  SELECT * INTO v_order FROM public.cart_orders WHERE public_token = p_token LIMIT 1;
  IF NOT FOUND THEN RETURN NULL; END IF;

  SELECT coalesce(
    jsonb_agg(
      jsonb_build_object(
        'id', i.id,
        'service_name', i.service_name,
        'addon_names', i.addon_names,
        'is_rush', i.is_rush,
        'quantity', i.quantity,
        'line_total_vnd', i.line_total_vnd
      ) ORDER BY i.created_at
    ),
    '[]'::jsonb
  ) INTO v_items
  FROM public.cart_order_items i
  WHERE i.order_id = v_order.id;

  v_masked_name := v_order.customer_name;

  RETURN jsonb_build_object(
    'payment_code', v_order.payment_code,
    'customer_name', v_masked_name,
    'total_vnd', v_order.total_vnd,
    'payment_status', v_order.payment_status,
    'fulfillment_status', v_order.fulfillment_status,
    'created_at', v_order.created_at,
    'paid_at', v_order.paid_at,
    'started_at', v_order.started_at,
    'delivered_at', v_order.delivered_at,
    'warranty_until', v_order.warranty_until,
    'shipping_address', v_order.shipping_address,
    'ghn_order_code', v_order.ghn_order_code,
    'delivery_url', CASE WHEN v_order.fulfillment_status = 'delivered' THEN v_order.delivery_url ELSE NULL END,
    'delivery_note', CASE WHEN v_order.fulfillment_status = 'delivered' THEN v_order.delivery_note ELSE NULL END,
    'items', v_items
  );
END
$function$;
