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
