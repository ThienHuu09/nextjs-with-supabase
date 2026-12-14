# Thiết kế nâng cấp Storefront: Expand Thành tích, Device Detection, Giỏ hàng, Đăng nhập & SePay QR

**Ngày:** 2026-12-14  
**Dự án:** `nextjs-with-supabase-main` (Slide & Design Studio — Next.js 16 App Router + Supabase + Tailwind + shadcn/ui)

---

## 1. Mục tiêu & Phạm vi

Nâng cấp trang bán dịch vụ thiết kế hiện có với 5 hạng mục chính:
1. **Đổi vai trò thành viên Bùi Nhật Cường** từ `"Thành viên"` thành `"Co-developer"`.
2. **Mở rộng / thu gọn (Expand / Collapse)** phần giới thiệu & thành tích trong thẻ thành viên để bố cục gọn và cân đối hơn.
3. **Tự động nhận diện thiết bị Điện thoại vs Máy tính** để điều chỉnh layout, tương tác (tắt tilt 3D trên cảm ứng, tối ưu Lanyard stage, giỏ hàng dạng bottom-sheet trên mobile vs drawer trên desktop).
4. **Giỏ hàng nhiều gói + Đăng nhập khách hàng** để lưu thông tin & xem lịch sử mua hàng (`/don-hang`).
5. **Thanh toán mã QR SePay tự động xác nhận** qua Webhook server-side và cập nhật trạng thái trực tiếp trên giao diện.

### Không nằm trong phạm vi (Non-goals)
- Chưa làm trang Admin quản lý đơn hàng.
- Chưa làm xuất hóa đơn PDF, chatbot, hay chuyển đổi đa ngôn ngữ.
- Không thanh toán QR ngay cho dịch vụ báo giá (`quote` như Poster, Bản vẽ CAD 3D) vì chưa có đơn giá cố định.

---

## 2. Phương án kiến trúc (Approaches)

### Các phương án đã cân nhắc
- **Phương án A (Đã chọn — Tách bảng `orders` + `order_items`, giữ nguyên `requests` cho dịch vụ báo giá):**
  - Đơn giỏ hàng gồm các gói giá cố định (`fixed`) được lưu chuẩn hóa vào `orders` và `order_items`, có mã thanh toán `payment_code`, tổng tiền tính từ server và trạng thái SePay (`pending` / `paid`).
  - Yêu cầu dịch vụ báo giá (`quote`) tiếp tục đi vào bảng `requests` như cũ, bổ sung thêm cột `user_id` (nullable) để khách đã đăng nhập vẫn xem được lịch sử trong `/don-hang`.
  - *Đánh đổi:* Cần chạy 1 file SQL migration trên Supabase SQL Editor (`supabase/migrations/002_cart_orders_sepay.sql`) và thêm biến môi trường SePay + `SUPABASE_SERVICE_ROLE_KEY`.
- **Phương án B (Gộp tất cả vào bảng `requests` hiện có):**
  - Nhét danh sách gói vào cột JSON trong `requests`. Ít bảng hơn nhưng trộn lẫn đơn đã thanh toán với yêu cầu báo giá, khó truy vấn/thống kê về sau.

---

## 3. Thiết kế chi tiết từng phần

### 3.1. Thành viên: `Co-developer` + Expand/Collapse thành tích
- **Database:** SQL migration cập nhật `UPDATE members SET role = 'Co-developer' WHERE full_name ILIKE '%Cường%';`.
- **Giao diện (`MembersSection.tsx` + client wrapper `MemberCard.tsx`):**
  - Giữ nguyên `LanyardCard` ở trên (điều chỉnh chiều cao gọn hơn trên mobile).
  - Trong thẻ thông tin bên dưới: luôn hiển thị **Tên**, **Vai trò**, nút **Xem portfolio** (nếu có `external_url`).
  - Phần **Giới thiệu (`bio`) & Thành tích (`portfolio_items`)** được bọc trong khối **Expand / Collapse** mượt mà:
    - Mặc định ở trạng thái **thu gọn** (hiển thị tóm tắt ngắn hoặc số lượng thành tích, ví dụ nút `"Xem giới thiệu & thành tích (3)"`).
    - Bấm nút để mở rộng xem toàn bộ bio + các huy hiệu thành tích, bấm lần nữa để thu gọn.
    - Mỗi thẻ thành viên đóng/mở độc lập.

