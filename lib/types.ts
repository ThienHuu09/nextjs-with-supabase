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
}

export type PaymentStatus = "pending" | "paid" | "expired" | "cancelled";
export type FulfillmentStatus =
  | "waiting_payment"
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

export interface Order {
  id: string;
  payment_code: string;
  user_id: string | null;
  customer_name: string;
  contact: string;
  details: string | null;
  deadline: string | null;
  total_vnd: number;
  payment_status: PaymentStatus;
  fulfillment_status?: FulfillmentStatus;
  delivery_url?: string | null;
  delivered_at?: string | null;
  sepay_transaction_id: string | null;
  paid_at: string | null;
  created_at: string;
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
}
