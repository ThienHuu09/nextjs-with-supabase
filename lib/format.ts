import type { ServiceWithAddons } from "./types";

const vndFormatter = new Intl.NumberFormat("vi-VN");

export function formatVnd(amount: number): string {
  return `${vndFormatter.format(Math.round(amount))}đ`;
}

export function formatShortK(amount: number): string {
  if (amount >= 1000 && amount % 1000 === 0) {
    return `${amount / 1000}K`;
  }
  return formatVnd(amount);
}

export function computeEstimatedPrice(
  service: ServiceWithAddons | undefined,
  selectedAddonIds: string[],
  isRush: boolean,
): { isQuote: boolean; totalVnd: number | null } {
  if (!service) {
    return { isQuote: true, totalVnd: null };
  }
  if (service.price_type === "quote" || service.price_vnd === null) {
    return { isQuote: true, totalVnd: null };
  }

  const addonSum = service.addons
    .filter((addon) => selectedAddonIds.includes(addon.id))
    .reduce((sum, addon) => sum + addon.price_vnd, 0);

  const multiplier =
    service.allows_rush && isRush ? Number(service.rush_multiplier || 2) : 1;

  return {
    isQuote: false,
    totalVnd: Math.round((service.price_vnd + addonSum) * multiplier),
  };
}