### 3.2. Tự động nhận diện Điện thoại vs Máy tính (`lib/hooks/useDeviceType.ts`)
- Hook client SSR-safe kết hợp:
  - Viewport width (`< 768px` = mobile, `768px–1023px` = tablet, `>= 1024px` = desktop).
  - Pointer capability (`(pointer: coarse)` / touch detection).
- **Điều chỉnh tự động theo thiết bị:**
  - **Mobile / Touch:**
    - `TiltCard` tự tắt hiệu ứng nghiêng theo con trỏ chuột (tránh giật/lệch khi cuộn cảm ứng).
    - `LanyardCard` giảm chiều cao stage từ `510px` xuống `430px` để đỡ chiếm trọn màn hình điện thoại.
    - Giỏ hàng hiển thị thanh nổi ở đáy màn hình (**Sticky Bottom Cart Bar**) khi có sản phẩm và mở dạng **Bottom Sheet** trượt từ dưới lên, mọi nút thao tác `>= 48px`.
  - **Desktop / Pointer Fine:**
    - Giữ đầy đủ hiệu ứng `TiltCard` 3D và `LanyardCard` 510px.
    - Giỏ hàng mở dạng **Slide-over Drawer** từ cạnh phải, tích hợp nút Giỏ hàng có badge số lượng ngay trên `Navbar`.

### 3.3. Giỏ hàng nhiều gói + Tài khoản khách hàng
- **Cart Context (`components/site/CartProvider.tsx`):**
  - Lưu trạng thái giỏ hàng trong `localStorage` (`studio_cart_v1`).
  - Mỗi item trong giỏ gồm: `cartItemId`, `serviceId`, `serviceName`, `basePriceVnd`, `addonIds`, `addonNames`, `addonsTotalVnd`, `isRush`, `rushMultiplier`, `quantity`, `note` (ghi chú riêng cho gói nếu cần).
  - Hỗ trợ: thêm nhiều gói khác nhau (hoặc cùng gói nhưng cấu hình add-on/gấp khác nhau), tăng/giảm số lượng, xóa item, xóa toàn bộ giỏ.
  - Ở mục **Dịch vụ & Giá**:
    - Dịch vụ `fixed`: có khu vực chọn nhanh Add-on + Cần gấp và nút **"Thêm vào giỏ"** (hoặc chọn vào giỏ ngay).
    - Dịch vụ `quote` (*Poster, Bản vẽ CAD 3D*): nút **"Yêu cầu báo giá"** cuộn xuống form `#gui-yeu-cau` như cũ.
- **Tài khoản khách hàng & Lịch sử đơn hàng (`/don-hang`):**
  - Giữ nguyên toàn bộ route `/auth/*` và `/protected` của template; Việt hóa thân thiện hơn phần login/sign-up mà không làm hỏng luồng auth sẵn có.
  - Thêm nút **Đăng nhập** (hoặc tên/email + link **Đơn hàng của tôi** + **Đăng xuất**) trên `Navbar`.
  - **Quyết định mặc định (do agent đề xuất):** Không ép đăng nhập mới được đặt hàng; khách vãng lai vẫn thanh toán QR được, nhưng trong khung thanh toán có banner *"Đăng nhập để tự động lưu lịch sử đơn hàng & không cần nhập lại thông tin"*. Nếu đã đăng nhập, tự điền sẵn email/tên và gắn `user_id` vào đơn hàng (`orders`) lẫn yêu cầu báo giá (`requests`).
  - Trang `/don-hang`: hiển thị danh sách **Đơn hàng đã đặt (giỏ hàng + trạng thái thanh toán SePay)** và **Yêu cầu báo giá** của chính tài khoản đang đăng nhập. Nếu đơn đang `pending`, khách có thể bấm mở lại mã QR để thanh toán tiếp.

