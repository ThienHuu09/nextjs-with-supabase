import nodemailer from "nodemailer";
import { formatVnd } from "@/lib/format";

const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL || "https://3dslidestudio.vercel.app"
).replace(/\/$/, "");

const DEFAULT_GMAIL_USER = "3dslidestudio@gmail.com";

const FROM_EMAIL =
  process.env.RESEND_FROM_EMAIL || "3D&Slide Studio <onboarding@resend.dev>";

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/;

export function extractEmailAddress(
  ...candidates: Array<string | null | undefined>
): string | null {
  for (const raw of candidates) {
    if (!raw) continue;
    const match = raw.match(EMAIL_REGEX);
    if (match?.[0]) return match[0].toLowerCase();
  }
  return null;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderEmailShell(opts: {
  badge: string;
  heading: string;
  bodyHtml: string;
  ctaLabel: string;
  ctaHref: string;
}): string {
  return `<!doctype html>
<html lang="vi">
<body style="margin:0;padding:24px;background:#07061A;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;color:#F2F0FF;">
  <div style="max-width:560px;margin:0 auto;background:#110F33;border:1px solid rgba(169,155,255,0.28);border-radius:20px;padding:28px;">
    <div style="display:inline-block;padding:5px 12px;border-radius:999px;background:rgba(169,155,255,0.18);color:#C9C1FF;font-size:12px;font-weight:700;letter-spacing:0.04em;">
      ${escapeHtml(opts.badge)}
    </div>
    <h1 style="margin:14px 0 10px;font-size:22px;line-height:1.3;color:#FFFFFF;">
      ${escapeHtml(opts.heading)}
    </h1>
    <div style="font-size:14px;line-height:1.65;color:#D6D2F2;">
      ${opts.bodyHtml}
    </div>
    <div style="margin-top:24px;">
      <a href="${escapeHtml(opts.ctaHref)}" style="display:inline-block;padding:12px 22px;border-radius:12px;background:#C9C1FF;color:#07061A;font-size:14px;font-weight:800;text-decoration:none;">
        ${escapeHtml(opts.ctaLabel)}
      </a>
    </div>
    <p style="margin:24px 0 0;padding-top:16px;border-top:1px solid rgba(169,155,255,0.2);font-size:12px;color:#9B96C8;">
      3D&amp;Slide Studio · Slide, Poster &amp; Bản vẽ CAD 3D · <a href="${SITE_URL}" style="color:#C9C1FF;">${SITE_URL}</a>
    </p>
  </div>
</body>
</html>`;
}

async function sendViaGmailSmtp(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<boolean> {
  const rawPass = process.env.GMAIL_APP_PASSWORD?.replace(/\s+/g, "");
  if (!rawPass) return false;

  const user = (process.env.GMAIL_USER || DEFAULT_GMAIL_USER).trim();
  if (!user) return false;

  try {
    const transporter = nodemailer.createTransport({
      host: "smtp.gmail.com",
      port: 465,
      secure: true,
      auth: {
        user,
        pass: rawPass,
      },
    });

    await transporter.sendMail({
      from: `"3D&Slide Studio" <${user}>`,
      replyTo: user,
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    return true;
  } catch (err) {
    console.error("[email] Gmail SMTP send failed:", err);
    return false;
  }
}

async function sendViaResend(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<boolean> {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) return false;

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from: FROM_EMAIL,
        to: [params.to],
        reply_to: process.env.GMAIL_USER || DEFAULT_GMAIL_USER,
        subject: params.subject,
        html: params.html,
      }),
    });
    return res.ok;
  } catch (err) {
    console.error("[email] Resend send failed:", err);
    return false;
  }
}

async function sendStudioEmail(params: {
  to: string | null;
  subject: string;
  html: string;
}): Promise<boolean> {
  if (!params.to) return false;

  if (process.env.GMAIL_APP_PASSWORD) {
    const ok = await sendViaGmailSmtp({
      to: params.to,
      subject: params.subject,
      html: params.html,
    });
    if (ok) return true;
  }

  return sendViaResend({
    to: params.to,
    subject: params.subject,
    html: params.html,
  });
}

