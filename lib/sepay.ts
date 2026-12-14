export interface SepayConfig {
  bank: string;
  acc: string;
  holder: string;
  store: string;
  template?: string;
}

const DEFAULT_SEPAY_CONFIG: SepayConfig = {
  bank: "VPBank",
  acc: "0862345510",
  holder: "NGUYEN THIEN HUU",
  store: "3D&Slide Studio",
};

export function getSepayConfig(): SepayConfig {
  return {
    bank: process.env.NEXT_PUBLIC_SEPAY_BANK_NAME?.trim() || DEFAULT_SEPAY_CONFIG.bank,
    acc: process.env.NEXT_PUBLIC_SEPAY_BANK_ACCOUNT?.trim() || DEFAULT_SEPAY_CONFIG.acc,
    holder:
      process.env.NEXT_PUBLIC_SEPAY_ACCOUNT_HOLDER?.trim() ||
      DEFAULT_SEPAY_CONFIG.holder,
    store:
      process.env.NEXT_PUBLIC_SEPAY_STORE_NAME?.trim() ||
      DEFAULT_SEPAY_CONFIG.store,
    template: process.env.NEXT_PUBLIC_SEPAY_TEMPLATE?.trim() || undefined,
  };
}

const CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export function generatePaymentCode(): string {
  let suffix = "";
  for (let i = 0; i < 6; i++) {
    const idx = Math.floor(Math.random() * CODE_ALPHABET.length);
    suffix += CODE_ALPHABET[idx];
  }
  return `SLIDE${suffix}`;
}

export function buildSepayQrUrl(params: {
  amount?: number;
  des?: string;
  template?: string;
  showinfo?: boolean;
  fullacc?: boolean;
}): string {
  const cfg = getSepayConfig();
  const search = new URLSearchParams();

  search.set("acc", cfg.acc);
  search.set("bank", cfg.bank);
  if (params.template || cfg.template) {
    search.set("template", params.template || cfg.template!);
  }
  if (typeof params.amount === "number" && params.amount > 0) {
    search.set("amount", String(Math.round(params.amount)));
  }
  if (params.des) {
    search.set("des", params.des);
  }
  if (cfg.holder) {
    search.set("holder", cfg.holder);
  }
  if (cfg.store) {
    search.set("store", cfg.store);
  }
  search.set("showinfo", String(params.showinfo ?? true));
  if (params.fullacc !== undefined) {
    search.set("fullacc", String(params.fullacc));
  }

  return `https://vietqr.app/img?${search.toString()}`;
}

// Vietnamese banks often concatenate prefixes/suffixes without spaces around transfer memos
const PAYMENT_CODE_REGEX = /(SLIDE[A-Z0-9]{6})/i;

export function extractPaymentCode(content: string | null | undefined): string | null {
  if (!content) return null;
  const match = content.match(PAYMENT_CODE_REGEX);
  return match ? match[1].toUpperCase() : null;
}