### 3.4. Thanh toán QR SePay tự động xác nhận
- **Database (`supabase/migrations/002_cart_orders_sepay.sql`):**
  - Bảng `orders`: `id`, `payment_code` (unique, vd `SLIDE8A4K2`), `user_id` (nullable FK `auth.users`), `customer_name`, `contact`, `details`, `deadline`, `total_vnd`, `payment_status` (`'pending' | 'paid' | 'expired' | 'cancelled'`), `sepay_transaction_id` (unique nullable), `paid_at`, `created_at`.
  - Bảng `order_items`: `id`, `order_id` (FK `orders` cascade), `service_id`, `service_name`, `addon_ids`, `addon_names`, `is_rush`, `quantity`, `unit_price_vnd`, `line_total_vnd`.
  - Cột `user_id` (nullable FK `auth.users`) thêm vào bảng `requests`.
  - RLS:
    - `orders` & `order_items`: `authenticated` chỉ được `SELECT` đơn của chính mình (`auth.uid() = user_id`); tạo đơn & cập nhật webhook chạy qua server client (hoặc RLS insert an toàn).
    - `requests`: `authenticated` được `SELECT` yêu cầu của chính mình (`auth.uid() = user_id`).
- **Tạo đơn (Server Action `createCartOrderAction`):**
  - Validate input bằng `zod` + honeypot chống bot.
  - Truy vấn lại `services` và `service_addons` từ Supabase để **tính lại 100% giá ở server** (tuyệt đối không tin giá từ trình duyệt).
  - Sinh `payment_code` dạng `SLIDE` + 6 ký tự `[A-Z0-9]` ngẫu nhiên.
  - Trả về `payment_code`, `total_vnd`, và URL ảnh QR SePay (`vietqr.app`):
    `https://vietqr.app/img?acc=<SEPAY_BANK_ACCOUNT>&bank=<SEPAY_BANK_NAME>&amount=<total_vnd>&des=<payment_code>&holder=<SEPAY_ACCOUNT_HOLDER>&store=<SEPAY_STORE_NAME>&showinfo=true`
- **Webhook SePay (`POST /api/sepay/webhook`):**
  - Kiểm tra header `Authorization: Apikey <SEPAY_WEBHOOK_SECRET>` (hoặc `x-api-key` fallback nếu cấu hình khác).
  - Chỉ xử lý giao dịch tiền vào (`transferType === "in"`).
  - Trích mã `SLIDE[A-Z0-9]{6}` từ `content` (không phân biệt hoa/thường).
  - Dùng Supabase Admin Client (`SUPABASE_SERVICE_ROLE_KEY`, **chỉ import ở server**) tìm đơn khớp `payment_code`, kiểm tra `transferAmount >= order.total_vnd`, chống xử lý trùng theo `sepay_transaction_id`, rồi cập nhật `payment_status = 'paid'`, `paid_at = now()`.
- **Tự động cập nhật trên UI (`GET /api/orders/[paymentCode]/status`):**
  - Giao diện QR poll endpoint này mỗi 3 giây khi đang mở; ngay khi `payment_status === 'paid'`, tự động chuyển sang màn hình **"Thanh toán thành công!"** và xóa giỏ hàng.
- **Middleware (`lib/supabase/proxy.ts`):**
  - Mở ngoại lệ không redirect sang `/auth/login` cho `/api/sepay/webhook` và `/api/orders/*`.

---

## 4. Biến môi trường cần cấu hình thêm (`.env.local` & Vercel)

```env
# Có sẵn
NEXT_PUBLIC_SUPABASE_URL=...
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=...

# Mới thêm cho SePay & Webhook (chỉ dùng ở Server, KHÔNG có tiền tố NEXT_PUBLIC_)
SUPABASE_SERVICE_ROLE_KEY=...
SEPAY_WEBHOOK_SECRET=...

# Thông tin tài khoản nhận tiền SePay (để tạo QR VietQR)
NEXT_PUBLIC_SEPAY_BANK_NAME=MBBank
NEXT_PUBLIC_SEPAY_BANK_ACCOUNT=0123456789
NEXT_PUBLIC_SEPAY_ACCOUNT_HOLDER=NGUYEN THIEN HUU
```

---

## 5. Xác minh sau khi triển khai
- Chạy `npm install` và `npm run build` đảm bảo không có lỗi TypeScript / ESLint / Next.js 16 `cacheComponents`.
- Kiểm tra giao diện trên cả desktop và mobile (expand/collapse thành tích, đổi vai trò, giỏ hàng nhiều gói, luồng tạo QR, trang `/don-hang`).
- Cung cấp lệnh `curl` giả lập webhook SePay để test xác nhận thanh toán tự động ngay tại local.
