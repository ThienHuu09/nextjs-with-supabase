export interface Member {
  id: string;
  full_name: string;
  role: string;
  bio: string | null;
  avatar_url: string | null;
  external_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface PortfolioItem {
  id: string;
  member_id: string;
  title: string;
  description: string | null;
  badge: string | null;
  year: string | null;
  link_url: string | null;
  image_url: string | null;
  sort_order: number;
  is_active: boolean;
}

export interface MemberWithPortfolio extends Member {
  portfolio_items: PortfolioItem[];
}

export interface Service {
  id: string;
  slug: string;
  name: string;
  tagline: string | null;
  description: string | null;
  price_type: "fixed" | "quote";
  price_vnd: number | null;
  price_note: string | null;
  allows_rush: boolean;
  rush_multiplier: number;
  warranty_hours: number;
  warranty_revisions: number;
  sort_order: number;
  is_active: boolean;
}

export interface ServiceAddon {
  id: string;
  service_id: string;
  name: string;
  price_vnd: number;
  sort_order: number;
  is_active: boolean;
}

export interface ServiceWithAddons extends Service {
  addons: ServiceAddon[];
}

export interface Print3dCartConfig {
  materialId: "pla" | "petg" | "abs" | "tpu";
  color: string;
  infill: number;
  layerHeight: number;
  weightGrams: number;
  fileName: string;
  fileUrl?: string | null;
  fileSize?: number;
  dimensionsMm?: { x: number; y: number; z: number } | null;
}

export interface CartItem {
  cartItemId: string;
  serviceId: string;
  serviceName: string;
  basePriceVnd: number;
  addonIds: string[];
  addonNames: string[];
  addonsTotalVnd: number;
  isRush: boolean;
  rushMultiplier: number;
  quantity: number;
  print3d?: Print3dCartConfig;
}

export type PaymentStatus = "pending" | "paid" | "expired" | "cancelled";
export type FulfillmentStatus =
  | "waiting_payment"
  | "paid_waiting"
  | "in_progress"
  | "delivered"
  | "cancelled";

export interface OrderItem {
  id: string;
  order_id: string;
  service_id: string;
  service_name: string;
  addon_ids: string[];
  addon_names: string[];
  is_rush: boolean;
  quantity: number;
  unit_price_vnd: number;
  line_total_vnd: number;
  created_at: string;
}

export interface OrderAttachment {
  name: string;
  url: string;
  size: number;
}

export interface SupportMessage {
  id: string;
  session_id?: string | null;
  order_id?: string | null;
  sender: "customer" | "admin";
  sender_name: string | null;
  message: string;
  created_at: string;
}

export interface Order {
  id: string;
  payment_code: string;
  public_token?: string | null;
  user_id: string | null;
  customer_name: string;
  contact: string;
  details: string | null;
  deadline: string | null;
  total_vnd: number;
  voucher_code?: string | null;
  discount_percent?: number;
  discount_vnd?: number;
  payment_status: PaymentStatus;
  fulfillment_status?: FulfillmentStatus;
  started_at?: string | null;
  delivery_url?: string | null;
  delivery_note?: string | null;
  delivered_at?: string | null;
  warranty_until?: string | null;
  assigned_to?: string | null;
  internal_note?: string | null;
  shipping_address?: string | null;
  ghn_order_code?: string | null;
  attachment_urls?: OrderAttachment[];
  sepay_transaction_id: string | null;
  paid_at: string | null;
  created_at: string;
}

export interface PublicOrderTimeline {
  payment_code: string;
  customer_name: string;
  total_vnd: number;
  voucher_code?: string | null;
  discount_percent?: number;
  discount_vnd?: number;
  payment_status: PaymentStatus;
  fulfillment_status: FulfillmentStatus;
  created_at: string;
  paid_at: string | null;
  started_at: string | null;
  delivered_at: string | null;
  warranty_until: string | null;
  shipping_address?: string | null;
  ghn_order_code?: string | null;
  delivery_url: string | null;
  delivery_note: string | null;
  items: Array<{
    id: string;
    service_name: string;
    addon_names: string[];
    is_rush: boolean;
    quantity: number;
    line_total_vnd: number;
  }>;
}

export interface OrderWithItems extends Order {
  order_items: OrderItem[];
}

export interface CustomerRequest {
  id: string;
  customer_name: string;
  contact: string;
  service_id: string;
  addon_ids: string[];
  is_rush: boolean;
  details: string;
  deadline: string | null;
  status: string;
  created_at: string;
  service_name?: string;
  attachment_urls?: OrderAttachment[];
  quoted_price_vnd?: number | null;
  quote_note?: string | null;
  quoted_at?: string | null;
  quote_payment_code?: string | null;
}

export interface Voucher {
  id: string;
  code: string;
  discount_percent: number;
  description: string | null;
  max_uses: number | null;
  used_count: number;
  expires_at: string | null;
  is_active: boolean;
  created_by: string | null;
  created_at: string;
}
