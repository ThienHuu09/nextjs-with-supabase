import { getRushStatus } from "@/lib/rush-status";
import { createClient } from "@/lib/supabase/server";
import type {
  Member,
  MemberWithPortfolio,
  PortfolioItem,
  Service,
  ServiceAddon,
  ServiceWithAddons,
} from "@/lib/types";
import { MembersSection } from "./MembersSection";
import { ServicesAndRequestClient } from "./ServicesAndRequestClient";
import { SlideShowcaseSection } from "./SlideShowcaseSection";

export async function HomeContent() {
  const supabase = await createClient();

  const [membersRes, portfolioRes, servicesRes, addonsRes, rushStatus] =
    await Promise.all([
      supabase
        .from("members")
        .select(
          "id, full_name, role, bio, avatar_url, external_url, sort_order, is_active",
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("portfolio_items")
        .select(
          "id, member_id, title, description, badge, year, link_url, image_url, sort_order, is_active",
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("services")
        .select(
          "id, slug, name, tagline, description, price_type, price_vnd, price_note, allows_rush, rush_multiplier, warranty_hours, warranty_revisions, sort_order, is_active",
        )
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      supabase
        .from("service_addons")
        .select("id, service_id, name, price_vnd, sort_order, is_active")
        .eq("is_active", true)
        .order("sort_order", { ascending: true }),
      getRushStatus(),
    ]);

  const membersRaw = (membersRes.data ?? []) as Member[];
  const portfolioRaw = (portfolioRes.data ?? []) as PortfolioItem[];
  const servicesRaw = (servicesRes.data ?? []) as Service[];
  const addonsRaw = (addonsRes.data ?? []) as ServiceAddon[];

  const members: MemberWithPortfolio[] = membersRaw.map((member) => ({
    ...member,
    portfolio_items: portfolioRaw.filter((p) => p.member_id === member.id),
  }));

  const services: ServiceWithAddons[] = servicesRaw.map((service) => ({
    ...service,
    addons: addonsRaw.filter((a) => a.service_id === service.id),
  }));

  return (
    <>
      <MembersSection members={members} />
      <SlideShowcaseSection />
      <ServicesAndRequestClient
        services={services}
        rushOrdersPaused={rushStatus.rushOrdersPaused}
        rushPausedMessage={rushStatus.rushPausedMessage}
      />
    </>
  );
}
