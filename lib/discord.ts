import { formatVnd } from "./format";
import { sendAdminPushNotification } from "./web-push";

interface DiscordField {
  name: string;
  value: string;
  inline?: boolean;
}

interface DiscordEmbed {
  title: string;
  description?: string;
  color: number;
  fields?: DiscordField[];
  timestamp?: string;
  footer?: { text: string };
}

type DiscordChannel = "payment" | "progress" | "quotes" | "support";

const DEFAULT_SITE_URL = "https://3dslidestudio.vercel.app";

function getSiteUrl(): string {
  return (process.env.NEXT_PUBLIC_SITE_URL?.trim() || DEFAULT_SITE_URL).replace(
    /\/+$/,
    "",
  );
}

function getWebhookUrl(channel: DiscordChannel): string | undefined {
  const map: Record<DiscordChannel, string | undefined> = {
    payment: process.env.DISCORD_WEBHOOK_PAYMENT?.trim(),
    progress: process.env.DISCORD_WEBHOOK_PROGRESS?.trim(),
    quotes: process.env.DISCORD_WEBHOOK_QUOTES?.trim(),
    support: process.env.DISCORD_WEBHOOK_SUPPORT?.trim(),
  };
  return map[channel] || process.env.DISCORD_WEBHOOK_URL?.trim();
}

async function sendDiscordEmbed(
  channel: DiscordChannel,
  embed: DiscordEmbed,
): Promise<void> {
  const webhookUrl = getWebhookUrl(channel);
  if (!webhookUrl) return;

  try {
    await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "3D&Slide Studio Bot",
        embeds: [
          {
            ...embed,
            timestamp: new Date().toISOString(),
            footer: { text: "3D&Slide Studio • Tự động thông báo" },
          },
        ],
      }),
    });
  } catch {
    // Never block checkout or webhook response if Discord is unreachable
  }
}

export async function notifyNewCartOrder(params: {
  paymentCode: string;
  customerName: string;
  contact: string;
  totalVnd: number;
  itemsSummary: string;
  details?: string | null;
  deadline?: string | null;
}): Promise<void> {
  const fields: DiscordField[] = [
    { name: "Mã đơn", value: `\`${params.paymentCode}\``, inline: true },
    { name: "Tổng tiền", value: `**${formatVnd(params.totalVnd)}**`, inline: true },
    { name: "Trạng thái", value: "⏳ Chờ chuyển khoản SePay", inline: true },
    { name: "Khách hàng", value: params.customerName, inline: true },
    { name: "Liên hệ", value: params.contact, inline: true },
    { name: "Các gói đã chọn", value: params.itemsSummary.slice(0, 1000) },
  ];

  if (params.deadline) {
    fields.push({ name: "Hạn chót", value: params.deadline, inline: true });
  }
  if (params.details) {
    fields.push({ name: "Ghi chú", value: params.details.slice(0, 1000) });
  }

  await Promise.allSettled([
    sendDiscordEmbed("payment", {
      title: "🛒 Có đơn hàng giỏ hàng mới!",
      color: 0x7c6cff,
      fields,
    }),
    sendAdminPushNotification({
      title: `🛒 Đơn mới ${params.paymentCode} (${formatVnd(params.totalVnd)})`,
      body: `${params.customerName} • ${params.itemsSummary.slice(0, 120)}`,
      url: "/admin",
      tag: `order-${params.paymentCode}`,
    }),
  ]);
}

export async function notifyOrderPaid(params: {
  paymentCode: string;
  customerName?: string | null;
  contact?: string | null;
  totalVnd: number;
  transferAmount: number;
  txId: string;
}): Promise<void> {
  const fields: DiscordField[] = [
    { name: "Mã đơn", value: `\`${params.paymentCode}\``, inline: true },
    {
      name: "Đã nhận",
      value: `**${formatVnd(params.transferAmount)}** (đơn ${formatVnd(params.totalVnd)})`,
      inline: true,
    },
    { name: "Mã GD SePay", value: `\`${params.txId}\``, inline: true },
  ];

  if (params.customerName) {
    fields.push({ name: "Khách hàng", value: params.customerName, inline: true });
  }
  if (params.contact) {
    fields.push({ name: "Liên hệ", value: params.contact, inline: true });
  }

  await Promise.allSettled([
    sendDiscordEmbed("progress", {
      title: "✅ Đã xác nhận thanh toán — Sẵn sàng làm đơn!",
      description: `Tiền đã vào tài khoản VPBank. Nhóm bắt đầu triển khai đơn cho khách nhé! ([Mở Admin](${getSiteUrl()}/admin))`,
      color: 0x10b981,
      fields,
    }),
    sendAdminPushNotification({
      title: `✅ Đã thanh toán ${params.paymentCode} (${formatVnd(params.transferAmount)})`,
      body: `${params.customerName || "Khách hàng"} đã thanh toán xong — mở Admin để bắt đầu làm!`,
      url: "/admin",
      tag: `paid-${params.paymentCode}`,
    }),
  ]);
}

