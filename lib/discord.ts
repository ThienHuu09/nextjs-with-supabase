import { formatVnd } from "./format";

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

async function sendDiscordEmbed(embed: DiscordEmbed): Promise<void> {
  const webhookUrl = process.env.DISCORD_WEBHOOK_URL?.trim();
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

  await sendDiscordEmbed({
    title: "🛒 Có đơn hàng giỏ hàng mới!",
    color: 0x7c6cff,
    fields,
  });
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

  await sendDiscordEmbed({
    title: "✅ SePay đã xác nhận thanh toán!",
    description: "Tiền đã vào tài khoản VPBank. Nhóm bắt đầu triển khai đơn cho khách nhé!",
    color: 0x10b981,
    fields,
  });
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

  await sendDiscordEmbed({
    title: "📩 Có yêu cầu báo giá mới!",
    color: 0xf59e0b,
    fields,
  });
}

export async function notifyCustomerTransferred(params: {
  paymentCode: string;
  totalVnd: number;
  customerName?: string | null;
  contact?: string | null;
}): Promise<void> {
  const siteUrl =
    process.env.NEXT_PUBLIC_SITE_URL?.trim() ||
    "https://nextjs-with-supabase-umber-zeta-69.vercel.app";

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

  await sendDiscordEmbed({
    title: "🔔 Khách báo ĐÃ CHUYỂN KHOẢN!",
    description:
      "Kiểm tra app VPBank thấy tiền vào rồi thì bấm vào link bên dưới để xác nhận 1 chạm — màn hình khách sẽ tự đổi sang Đã thanh toán ngay!",
    color: 0x38bdf8,
    fields,
  });
}

export async function notifyOrderDelivered(params: {
  paymentCode: string;
  customerName?: string | null;
  contact?: string | null;
  deliveryUrl: string;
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
  fields.push({
    name: "Link thành phẩm đã trả khách",
    value: params.deliveryUrl,
  });

  await sendDiscordEmbed({
    title: "🎉 Đã giao bài thành công!",
    description:
      "Đơn hàng đã hoàn tất và hiển thị nút tải bài trong trang Đơn hàng của khách.",
    color: 0xa855f7,
    fields,
  });
}