export async function sendOrderPaidEmail(params: {
  to: string | null;
  customerName: string;
  paymentCode: string;
  totalVnd: number;
  publicToken?: string | null;
}): Promise<boolean> {
  const trackUrl = params.publicToken
    ? `${SITE_URL}/don-hang/${params.publicToken}`
    : `${SITE_URL}/don-hang`;

  return sendStudioEmail({
    to: params.to,
    subject: `[3D&Slide Studio] Đã xác nhận thanh toán đơn ${params.paymentCode}`,
    html: renderEmailShell({
      badge: "ĐÃ THANH TOÁN",
      heading: `Cảm ơn ${params.customerName}, nhóm đã nhận đủ thanh toán!`,
      bodyHtml: `
        <p>Đơn hàng <strong>${escapeHtml(params.paymentCode)}</strong> với số tiền <strong>${escapeHtml(formatVnd(params.totalVnd))}</strong> đã được xác nhận thành công.</p>
        <p>Đội ngũ 3D&amp;Slide Studio sẽ bắt đầu triển khai và cập nhật tiến độ trực tiếp tại link theo dõi bên dưới.</p>
      `,
      ctaLabel: "Theo dõi tiến độ đơn hàng →",
      ctaHref: trackUrl,
    }),
  });
}

export async function sendOrderProgressEmail(params: {
  to: string | null;
  customerName: string;
  paymentCode: string;
  progressMessage: string;
  percent?: number | null;
  assignedTo?: string | null;
  publicToken?: string | null;
}): Promise<boolean> {
  const trackUrl = params.publicToken
    ? `${SITE_URL}/don-hang/${params.publicToken}`
    : `${SITE_URL}/don-hang`;

  const pct =
    typeof params.percent === "number" &&
    Number.isFinite(params.percent) &&
    params.percent >= 0 &&
    params.percent <= 100
      ? Math.round(params.percent)
      : null;

  const progressBarHtml =
    pct !== null
      ? `
        <div style="margin:14px 0 18px;">
          <div style="display:flex;justify-content:space-between;font-size:13px;font-weight:700;color:#C9C1FF;margin-bottom:6px;">
            <span>Tiến độ hoàn thiện</span>
            <span>${pct}%</span>
          </div>
          <div style="width:100%;height:10px;border-radius:999px;background:rgba(255,255,255,0.12);overflow:hidden;">
            <div style="width:${pct}%;height:100%;border-radius:999px;background:linear-gradient(90deg,#7C6CFF,#C9C1FF);"></div>
          </div>
        </div>
      `
      : "";

  const assigneeHtml = params.assignedTo
    ? `<p style="font-size:13px;color:#B7B2E6;">Thành viên phụ trách: <strong style="color:#FFFFFF;">${escapeHtml(params.assignedTo)}</strong></p>`
    : "";

  return sendStudioEmail({
    to: params.to,
    subject: `[3D&Slide Studio] Cập nhật tiến độ đơn ${params.paymentCode}${pct !== null ? ` (${pct}%)` : ""}`,
    html: renderEmailShell({
      badge: pct !== null ? `TIẾN ĐỘ ${pct}%` : "CẬP NHẬT TIẾN ĐỘ",
      heading: `Cập nhật tiến độ đơn ${params.paymentCode}`,
      bodyHtml: `
        <p>Chào <strong>${escapeHtml(params.customerName)}</strong>, nhóm gửi bạn cập nhật mới nhất cho đơn hàng <strong>${escapeHtml(params.paymentCode)}</strong>:</p>
        ${progressBarHtml}
        <p style="padding:14px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(169,155,255,0.25);color:#FFFFFF;">${escapeHtml(params.progressMessage)}</p>
        ${assigneeHtml}
        <p style="font-size:13px;color:#B7B2E6;">Bạn có thể nhấn nút bên dưới để xem chi tiết tiến độ hoặc nhắn trực tiếp cho nhóm trên trang đơn hàng.</p>
      `,
      ctaLabel: "Xem tiến độ đơn hàng →",
      ctaHref: trackUrl,
    }),
  });
}

