# Storefront Upgrade Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Upgrade the Slide & Design Studio storefront with expandable member achievements, Bùi Nhật Cường's `Co-developer` role, automatic mobile/desktop UI adaptation, a multi-package shopping cart, customer login & order history (`/don-hang`), and automated SePay VietQR payment confirmation via webhook.

**Architecture:** Use Approach A from the spec: keep `requests` for quote-based services (adding nullable `user_id`), and introduce `orders` + `order_items` for fixed-price cart orders with server-recalculated pricing and unique `SLIDE` payment codes. Use a client-side `useDeviceType` hook for SSR-safe mobile/desktop adaptation, `CartProvider` persisted in `localStorage`, and server-only `SUPABASE_SERVICE_ROLE_KEY` exclusively inside the SePay webhook and order-status API routes.

**Tech Stack:** Next.js 16 (App Router, `cacheComponents`), React 19, TypeScript, Tailwind CSS, shadcn/ui, Supabase (`@supabase/ssr`, `@supabase/supabase-js`), Zod v4, SePay (`https://vietqr.app/img` + Webhook).

**Spec:** `docs/superpowers/specs/2026-12-14-storefront-upgrade-design.md`

## Global Constraints

- Keep all existing `/auth/*` and `/protected` routes functional.
- All user-facing copy must be in natural Vietnamese; format VND with `Intl.NumberFormat('vi-VN')`.
- Respect Next.js 16 `cacheComponents`: wrap Server Component data fetches in `<Suspense>` with fallbacks.
- Never trust client-submitted prices: recalculate all order totals from Supabase `services` and `service_addons` on the server.
- Never expose `SUPABASE_SERVICE_ROLE_KEY` or `SEPAY_WEBHOOK_SECRET` to client bundles.
- Do not commit or push git changes automatically.

## Review Focus

- `lib/supabase/proxy.ts` redirecting `/api/sepay/webhook` or `/api/orders/*` to `/auth/login` when unauthenticated (must explicitly allowlist).
- SePay webhook receiving duplicate deliveries, non-`"in"` transfers, lower-case payment codes, or underpaid amounts (must be idempotent and verify `transferAmount >= total_vnd`).
- Hydration mismatches from `useDeviceType` or `localStorage` cart loading (must initialize with deterministic SSR defaults and hydrate in `useEffect`).
- Next.js 16 `cacheComponents` build errors if `cookies()` or `createClient()` is called outside `<Suspense>` in pages like `/don-hang`.
- Member role display before the user runs the Supabase SQL migration (SQL updates DB cleanly; UI also normalizes cleanly without breaking dynamic Supabase loading).

---

### Task 1: Database Migration, Types, SePay Helpers & Proxy Allowlist

**Files:**
- Create: `supabase/migrations/002_cart_orders_sepay.sql`
- Create: `lib/sepay.ts`
- Create: `lib/supabase/admin.ts`
- Modify: `lib/types.ts`
- Modify: `lib/supabase/proxy.ts:50-60`
- Modify: `.env.example`

**Interfaces:**
- Produces in `lib/sepay.ts`:
  - `getSepayConfig(): { bank: string; acc: string; holder: string; store: string; template?: string }`
  - `generatePaymentCode(): string` (format `SLIDE` + 6 uppercase alphanumeric chars)
  - `buildSepayQrUrl(params: { amount: number; des: string; template?: string; showinfo?: boolean; fullacc?: boolean }): string`
  - `extractPaymentCode(content: string): string | null`
- Produces in `lib/supabase/admin.ts`:
  - `createAdminClient()` (uses `NEXT_PUBLIC_SUPABASE_URL` + `SUPABASE_SERVICE_ROLE_KEY`, throws clear error if missing)
- Produces in `lib/types.ts`:
  - `CartItem`, `Order`, `OrderItem`, `OrderWithItems`, `CustomerRequest`

- [ ] **Step 1:** Create `supabase/migrations/002_cart_orders_sepay.sql` with:
  - `UPDATE members SET role = 'Co-developer' WHERE full_name ILIKE '%Cường%';`
  - `ALTER TABLE requests ADD COLUMN IF NOT EXISTS user_id uuid REFERENCES auth.users(id) ON DELETE SET NULL;`
  - `CREATE TABLE IF NOT EXISTS orders (...)` and `CREATE TABLE IF NOT EXISTS order_items (...)` with indexes and RLS policies allowing authenticated users to `SELECT` their own rows.