export async function notifyNewQuoteRequest(params: {
  customerName: string;
  contact: string;
  serviceName: string;
  isRush: boolean;
  details: string;
  deadline?: string | null;
}): Promise<void> {
  const fields: DiscordField[] = [
    { name: "Dịch vụ", value: params.serviceName, inline: true },
    { name: "Cần gấp", value: params.isRush ? "⚡ Có (trong ngày)" : "Không", inline: true },
    { name: "Khách hàng", value: params.customerName, inline: true },
    { name: "Liên hệ", value: params.contact, inline: true },
    { name: "Mô tả yêu cầu", value: params.details.slice(0, 1000) },
  ];

  if (params.deadline) {
    fields.push({ name: "Hạn chót", value: params.deadline, inline: true });
  }
  fields.push({
    name: "Báo giá trực tiếp trên web",
    value: `[Mở trang Admin để nhập báo giá →](${getSiteUrl()}/admin)`,
  });

  await Promise.allSettled([
    sendDiscordEmbed("quotes", {
      title: "📩 Có yêu cầu báo giá mới!",
      color: 0xf59e0b,
      fields,
    }),
    sendAdminPushNotification({
      title: `📩 Yêu cầu báo giá: ${params.serviceName}`,
      body: `${params.customerName}${params.isRush ? " (⚡ Gấp)" : ""}: ${params.details.slice(0, 120)}`,
      url: "/admin",
      tag: `quote-${Date.now()}`,
    }),
  ]);
}

export async function notifyCustomerTransferred(params: {
  paymentCode: string;
  totalVnd: number;
  customerName?: string | null;
  contact?: string | null;
}): Promise<void> {
  const siteUrl = getSiteUrl();

  const fields: DiscordField[] = [
    { name: "Mã đơn", value: `\`${params.paymentCode}\``, inline: true },
    { name: "Số tiền cần khớp", value: `**${formatVnd(params.totalVnd)}**`, inline: true },
  ];

  if (params.customerName) {
    fields.push({ name: "Khách hàng", value: params.customerName, inline: true });
  }
  if (params.contact) {
    fields.push({ name: "Liên hệ", value: params.contact, inline: true });
  }

  fields.push({
    name: "Duyệt nhanh 1 chạm",
    value: `[Mở trang Admin xác nhận đã nhận tiền →](${siteUrl}/admin)`,
  });

  await Promise.allSettled([
    sendDiscordEmbed("payment", {
      title: "🔔 Khách báo ĐÃ CHUYỂN KHOẢN!",
      description:
        "Kiểm tra app VPBank thấy tiền vào rồi thì bấm vào link bên dưới để xác nhận 1 chạm — màn hình khách sẽ tự đổi sang Đã thanh toán ngay!",
      color: 0x38bdf8,
      fields,
    }),
    sendAdminPushNotification({
      title: `🔔 Khách báo đã CK đơn ${params.paymentCode}`,
      body: `${params.customerName || "Khách"} báo đã chuyển ${formatVnd(params.totalVnd)} — bấm để duyệt 1 chạm!`,
      url: "/admin",
      tag: `transfer-${params.paymentCode}`,
    }),
  ]);
}

export async function notifyOrderStarted(params: {
  paymentCode: string;
  customerName?: string | null;
  startedBy?: string | null;
}): Promise<void> {
  const fields: DiscordField[] = [
    { name: "Mã đơn", value: `\`${params.paymentCode}\``, inline: true },
  ];
  if (params.customerName) {
    fields.push({ name: "Khách hàng", value: params.customerName, inline: true });
  }
  if (params.startedBy) {
    fields.push({ name: "Người nhận làm", value: params.startedBy, inline: true });
  }

  await sendDiscordEmbed("progress", {
    title: "🛠️ Đã bắt đầu làm đơn!",
    description: "Timeline của khách đã tự động chuyển sang mốc Đang thực hiện.",
    color: 0x6366f1,
    fields,
  });
}

export async function notifyOrderDelivered(params: {
  paymentCode: string;
  customerName?: string | null;
  contact?: string | null;
  deliveryUrl?: string | null;
  deliveryNote?: string | null;
  deliveredBy?: string | null;
}): Promise<void> {
  const fields: DiscordField[] = [
    { name: "Mã đơn", value: `\`${params.paymentCode}\``, inline: true },
  ];

  if (params.customerName) {
    fields.push({ name: "Khách hàng", value: params.customerName, inline: true });
  }
  if (params.contact) {
    fields.push({ name: "Liên hệ", value: params.contact, inline: true });
  }
  if (params.deliveredBy) {
    fields.push({ name: "Người giao", value: params.deliveredBy, inline: true });
  }
  if (params.deliveryUrl) {
    fields.push({
      name: "Link thành phẩm đã trả khách",
      value: params.deliveryUrl,
    });
  }
  if (params.deliveryNote) {
    fields.push({
      name: "Ghi chú gửi khách",
      value: params.deliveryNote.slice(0, 500),
    });
  }

  await sendDiscordEmbed("progress", {
    title: "🎉 Đã hoàn thành và giao bài!",
    description:
      "Bảo hành chỉnh sửa miễn phí 24 giờ đã bắt đầu tính từ lúc này.",
    color: 0xa855f7,
    fields,
  });
}

export async function notifySupportQuestion(params: {
  question: string;
  contact?: string | null;
}): Promise<void> {
  const fields: DiscordField[] = [
    { name: "Câu hỏi của khách", value: params.question.slice(0, 1000) },
  ];
  if (params.contact) {
    fields.push({ name: "Thông tin / Nguồn", value: params.contact.slice(0, 200) });
  }
  fields.push({
    name: "Trả lời khách ngay",
    value: `[Mở trang Admin để trả lời →](${getSiteUrl()}/admin)`,
  });

  await Promise.allSettled([
    sendDiscordEmbed("support", {
      title: "💬 Tin nhắn hỗ trợ mới — Cần Admin trả lời!",
      color: 0x38bdf8,
      fields,
    }),
    sendAdminPushNotification({
      title: "💬 Tin nhắn mới từ khách hàng",
      body: params.question.slice(0, 140),
      url: "/admin",
      tag: `support-${Date.now()}`,
    }),
  ]);
}