export async function sendOrderGhnShippingEmail(params: {
  to: string | null;
  customerName: string;
  paymentCode: string;
  ghnOrderCode: string;
  shippingAddress?: string | null;
  publicToken?: string | null;
}): Promise<boolean> {
  const ghnUrl = `https://donhang.ghn.vn/?order_code=${encodeURIComponent(
    params.ghnOrderCode,
  )}`;
  const trackUrl = params.publicToken
    ? `${SITE_URL}/don-hang/${params.publicToken}`
    : `${SITE_URL}/don-hang`;

  const addrHtml = params.shippingAddress
    ? `<p style="font-size:13px;color:#B7B2E6;">Địa chỉ nhận hàng: <strong style="color:#FFFFFF;">${escapeHtml(params.shippingAddress)}</strong></p>`
    : "";

  return sendStudioEmail({
    to: params.to,
    subject: `[3D&Slide Studio] Đơn ${params.paymentCode} đã gửi Giao Hàng Nhanh (${params.ghnOrderCode})`,
    html: renderEmailShell({
      badge: "ĐANG GIAO HÀNG (GHN)",
      heading: `Đơn ${params.paymentCode} đã có mã vận đơn GHN!`,
      bodyHtml: `
        <p>Chào <strong>${escapeHtml(params.customerName)}</strong>, sản phẩm của bạn đã được bàn giao cho đơn vị vận chuyển <strong>Giao Hàng Nhanh (GHN)</strong>.</p>
        <p style="padding:14px;border-radius:12px;background:rgba(255,255,255,0.06);border:1px solid rgba(251,146,60,0.45);color:#FFFFFF;">
          Mã vận đơn GHN: <strong style="font-size:18px;letter-spacing:0.04em;color:#FDBA74;">${escapeHtml(params.ghnOrderCode)}</strong>
        </p>
        ${addrHtml}
        <p style="font-size:13px;color:#B7B2E6;">Bạn có thể bấm nút bên dưới để theo dõi hành trình giao hàng trực tiếp trên hệ thống GHN, hoặc xem trên <a href="${escapeHtml(trackUrl)}" style="color:#C9C1FF;">trang đơn hàng của bạn</a>.</p>
      `,
      ctaLabel: "Theo dõi vận đơn trên GHN →",
      ctaHref: ghnUrl,
    }),
  });
}

export async function sendOrderDeliveredEmail(params: {
  to: string | null;
  customerName: string;
  paymentCode: string;
  deliveryUrl: string;
  deliveryNote?: string | null;
  publicToken?: string | null;
}): Promise<boolean> {
  const trackUrl = params.publicToken
    ? `${SITE_URL}/don-hang/${params.publicToken}`
    : `${SITE_URL}/don-hang`;

  const noteHtml = params.deliveryNote
    ? `<p style="padding:12px;border-radius:10px;background:rgba(255,255,255,0.06);"><strong>Ghi chú từ nhóm:</strong> ${escapeHtml(params.deliveryNote)}</p>`
    : "";

  return sendStudioEmail({
    to: params.to,
    subject: `[3D&Slide Studio] Đơn ${params.paymentCode} đã hoàn thành & giao bài!`,
    html: renderEmailShell({
      badge: "ĐÃ GIAO BÀI",
      heading: `Bài của bạn (${params.paymentCode}) đã sẵn sàng!`,
      bodyHtml: `
        <p>Chào <strong>${escapeHtml(params.customerName)}</strong>, sản phẩm của bạn đã được hoàn thiện.</p>
        ${noteHtml}
        <p>Link tải bài trực tiếp: <a href="${escapeHtml(params.deliveryUrl)}" style="color:#C9C1FF;word-break:break-all;">${escapeHtml(params.deliveryUrl)}</a></p>
        <p style="font-size:13px;color:#A99BFF;">Bảo hành chỉnh sửa miễn phí 1 lần trong vòng 24 giờ kể từ lúc giao bài.</p>
      `,
      ctaLabel: "Mở trang đơn hàng & tải bài →",
      ctaHref: trackUrl,
    }),
  });
}

export async function sendQuoteReadyEmail(params: {
  to: string | null;
  customerName: string;
  serviceName: string;
  priceVnd: number;
  quoteNote?: string | null;
  paymentCode?: string | null;
}): Promise<boolean> {
  const noteHtml = params.quoteNote
    ? `<p style="padding:12px;border-radius:10px;background:rgba(255,255,255,0.06);"><strong>Ghi chú báo giá:</strong> ${escapeHtml(params.quoteNote)}</p>`
    : "";

  return sendStudioEmail({
    to: params.to,
    subject: `[3D&Slide Studio] Đã có báo giá cho yêu cầu ${params.serviceName}`,
    html: renderEmailShell({
      badge: "BÁO GIÁ MỚI",
      heading: `Báo giá cho yêu cầu ${params.serviceName}`,
      bodyHtml: `
        <p>Chào <strong>${escapeHtml(params.customerName)}</strong>, nhóm đã xem chi tiết yêu cầu của bạn.</p>
        <p>Mức giá đề xuất: <strong style="font-size:18px;color:#C9C1FF;">${escapeHtml(formatVnd(params.priceVnd))}</strong>${params.paymentCode ? ` (Mã: <strong>${escapeHtml(params.paymentCode)}</strong>)` : ""}.</p>
        ${noteHtml}
        <p>Bạn có thể vào mục Đơn hàng để xem chi tiết và quét mã QR thanh toán nếu đồng ý triển khai.</p>
      `,
      ctaLabel: "Xem báo giá & thanh toán →",
      ctaHref: `${SITE_URL}/don-hang`,
    }),
  });
}