- [ ] **Step 2:** Create `lib/sepay.ts` implementing `https://vietqr.app/img` URL builder with `bank`, `acc`, `amount`, `des`, `holder`, `store`, `showinfo=true`, `fullacc`, `template` (defaulting to `VPBank`, `0862345510`, `NGUYEN THIEN HUU`, `3D&Slide Studio` when env vars aren't overridden), plus `generatePaymentCode` and `extractPaymentCode`.
- [ ] **Step 3:** Create `lib/supabase/admin.ts` for server-only privileged operations (webhook & order creation/status).
- [ ] **Step 4:** Update `lib/types.ts`, `.env.example`, and `lib/supabase/proxy.ts` (allow `/api/sepay/webhook` and `/api/orders/`).
- [ ] **Step 5:** Verify `lib/sepay.ts` helpers with a quick `node --experimental-strip-types` assertion script (checks URL params, uppercase/lowercase code extraction, non-matching content returns `null`).

---

### Task 2: Device Detection Hook + Member Card Expand/Collapse & `Co-developer`

**Files:**
- Create: `lib/hooks/useDeviceType.ts`
- Create: `components/site/MemberCard.tsx`
- Modify: `components/site/Effects.tsx`
- Modify: `components/site/LanyardCard.tsx`
- Modify: `components/site/MembersSection.tsx`

**Interfaces:**
- Produces in `lib/hooks/useDeviceType.ts`:
  - `useDeviceType(): { device: "mobile" | "tablet" | "desktop"; isMobile: boolean; isTablet: boolean; isDesktop: boolean; isTouch: boolean; mounted: boolean }`
- Consumes: `MemberWithPortfolio` from `lib/types.ts`.

- [ ] **Step 1:** Create `lib/hooks/useDeviceType.ts` using SSR-safe defaults (`desktop`, `isTouch: false`, `mounted: false`) and updating via `window.matchMedia` listeners for viewport breakpoints (`< 768px`, `768–1023px`, `>= 1024px`) and `(pointer: coarse)`.
- [ ] **Step 2:** Update `components/site/Effects.tsx` (`TiltCard`) to disable 3D pointer tilt on touch/mobile devices via `useDeviceType`.
- [ ] **Step 3:** Update `components/site/LanyardCard.tsx` to adapt stage height (`h-[430px]` on mobile vs `h-[510px]` on desktop) via `useDeviceType`.
- [ ] **Step 4:** Create `components/site/MemberCard.tsx` with independent Expand/Collapse state for `bio` and `portfolio_items` (default collapsed with count badge and smooth chevron toggle), and update `MembersSection.tsx` to use `MemberCard`.

---

### Task 3: Cart Provider, Multi-Package Services UI & Device-Aware Cart Drawer / SePay QR Modal

**Files:**
- Create: `components/site/CartProvider.tsx`
- Create: `components/site/CartDrawer.tsx`
- Modify: `components/site/ServicesAndRequestClient.tsx`
- Modify: `app/layout.tsx`

**Interfaces:**
- Produces in `components/site/CartProvider.tsx`:
  - `CartProvider`, `useCart()` returning `{ items, itemCount, totalVnd, isOpen, openCart, closeCart, addItem, updateQuantity, removeItem, clearCart, activePayment, setActivePayment }`
- Consumes: `useDeviceType`, `createCartOrderAction` (Task 4), `formatVnd`.

- [ ] **Step 1:** Create `components/site/CartProvider.tsx` with `localStorage` persistence (`studio_cart_v1`), item deduplication by `(serviceId, sorted addonIds, isRush)`, and `activePayment` state for showing the SePay QR checkout screen.
- [ ] **Step 2:** Update `components/site/ServicesAndRequestClient.tsx`:
  - For `fixed` services: allow toggling add-ons and rush directly on the service card with live price preview and an **"Thêm vào giỏ"** button (plus visual feedback when added).
  - For `quote` services (*Poster, Bản vẽ CAD 3D*): keep **"Yêu cầu báo giá"** button scrolling to `#gui-yeu-cau`.
  - Prefill `customer_name` / `contact` in the quote form if the customer is signed in.
- [ ] **Step 3:** Create `components/site/CartDrawer.tsx`:
  - Uses `useDeviceType`: renders a **Sticky Bottom Cart Bar** + **Bottom Sheet** on mobile, and a **Slide-over Right Drawer** on desktop.
  - Shows cart items, quantity `+/-`, remove button, total VND, customer checkout fields (auto-prefilled if signed in + optional login prompt if guest), and submits via `createCartOrderAction`.
  - After order creation, switches to the **SePay QR Payment View**: displays the `vietqr.app` QR image, bank/account/amount/transfer-content copy buttons, and polls `GET /api/orders/[paymentCode]/status` every 3 seconds until `payment_status === 'paid'`, then shows a success confirmation and clears the cart.
- [ ] **Step 4:** Wrap `app/layout.tsx` children in `<CartProvider>` and render `<CartDrawer />`.

---

### Task 4: Server Actions, SePay Webhook API & Order Status API

**Files:**
- Modify: `app/actions.ts`
- Create: `app/api/sepay/webhook/route.ts`
- Create: `app/api/orders/[paymentCode]/status/route.ts`

**Interfaces:**
- Produces in `app/actions.ts`:
  - `createCartOrderAction(input): Promise<CreateOrderResult>`
- Produces API routes:
  - `POST /api/sepay/webhook`
  - `GET /api/orders/[paymentCode]/status`

- [ ] **Step 1:** Update `submitRequestAction` in `app/actions.ts` to read current user (`supabase.auth.getUser()`) and include `user_id: user?.id ?? null` when inserting into `requests` (falling back gracefully if column isn't added yet).
- [ ] **Step 2:** Add `createCartOrderAction` in `app/actions.ts`:
  - Validate customer info + items array with `zod` + honeypot check.
  - Fetch active `services` and `service_addons` from Supabase and recalculate every item's `unit_price_vnd`, `line_total_vnd`, and order `total_vnd` on the server.
  - Insert into `orders` and `order_items` (using admin client if configured, else server client) with unique `payment_code`.
  - Return `{ status: "success", paymentCode, totalVnd, qrUrl, bank, acc, holder }`.
- [ ] **Step 3:** Create `app/api/sepay/webhook/route.ts`:
  - Validate `Authorization: Apikey <SEPAY_WEBHOOK_SECRET>` (or `x-api-key`).
  - Parse JSON payload, ignore non-`"in"` transfers with `200 OK`.
  - Extract `SLIDE[A-Z0-9]{6}` from `content`, look up order in `orders` via `createAdminClient()`.
  - Verify `Number(transferAmount) >= order.total_vnd` and idempotency (`payment_status !== 'paid'` and unique `sepay_transaction_id`).
  - Update `orders` to `payment_status = 'paid'`, `sepay_transaction_id`, `paid_at`.
- [ ] **Step 4:** Create `app/api/orders/[paymentCode]/status/route.ts` returning `{ payment_code, payment_status, paid_at, total_vnd }` using `createAdminClient()` (or server client fallback).

---

### Task 5: Navbar Auth/Cart Controls & Customer Order History (`/don-hang`)

**Files:**
- Create: `components/site/NavbarAuthSlot.tsx`
- Modify: `components/site/Navbar.tsx`
- Create: `app/don-hang/page.tsx`
- Create: `components/site/OrderHistoryClient.tsx`
- Modify: `components/login-form.tsx`
- Modify: `components/sign-up-form.tsx`

**Interfaces:**
- Consumes: `useCart`, `createClient` (browser & server), `buildSepayQrUrl`, `formatVnd`.

- [ ] **Step 1:** Create `components/site/NavbarAuthSlot.tsx` showing Cart button (with item count badge) + Login link (`/auth/login`) or Account menu (links to `/don-hang` and Logout).
- [ ] **Step 2:** Integrate `NavbarAuthSlot` into `components/site/Navbar.tsx` cleanly for both desktop pill bar and mobile menu.
- [ ] **Step 3:** Create `app/don-hang/page.tsx` (wrapped in `<Suspense>` for Next.js 16 `cacheComponents`) + `components/site/OrderHistoryClient.tsx`:
  - Redirects unauthenticated visitors to `/auth/login`.
  - Fetches user's `orders` (with `order_items`) and `requests`.
  - Displays order cards with payment status badge (`Chờ thanh toán` / `Đã thanh toán`), itemized packages, and a **"Xem mã QR thanh toán"** button for pending orders.
- [ ] **Step 4:** Localize `components/login-form.tsx` and `components/sign-up-form.tsx` to clean Vietnamese matching the site's dark theme, redirecting to `/don-hang` after login.

---

### Task 6: Install Dependencies & Full Build Verification

**Files:**
- Verify entire project in `/Users/anhloi/Downloads/nextjs-with-supabase-main`

- [ ] **Step 1:** Run `npm install` in `/Users/anhloi/Downloads/nextjs-with-supabase-main`.
- [ ] **Step 2:** Run `npm run build` and `npm run lint` to confirm zero TypeScript, ESLint, or Next.js 16 `cacheComponents` errors.
- [ ] **Step 3:** Run unit verification on `lib/sepay.ts` (`buildSepayQrUrl` & `extractPaymentCode`).
- [ ] **Step 4:** Present summary of modified/created files, SQL migration instructions for Supabase, SePay webhook configuration steps, and a sample `curl` command to test webhook confirmation.
