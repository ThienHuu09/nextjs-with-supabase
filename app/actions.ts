"use server";

import { z } from "zod";
import { isAdminEmail } from "@/lib/admin-auth";
import {
  extractEmailAddress,
  sendOrderDeliveredEmail,
  sendOrderGhnShippingEmail,
  sendOrderPaidEmail,
  sendOrderProgressEmail,
  sendQuoteReadyEmail,
} from "@/lib/email";
import { getMaintenanceStatus } from "@/lib/maintenance";
import { getRushStatus } from "@/lib/rush-status";
import {
  notifyCustomerTransferred,
  notifyNewQuoteRequest,
  notifyOrderDelivered,
  notifyOrderPaid,
  notifyOrderStarted,
  notifySupportQuestion,
} from "@/lib/discord";
import { PREVIEW_SERVICES } from "@/lib/preview-data";
import {
  computePrint3dUnitPriceVnd,
  PRINT_3D_MATERIAL_MAP,
} from "@/lib/print-3d";
import { buildSepayQrUrl, generatePaymentCode, getSepayConfig } from "@/lib/sepay";
import { createAdminClient, hasAdminClientConfig } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";

export interface SubmitRequestState {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: Partial<
    Record<
      "customer_name" | "contact" | "service_id" | "details" | "deadline",
      string
    >
  >;
}

function isAllowedAttachmentUrl(url: string): boolean {
  const baseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim().replace(
    /\/+$/,
    "",
  );
  if (!baseUrl) return false;
  return url.startsWith(
    `${baseUrl}/storage/v1/object/public/order-attachments/`,
  );
}

const requestSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập họ tên của bạn.")
    .max(100, "Họ tên không được vượt quá 100 ký tự."),
  contact: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập Zalo, Instagram hoặc Email (ít nhất 3 ký tự).")
    .max(200, "Thông tin liên hệ không được vượt quá 200 ký tự."),
  service_id: z
    .string()
    .uuid("Vui lòng chọn một gói dịch vụ hợp lệ."),
  addon_ids: z
    .array(z.string().uuid("Tùy chọn đi kèm không hợp lệ."))
    .default([]),
  is_rush: z.boolean().default(false),
  details: z
    .string()
    .trim()
    .min(5, "Vui lòng mô tả yêu cầu chi tiết hơn (ít nhất 5 ký tự).")
    .max(5000, "Mô tả yêu cầu không được vượt quá 5000 ký tự."),
  deadline: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  shipping_address: z
    .string()
    .trim()
    .max(500, "Địa chỉ giao hàng không được vượt quá 500 ký tự.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  website: z.string().optional(),
});

export async function submitRequestAction(
  _prevState: SubmitRequestState,
  formData: FormData,
): Promise<SubmitRequestState> {
  // Honeypot check: bots often fill hidden fields
  const honeypot = formData.get("website");
  if (typeof honeypot === "string" && honeypot.trim().length > 0) {
    return {
      status: "success",
      message:
        "Cảm ơn bạn đã gửi yêu cầu! Nhóm sẽ liên hệ xác nhận trong thời gian sớm nhất.",
    };
  }

  const rawData = {
    customer_name: String(formData.get("customer_name") ?? ""),
    contact: String(formData.get("contact") ?? ""),
    service_id: String(formData.get("service_id") ?? ""),
    addon_ids: formData.getAll("addon_ids").map((v) => String(v)),
    is_rush:
      formData.get("is_rush") === "on" || formData.get("is_rush") === "true",
    details: String(formData.get("details") ?? ""),
    deadline: String(formData.get("deadline") ?? ""),
    website: typeof honeypot === "string" ? honeypot : "",
  };

  const parsed = requestSchema.safeParse(rawData);
  if (!parsed.success) {
    const flattened = parsed.error.flatten().fieldErrors;
    return {
      status: "error",
      message: "Vui lòng kiểm tra lại thông tin vừa nhập.",
      fieldErrors: {
        customer_name: flattened.customer_name?.[0],
        contact: flattened.contact?.[0],
        service_id: flattened.service_id?.[0],
        details: flattened.details?.[0],
        deadline: flattened.deadline?.[0],
      },
    };
  }

  let parsedDeadline: string | null = null;
  if (parsed.data.deadline) {
    const dt = new Date(parsed.data.deadline);
    if (Number.isNaN(dt.getTime())) {
      return {
        status: "error",
        message: "Hạn chót không đúng định dạng ngày giờ.",
        fieldErrors: {
          deadline: "Vui lòng chọn ngày giờ hợp lệ hoặc để trống.",
        },
      };
    }
    parsedDeadline = dt.toISOString();
  }

  if (!hasEnvVars) {
    return {
      status: "success",
      message:
        "[Chế độ xem thử] Đã nhận yêu cầu báo giá thành công! (Chưa lưu Supabase vì chưa điền .env.local.)",
    };
  }

  const supabase = await createClient();
  const [maintenance, rushStatus, { data: { user } }] = await Promise.all([
    getMaintenanceStatus(),
    getRushStatus(),
    supabase.auth.getUser(),
  ]);

  if (maintenance.maintenanceMode && !isAdminEmail(user?.email)) {
    return {
      status: "error",
      message:
        "Website hiện đang tạm bảo trì để nâng cấp. Vui lòng quay lại sau nhé!",
    };
  }

  if (
    parsed.data.is_rush &&
    rushStatus.rushOrdersPaused &&
    !isAdminEmail(user?.email)
  ) {
    return {
      status: "error",
      message:
        rushStatus.rushPausedMessage ||
        "Hiện tại nhóm đang tạm ngưng nhận đơn gấp trong ngày. Vui lòng bỏ chọn Cần gấp hoặc quay lại sau nhé!",
    };
  }

  // Verify service exists & is active on the server
  const { data: service, error: serviceError } = await supabase
    .from("services")
    .select("id, name, allows_rush")
    .eq("id", parsed.data.service_id)
    .eq("is_active", true)
    .maybeSingle();

  if (serviceError || !service) {
    return {
      status: "error",
      message: "Dịch vụ bạn chọn hiện không khả dụng. Vui lòng thử lại.",
      fieldErrors: {
        service_id: "Vui lòng chọn lại dịch vụ hợp lệ.",
      },
    };
  }

  // Filter add-ons on the server so only active add-ons of this service are saved
  let validAddonIds: string[] = [];
  if (parsed.data.addon_ids.length > 0) {
    const { data: validAddons } = await supabase
      .from("service_addons")
      .select("id")
      .eq("service_id", service.id)
      .eq("is_active", true)
      .in("id", parsed.data.addon_ids);

    validAddonIds = (validAddons ?? []).map((a) => a.id);
  }

  const safeIsRush = service.allows_rush ? parsed.data.is_rush : false;

  if (safeIsRush) {
    const rushStatus = await getRushStatus();
    if (rushStatus.rushOrdersPaused) {
      return {
        status: "error",
        message:
          rushStatus.rushPausedMessage ||
          "Nhóm đang tạm ngưng nhận đơn gấp trong ngày do lịch quá tải. Vui lòng bỏ chọn Cần gấp trong ngày nhé!",
      };
    }
  }

  const rawAttachments = String(formData.get("attachment_urls") ?? "[]");
  let parsedAttachments: Array<{ name: string; url: string; size: number }> = [];
  try {
    const arr = JSON.parse(rawAttachments);
    if (Array.isArray(arr)) {
      parsedAttachments = arr
        .slice(0, 5)
        .filter(
          (a) =>
            a &&
            typeof a.name === "string" &&
            typeof a.url === "string" &&
            isAllowedAttachmentUrl(a.url),
        )
        .map((a) => ({
          name: a.name.slice(0, 200),
          url: a.url,
          size: Number(a.size) || 0,
        }));
    }
  } catch {
    parsedAttachments = [];
  }

  const basePayload = {
    customer_name: parsed.data.customer_name,
    contact: parsed.data.contact,
    service_id: service.id,
    addon_ids: validAddonIds,
    is_rush: safeIsRush,
    details: parsed.data.details,
    deadline: parsedDeadline,
    status: "new",
    attachment_urls: parsedAttachments,
  };

  // IMPORTANT: Never chain .select() after .insert() because anon only has INSERT permission
  let insertError: { message?: string } | null = null;
  if (user) {
    const res = await supabase
      .from("requests")
      .insert({ ...basePayload, user_id: user.id });
    insertError = res.error;
    // Graceful fallback if migration adding requests.user_id hasn't been run yet
    if (insertError && insertError.message?.includes("user_id")) {
      const retry = await supabase.from("requests").insert(basePayload);
      insertError = retry.error;
    }
  } else {
    const res = await supabase.from("requests").insert(basePayload);
    insertError = res.error;
  }

  if (insertError) {
    return {
      status: "error",
      message:
        "Không thể gửi yêu cầu lúc này do lỗi kết nối. Bạn vui lòng thử lại sau ít phút.",
    };
  }

  await notifyNewQuoteRequest({
    customerName: parsed.data.customer_name,
    contact: parsed.data.contact,
    serviceName: service.name || "Dịch vụ theo yêu cầu",
    isRush: safeIsRush,
    details: parsed.data.details,
    deadline: parsed.data.deadline ?? null,
  });

  return {
    status: "success",
    message:
      "Cảm ơn bạn đã gửi yêu cầu! Nhóm đã nhận thông tin và sẽ liên hệ lại với bạn sớm nhất.",
  };
}

// ============================================================
// CART ORDER + SEPAY QR CHECKOUT ACTION
// ============================================================

const print3dItemSchema = z.object({
  materialId: z.enum(["pla", "petg", "abs", "tpu"]),
  color: z.string().trim().min(1).max(60),
  infill: z.number().int().min(5).max(100),
  layerHeight: z.number().min(0.08).max(0.4),
  weightGrams: z.number().min(1).max(20000),
  fileName: z.string().trim().min(1).max(200),
  fileUrl: z
    .string()
    .url()
    .refine((u) => isAllowedAttachmentUrl(u), {
      message: "Đường dẫn file 3D không hợp lệ.",
    })
    .optional()
    .nullable(),
  fileSize: z.number().nonnegative().max(50 * 1024 * 1024).optional(),
  dimensionsMm: z
    .object({
      x: z.number().nonnegative(),
      y: z.number().nonnegative(),
      z: z.number().nonnegative(),
    })
    .optional()
    .nullable(),
});

const cartOrderItemSchema = z.object({
  serviceId: z.union([
    z.literal("print-3d"),
    z.string().uuid("Gói dịch vụ không hợp lệ."),
  ]),
  addonIds: z.array(z.string().uuid()).default([]),
  isRush: z.boolean().default(false),
  quantity: z.number().int().min(1).max(20),
  print3d: print3dItemSchema.optional(),
});

const attachmentSchema = z.object({
  name: z.string().trim().min(1).max(200),
  url: z
    .string()
    .url()
    .refine((u) => isAllowedAttachmentUrl(u), {
      message: "Đường dẫn tệp đính kèm không hợp lệ.",
    }),
  size: z.number().nonnegative().max(50 * 1024 * 1024),
});

const createCartOrderSchema = z.object({
  customer_name: z
    .string()
    .trim()
    .min(1, "Vui lòng nhập họ tên của bạn.")
    .max(100, "Họ tên không được vượt quá 100 ký tự."),
  contact: z
    .string()
    .trim()
    .min(3, "Vui lòng nhập Zalo, Instagram hoặc Email (ít nhất 3 ký tự).")
    .max(200, "Thông tin liên hệ không được vượt quá 200 ký tự."),
  details: z
    .string()
    .trim()
    .max(5000, "Ghi chú không được vượt quá 5000 ký tự.")
    .optional()
    .default(""),
  deadline: z
    .string()
    .trim()
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  shipping_address: z
    .string()
    .trim()
    .max(500, "Địa chỉ giao hàng không được vượt quá 500 ký tự.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val : undefined)),
  website: z.string().optional(),
  voucherCode: z
    .string()
    .trim()
    .max(32, "Mã voucher không hợp lệ.")
    .optional()
    .transform((val) => (val && val.length > 0 ? val.toUpperCase() : undefined)),
  attachments: z.array(attachmentSchema).max(5).optional().default([]),
  items: z
    .array(cartOrderItemSchema)
    .min(1, "Giỏ hàng đang trống. Vui lòng chọn ít nhất 1 gói dịch vụ.")
    .max(20, "Tối đa 20 mục trong một đơn hàng."),
});

export type CreateCartOrderInput = z.input<typeof createCartOrderSchema>;

export interface CreateCartOrderResult {
  status: "success" | "error";
  message?: string;
  paymentCode?: string;
  publicToken?: string;
  totalVnd?: number;
  qrUrl?: string;
  bank?: string;
  acc?: string;
  holder?: string;
  store?: string;
}

export async function createCartOrderAction(
  input: CreateCartOrderInput,
): Promise<CreateCartOrderResult> {
  if (input.website && input.website.trim().length > 0) {
    return {
      status: "error",
      message: "Yêu cầu không hợp lệ.",
    };
  }

  const parsed = createCartOrderSchema.safeParse(input);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0]?.message;
    return {
      status: "error",
      message: firstIssue || "Vui lòng kiểm tra lại thông tin đặt hàng.",
    };
  }

  let parsedDeadline: string | null = null;
  if (parsed.data.deadline) {
    const dt = new Date(parsed.data.deadline);
    if (Number.isNaN(dt.getTime())) {
      return {
        status: "error",
        message: "Hạn chót không đúng định dạng ngày giờ.",
      };
    }
    parsedDeadline = dt.toISOString();
  }

  // Local preview mode without Supabase keys: compute price from PREVIEW_SERVICES and return real SePay QR
  if (!hasEnvVars) {
    let previewTotal = 0;
    for (const item of parsed.data.items) {
      if (item.serviceId === "print-3d" && item.print3d) {
        previewTotal +=
          computePrint3dUnitPriceVnd(
            item.print3d.materialId,
            item.print3d.weightGrams,
          ) * item.quantity;
        continue;
      }
      const svc = PREVIEW_SERVICES.find((s) => s.id === item.serviceId);
      if (!svc || svc.price_type !== "fixed" || svc.price_vnd === null) {
        return {
          status: "error",
          message: "Gói trong giỏ hàng không hợp lệ.",
        };
      }
      const addonSum = svc.addons
        .filter((a) => item.addonIds.includes(a.id))
        .reduce((sum, a) => sum + a.price_vnd, 0);
      const multiplier =
        svc.allows_rush && item.isRush ? Number(svc.rush_multiplier || 2) : 1;
      previewTotal +=
        Math.round((svc.price_vnd + addonSum) * multiplier) * item.quantity;
    }

    const paymentCode = generatePaymentCode();
    const cfg = getSepayConfig();
    return {
      status: "success",
      paymentCode,
      totalVnd: previewTotal,
      qrUrl: buildSepayQrUrl({
        amount: previewTotal,
        des: paymentCode,
        showinfo: true,
      }),
      bank: cfg.bank,
      acc: cfg.acc,
      holder: cfg.holder,
      store: cfg.store,
    };
  }

  const supabase = await createClient();
  const [maintenance, rushStatus, { data: { user } }] = await Promise.all([
    getMaintenanceStatus(),
    getRushStatus(),
    supabase.auth.getUser(),
  ]);

  if (maintenance.maintenanceMode && !isAdminEmail(user?.email)) {
    return {
      status: "error",
      message:
        "Website hiện đang tạm bảo trì để nâng cấp. Vui lòng quay lại sau nhé!",
    };
  }

  if (
    rushStatus.rushOrdersPaused &&
    parsed.data.items.some((item) => item.isRush)
  ) {
    return {
      status: "error",
      message:
        rushStatus.rushPausedMessage ||
        "Nhóm hiện đang tạm ngưng nhận đơn gấp trong ngày. Vui lòng bỏ gói Cần gấp trong giỏ hàng và đặt lại nhé!",
    };
  }

  const standardServiceIds = Array.from(
    new Set(
      parsed.data.items
        .map((item) => item.serviceId)
        .filter((id) => id !== "print-3d"),
    ),
  );
  const hasPrint3dItems = parsed.data.items.some(
    (item) => item.serviceId === "print-3d",
  );

  const [servicesRes, addonsRes, cad3dServiceRes] = await Promise.all([
    standardServiceIds.length > 0
      ? supabase
          .from("services")
          .select("id, name, price_type, price_vnd, allows_rush, rush_multiplier")
          .eq("is_active", true)
          .in("id", standardServiceIds)
      : Promise.resolve({ data: [], error: null }),
    standardServiceIds.length > 0
      ? supabase
          .from("service_addons")
          .select("id, service_id, name, price_vnd")
          .eq("is_active", true)
          .in("service_id", standardServiceIds)
      : Promise.resolve({ data: [], error: null }),
    hasPrint3dItems
      ? supabase
          .from("services")
          .select("id")
          .eq("slug", "cad-3d")
          .maybeSingle()
      : Promise.resolve({ data: null, error: null }),
  ]);

  if (servicesRes.error || !servicesRes.data) {
    return {
      status: "error",
      message: "Không thể tải bảng giá từ hệ thống. Vui lòng thử lại.",
    };
  }

  const fallbackPrint3dServiceId =
    (cad3dServiceRes.data?.id as string | undefined) ||
    "51b8ec6f-66aa-4d18-a02b-2599db6f12ca";

  const serviceMap = new Map(servicesRes.data.map((s) => [s.id, s]));
  const addonsByService = new Map<
    string,
    Array<{ id: string; service_id: string; name: string; price_vnd: number }>
  >();

  for (const addon of addonsRes.data ?? []) {
    const list = addonsByService.get(addon.service_id) ?? [];
    list.push(addon);
    addonsByService.set(addon.service_id, list);
  }

  const computedItems: Array<{
    service_id: string;
    service_name: string;
    addon_ids: string[];
    addon_names: string[];
    is_rush: boolean;
    quantity: number;
    unit_price_vnd: number;
    line_total_vnd: number;
  }> = [];

  const mergedAttachments = [...parsed.data.attachments];
  let totalVnd = 0;

  for (const item of parsed.data.items) {
    if (item.serviceId === "print-3d") {
      const cfg = item.print3d;
      if (!cfg) {
        return {
          status: "error",
          message: "Thiếu thông số mô hình in 3D. Vui lòng cấu hình lại.",
        };
      }
      const mat = PRINT_3D_MATERIAL_MAP[cfg.materialId];
      const unitPrice = computePrint3dUnitPriceVnd(
        cfg.materialId,
        cfg.weightGrams,
      );
      const lineTotal = unitPrice * item.quantity;
      const dimLabel = cfg.dimensionsMm
        ? `${cfg.dimensionsMm.x}×${cfg.dimensionsMm.y}×${cfg.dimensionsMm.z}mm`
        : null;

      totalVnd += lineTotal;
      computedItems.push({
        service_id: fallbackPrint3dServiceId,
        service_name: `In 3D: ${cfg.fileName}`,
        addon_ids: [],
        addon_names: [
          `${mat.name} (${new Intl.NumberFormat("vi-VN").format(mat.pricePerGram)}đ/g)`,
          `Màu: ${cfg.color}`,
          `Infill ${cfg.infill}%`,
          `Lớp ${cfg.layerHeight.toFixed(2)}mm`,
          `~${cfg.weightGrams}g`,
          ...(dimLabel ? [dimLabel] : []),
        ],
        is_rush: false,
        quantity: item.quantity,
        unit_price_vnd: unitPrice,
        line_total_vnd: lineTotal,
      });

      if (
        cfg.fileUrl &&
        !mergedAttachments.some((a) => a.url === cfg.fileUrl)
      ) {
        mergedAttachments.push({
          name: cfg.fileName,
          url: cfg.fileUrl,
          size: cfg.fileSize ?? 0,
        });
      }
      continue;
    }

    const svc = serviceMap.get(item.serviceId);
    if (!svc || svc.price_type !== "fixed" || svc.price_vnd === null) {
      return {
        status: "error",
        message:
          "Một gói trong giỏ hàng không hỗ trợ thanh toán cố định hoặc đã ngừng mở.",
      };
    }

    const serviceAddons = addonsByService.get(svc.id) ?? [];
    const selectedAddons = serviceAddons.filter((a) =>
      item.addonIds.includes(a.id),
    );
    const addonSum = selectedAddons.reduce((sum, a) => sum + a.price_vnd, 0);
    const safeRush = svc.allows_rush ? item.isRush : false;
    const multiplier = safeRush ? Number(svc.rush_multiplier || 2) : 1;
    const unitPrice = Math.round((svc.price_vnd + addonSum) * multiplier);
    const lineTotal = unitPrice * item.quantity;

    totalVnd += lineTotal;
    computedItems.push({
      service_id: svc.id,
      service_name: svc.name,
      addon_ids: selectedAddons.map((a) => a.id),
      addon_names: selectedAddons.map((a) => a.name),
      is_rush: safeRush,
      quantity: item.quantity,
      unit_price_vnd: unitPrice,
      line_total_vnd: lineTotal,
    });
  }

  if (totalVnd <= 0) {
    return {
      status: "error",
      message: "Tổng giá trị đơn hàng không hợp lệ.",
    };
  }

  const dbClient = hasAdminClientConfig() ? createAdminClient() : supabase;

  // Validate optional voucher on the server (never trust client discount)
  let appliedVoucherId: string | null = null;
  let appliedVoucherCode: string | null = null;
  let appliedDiscountPercent = 0;
  let appliedDiscountVnd = 0;
  let appliedVoucherUsedCount = 0;

  if (parsed.data.voucherCode) {
    const { data: voucherRow, error: voucherErr } = await dbClient
      .from("vouchers")
      .select("id, code, discount_percent, max_uses, used_count, expires_at, is_active")
      .eq("code", parsed.data.voucherCode)
      .maybeSingle();

    if (voucherErr || !voucherRow) {
      return {
        status: "error",
        message: "Mã voucher không tồn tại hoặc đã bị xóa.",
      };
    }
    if (!voucherRow.is_active) {
      return {
        status: "error",
        message: "Mã voucher này hiện đang tạm ngưng.",
      };
    }
    if (
      voucherRow.expires_at &&
      new Date(voucherRow.expires_at).getTime() < Date.now()
    ) {
      return {
        status: "error",
        message: "Mã voucher này đã hết hạn sử dụng.",
      };
    }
    if (
      voucherRow.max_uses !== null &&
      voucherRow.used_count >= voucherRow.max_uses
    ) {
      return {
        status: "error",
        message: "Mã voucher này đã hết lượt sử dụng.",
      };
    }

    appliedVoucherId = voucherRow.id;
    appliedVoucherCode = voucherRow.code;
    appliedDiscountPercent = Number(voucherRow.discount_percent) || 0;
    appliedVoucherUsedCount = Number(voucherRow.used_count) || 0;
    appliedDiscountVnd = Math.round((totalVnd * appliedDiscountPercent) / 100);
    totalVnd = Math.max(0, totalVnd - appliedDiscountVnd);
  }

  const paymentCode = generatePaymentCode();
  const orderId = crypto.randomUUID();
  const publicToken = crypto.randomUUID();

  let { error: orderError } = await dbClient.from("cart_orders").insert({
    id: orderId,
    payment_code: paymentCode,
    public_token: publicToken,
    user_id: user?.id ?? null,
    customer_name: parsed.data.customer_name,
    contact: parsed.data.contact,
    details: parsed.data.details || null,
    deadline: parsedDeadline,
    shipping_address: parsed.data.shipping_address ?? null,
    total_vnd: totalVnd,
    voucher_code: appliedVoucherCode,
    discount_percent: appliedDiscountPercent,
    discount_vnd: appliedDiscountVnd,
    payment_status: "pending",
    fulfillment_status: "waiting_payment",
    attachment_urls: mergedAttachments,
  });

  // Fallback if voucher columns haven't been added by migration yet
  if (orderError && orderError.message?.includes("voucher_code")) {
    const retryVoucher = await dbClient.from("cart_orders").insert({
      id: orderId,
      payment_code: paymentCode,
      public_token: publicToken,
      user_id: user?.id ?? null,
      customer_name: parsed.data.customer_name,
      contact: parsed.data.contact,
      details: parsed.data.details || null,
      deadline: parsedDeadline,
      total_vnd: totalVnd,
      payment_status: "pending",
      fulfillment_status: "waiting_payment",
      attachment_urls: mergedAttachments,
    });
    orderError = retryVoucher.error;
  }

  // Fallback if migration 007 hasn't added public_token yet
  if (orderError && orderError.message?.includes("public_token")) {
    const retry = await dbClient.from("cart_orders").insert({
      id: orderId,
      payment_code: paymentCode,
      user_id: user?.id ?? null,
      customer_name: parsed.data.customer_name,
      contact: parsed.data.contact,
      details: parsed.data.details || null,
      deadline: parsedDeadline,
      total_vnd: totalVnd,
      payment_status: "pending",
    });
    orderError = retry.error;
  }

  if (orderError) {
    return {
      status: "error",
      message: `Không thể tạo đơn hàng lúc này (${orderError.code || "DB_ERROR"}). Vui lòng chạy file SQL migration trên Supabase.`,
    };
  }

  // Increment voucher used_count after order is created
  if (appliedVoucherId) {
    await dbClient
      .from("vouchers")
      .update({ used_count: appliedVoucherUsedCount + 1 })
      .eq("id", appliedVoucherId);
  }

  const { error: itemsError } = await dbClient.from("cart_order_items").insert(
    computedItems.map((ci) => ({
      order_id: orderId,
      ...ci,
    })),
  );

  if (itemsError) {
    return {
      status: "error",
      message: "Đã tạo đơn nhưng chưa lưu được chi tiết gói. Vui lòng thử lại.",
    };
  }

  // Record "created" event when admin client is available
  if (hasAdminClientConfig()) {
    await dbClient
      .from("cart_order_events")
      .insert({
        order_id: orderId,
        type: "created",
        message: "Khách tạo đơn hàng mới",
        actor_id: user?.id ?? null,
      })
      .then(() => undefined, () => undefined);
  }

  const cfg = getSepayConfig();
  const qrUrl = buildSepayQrUrl({
    amount: totalVnd,
    des: paymentCode,
    showinfo: true,
  });

  // Note: Unpaid orders are intentionally NOT sent to Discord to avoid spam;
  // Discord #thanh-toan is notified only when the customer clicks "Tôi đã chuyển khoản".
  return {
    status: "success",
    paymentCode,
    publicToken,
    totalVnd,
    qrUrl,
    bank: cfg.bank,
    acc: cfg.acc,
    holder: cfg.holder,
    store: cfg.store,
  };
}

// ============================================================
// CUSTOMER "I HAVE TRANSFERRED" & ADMIN 1-CLICK CONFIRM ACTIONS
// ============================================================

export async function notifyCustomerTransferredAction(params: {
  paymentCode: string;
  totalVnd: number;
  customerName?: string;
  contact?: string;
}): Promise<{ ok: boolean; message: string }> {
  const code = params.paymentCode.trim().toUpperCase();
  if (!/^SLIDE[A-Z0-9]{6}$/.test(code)) {
    return { ok: false, message: "Mã đơn hàng không hợp lệ." };
  }

  let verifiedTotalVnd = params.totalVnd;
  let resolvedName = params.customerName?.trim().slice(0, 100) || null;
  let resolvedContact = params.contact?.trim().slice(0, 200) || null;

  if (hasEnvVars) {
    const supabase = await createClient();
    const { data: rpcRows } = await supabase.rpc("get_order_payment_status", {
      p_payment_code: code,
    });
    const orderRow =
      Array.isArray(rpcRows) && rpcRows.length > 0
        ? (rpcRows[0] as {
            payment_status: string;
            total_vnd: number;
          })
        : null;

    if (!orderRow) {
      return { ok: false, message: "Không tìm thấy đơn hàng để xác nhận." };
    }
    if (orderRow.payment_status !== "pending") {
      return {
        ok: false,
        message: "Đơn hàng này không còn ở trạng thái chờ thanh toán.",
      };
    }
    // Always trust server-side total_vnd instead of client-supplied amount
    verifiedTotalVnd = Number(orderRow.total_vnd);

    if (!resolvedName || !resolvedContact) {
      const { data: detailRow } = await supabase
        .from("cart_orders")
        .select("customer_name, contact")
        .eq("payment_code", code)
        .maybeSingle();
      if (detailRow) {
        resolvedName =
          resolvedName || (detailRow.customer_name as string | null);
        resolvedContact =
          resolvedContact || (detailRow.contact as string | null);
      }
    }
  }

  await notifyCustomerTransferred({
    paymentCode: code,
    totalVnd: verifiedTotalVnd,
    customerName: resolvedName,
    contact: resolvedContact,
  });

  return {
    ok: true,
    message:
      "Đã báo nhóm kiểm tra chuyển khoản! Màn hình sẽ tự động đổi sang Đã thanh toán ngay khi nhóm bấm xác nhận.",
  };
}

export async function confirmOrderPaidAction(orderId: string): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!z.string().uuid().safeParse(orderId).success) {
    return { ok: false, message: "ID đơn hàng không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền xác nhận đơn hàng." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { data: order, error: findErr } = await db
    .from("cart_orders")
    .select(
      "id, payment_code, public_token, user_id, customer_name, contact, total_vnd, payment_status",
    )
    .eq("id", orderId)
    .maybeSingle();

  if (findErr || !order) {
    return {
      ok: false,
      message: "Không tìm thấy đơn hàng hoặc thiếu quyền cập nhật trên Supabase.",
    };
  }

  if (order.payment_status === "paid") {
    return { ok: true, message: "Đơn hàng này đã được xác nhận trước đó." };
  }

  const txId = `manual-${user.email?.split("@")[0] || "admin"}-${Date.now()}`;
  const { data: updatedRows, error: updateErr } = await db
    .from("cart_orders")
    .update({
      payment_status: "paid",
      fulfillment_status: "paid_waiting",
      sepay_transaction_id: txId,
      paid_at: new Date().toISOString(),
    })
    .eq("id", order.id)
    .eq("payment_status", "pending")
    .select("id");

  if (updateErr) {
    return {
      ok: false,
      message: `Không thể cập nhật trạng thái đơn (${updateErr.code || "DB_ERROR"}). Hãy đảm bảo đã chạy file SQL 007_order_progress_timeline.sql trên Supabase.`,
    };
  }

  if (!updatedRows || updatedRows.length === 0) {
    return { ok: true, message: "Đơn hàng này đã được xác nhận trước đó." };
  }

  await db
    .from("cart_order_events")
    .insert({
      order_id: order.id,
      type: "paid",
      message: "Admin xác nhận thủ công",
      actor_id: user.id,
    })
    .then(() => undefined, () => undefined);

  await db
    .from("requests")
    .update({ status: "in_progress" })
    .eq("quote_payment_code", order.payment_code)
    .then(() => undefined, () => undefined);

  await notifyOrderPaid({
    paymentCode: order.payment_code,
    customerName: order.customer_name,
    contact: order.contact,
    totalVnd: order.total_vnd,
    transferAmount: order.total_vnd,
    txId,
  });

  // Auto-notify customer via Resend Email (non-blocking)
  let paidProfileEmail: string | null = null;
  if (order.user_id) {
    const { data: prof } = await db
      .from("profiles")
      .select("email")
      .eq("id", order.user_id)
      .maybeSingle();
    paidProfileEmail = (prof?.email as string | null) ?? null;
  }
  await sendOrderPaidEmail({
    to: extractEmailAddress(order.contact, paidProfileEmail),
    customerName: order.customer_name,
    paymentCode: order.payment_code,
    totalVnd: order.total_vnd,
    publicToken: (order.public_token as string | null) ?? null,
  });

  return {
    ok: true,
    message: `Đã xác nhận thanh toán cho đơn ${order.payment_code}!`,
  };
}

export async function startOrderWorkAction(
  orderId: string,
  assignedTo?: string | null,
): Promise<{
  ok: boolean;
  message: string;
  assignedTo?: string | null;
}> {
  if (!z.string().uuid().safeParse(orderId).success) {
    return { ok: false, message: "ID đơn hàng không hợp lệ." };
  }

  const cleanAssignee = assignedTo?.trim() || null;
  if (cleanAssignee && !ALLOWED_ASSIGNEES.has(cleanAssignee)) {
    return { ok: false, message: "Người phụ trách không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền thao tác đơn hàng." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { data: order, error: findErr } = await db
    .from("cart_orders")
    .select(
      "id, payment_code, public_token, user_id, customer_name, contact, payment_status, fulfillment_status, assigned_to",
    )
    .eq("id", orderId)
    .maybeSingle();

  if (findErr || !order) {
    return { ok: false, message: "Không tìm thấy đơn hàng." };
  }

  if (order.payment_status !== "paid" || order.fulfillment_status !== "paid_waiting") {
    return {
      ok: false,
      message: "Chỉ có thể bắt đầu làm các đơn ở trạng thái Đã thanh toán (chờ làm).",
    };
  }

  const finalAssignee = cleanAssignee || (order.assigned_to as string | null);
  if (!finalAssignee) {
    return {
      ok: false,
      message: "Vui lòng chọn 1 người phụ trách trọn gói (Hữu / Cường / Khánh) trước khi bắt đầu làm!",
    };
  }

  const nowIso = new Date().toISOString();
  const { data: updatedRows, error: updateErr } = await db
    .from("cart_orders")
    .update({
      fulfillment_status: "in_progress",
      started_at: nowIso,
      assigned_to: finalAssignee,
    })
    .eq("id", order.id)
    .eq("payment_status", "paid")
    .eq("fulfillment_status", "paid_waiting")
    .select("id");

  if (updateErr) {
    return {
      ok: false,
      message: `Không thể chuyển trạng thái bắt đầu làm (${updateErr.code || "DB_ERROR"}).`,
    };
  }

  if (!updatedRows || updatedRows.length === 0) {
    return { ok: false, message: "Đơn này đã được bắt đầu làm trước đó." };
  }

  await db
    .from("cart_order_events")
    .insert({
      order_id: order.id,
      type: "started",
      message: `${finalAssignee} nhận làm trọn gói đơn hàng`,
      actor_id: user.id,
    })
    .then(() => undefined, () => undefined);

  await notifyOrderStarted({
    paymentCode: order.payment_code,
    customerName: order.customer_name,
    startedBy: `${finalAssignee} (phụ trách trọn gói)`,
  });

  // Auto-notify customer via Email that work has started
  let startedProfileEmail: string | null = null;
  if (order.user_id) {
    const { data: prof } = await db
      .from("profiles")
      .select("email")
      .eq("id", order.user_id)
      .maybeSingle();
    startedProfileEmail = (prof?.email as string | null) ?? null;
  }
  await sendOrderProgressEmail({
    to: extractEmailAddress(order.contact, startedProfileEmail),
    customerName: order.customer_name,
    paymentCode: order.payment_code,
    progressMessage: `Thành viên ${finalAssignee} đã tiếp nhận và bắt đầu thực hiện đơn hàng của bạn. Chúng mình sẽ tiếp tục cập nhật tiến độ và gửi bài đúng hẹn.`,
    percent: 15,
    assignedTo: finalAssignee,
    publicToken: (order.public_token as string | null) ?? null,
  });

  return {
    ok: true,
    assignedTo: finalAssignee,
    message: `${finalAssignee} đã bắt đầu làm trọn gói đơn ${order.payment_code}!`,
  };
}

export async function sendOrderProgressUpdateAction(params: {
  orderId: string;
  progressMessage: string;
  percent?: number | null;
}): Promise<{ ok: boolean; message: string; emailed?: boolean }> {
  if (!z.string().uuid().safeParse(params.orderId).success) {
    return { ok: false, message: "ID đơn hàng không hợp lệ." };
  }

  const cleanMsg = params.progressMessage.trim().slice(0, 1000);
  if (cleanMsg.length < 2) {
    return { ok: false, message: "Vui lòng nhập nội dung báo cáo tiến độ." };
  }

  const cleanPercent =
    typeof params.percent === "number" &&
    Number.isFinite(params.percent) &&
    params.percent >= 0 &&
    params.percent <= 100
      ? Math.round(params.percent)
      : null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền gửi báo cáo tiến độ." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { data: order, error: findErr } = await db
    .from("cart_orders")
    .select(
      "id, payment_code, public_token, user_id, customer_name, contact, assigned_to",
    )
    .eq("id", params.orderId)
    .maybeSingle();

  if (findErr || !order) {
    return { ok: false, message: "Không tìm thấy đơn hàng." };
  }

  const eventText =
    cleanPercent !== null ? `[${cleanPercent}%] ${cleanMsg}` : cleanMsg;

  await db
    .from("cart_order_events")
    .insert({
      order_id: order.id,
      type: "progress",
      message: eventText,
      actor_id: user.id,
    })
    .then(() => undefined, () => undefined);

  let profileEmail: string | null = null;
  if (order.user_id) {
    const { data: prof } = await db
      .from("profiles")
      .select("email")
      .eq("id", order.user_id)
      .maybeSingle();
    profileEmail = (prof?.email as string | null) ?? null;
  }

  const recipient = extractEmailAddress(order.contact, profileEmail);
  const emailed = recipient
    ? await sendOrderProgressEmail({
        to: recipient,
        customerName: order.customer_name,
        paymentCode: order.payment_code,
        progressMessage: cleanMsg,
        percent: cleanPercent,
        assignedTo: (order.assigned_to as string | null) ?? null,
        publicToken: (order.public_token as string | null) ?? null,
      })
    : false;

  if (!recipient) {
    return {
      ok: true,
      emailed: false,
      message: `Đã lưu tiến độ lên đơn ${order.payment_code} (đơn chưa có địa chỉ email khách để gửi mail).`,
    };
  }

  return {
    ok: true,
    emailed,
    message: emailed
      ? `Đã gửi báo cáo tiến độ cho đơn ${order.payment_code} tới ${recipient}!`
      : `Đã lưu tiến độ lên đơn ${order.payment_code} (chưa gửi được email — kiểm tra GMAIL_APP_PASSWORD).`,
  };
}

export async function cancelOrderAction(orderId: string): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!z.string().uuid().safeParse(orderId).success) {
    return { ok: false, message: "ID đơn hàng không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền hủy đơn hàng." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { error } = await db
    .from("cart_orders")
    .update({ payment_status: "cancelled", fulfillment_status: "cancelled" })
    .eq("id", orderId)
    .eq("payment_status", "pending");

  if (error) {
    return {
      ok: false,
      message: `Không thể hủy đơn (${error.code || "DB_ERROR"}).`,
    };
  }

  return { ok: true, message: "Đã hủy đơn hàng chưa thanh toán." };
}

export async function expireStaleOrdersAction(): Promise<{
  ok: boolean;
  message: string;
  count?: number;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền thực hiện thao tác này." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const cutoffIso = new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString();

  const { data, error } = await db
    .from("cart_orders")
    .update({ payment_status: "expired", fulfillment_status: "cancelled" })
    .eq("payment_status", "pending")
    .lt("created_at", cutoffIso)
    .select("id");

  if (error) {
    return {
      ok: false,
      message: `Không thể dọn đơn quá hạn (${error.code || "DB_ERROR"}).`,
    };
  }

  const count = data?.length ?? 0;
  return {
    ok: true,
    count,
    message:
      count > 0
        ? `Đã chuyển ${count} đơn quá 24 giờ chưa thanh toán sang trạng thái Hết hạn.`
        : "Không có đơn nào quá 24 giờ chưa thanh toán.",
  };
}

export async function updateRequestStatusAction(
  requestId: string,
  status: "contacted" | "completed" | "cancelled",
): Promise<{ ok: boolean; message: string }> {
  if (!z.string().uuid().safeParse(requestId).success) {
    return { ok: false, message: "ID yêu cầu không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền cập nhật yêu cầu này." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db
    .from("requests")
    .update({ status })
    .eq("id", requestId);

  if (error) {
    return {
      ok: false,
      message: `Không thể cập nhật yêu cầu (${error.code || "DB_ERROR"}).`,
    };
  }

  const labels: Record<typeof status, string> = {
    contacted: "Đã đánh dấu: Đã liên hệ báo giá.",
    completed: "Đã đánh dấu: Hoàn thành.",
    cancelled: "Đã đánh dấu: Đã hủy.",
  };
  return { ok: true, message: labels[status] };
}

export async function deleteRequestAction(
  requestId: string,
): Promise<{ ok: boolean; message: string }> {
  if (!z.string().uuid().safeParse(requestId).success) {
    return { ok: false, message: "ID yêu cầu không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền xóa yêu cầu này." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db.from("requests").delete().eq("id", requestId);

  if (error) {
    return {
      ok: false,
      message: `Không thể xóa yêu cầu (${error.code || "DB_ERROR"}).`,
    };
  }

  return { ok: true, message: "Đã xóa yêu cầu báo giá." };
}

export async function deliverOrderAction(params: {
  orderId: string;
  deliveryUrl?: string;
  deliveryNote?: string;
}): Promise<{ ok: boolean; message: string }> {
  if (!z.string().uuid().safeParse(params.orderId).success) {
    return { ok: false, message: "ID đơn hàng không hợp lệ." };
  }

  const trimmedUrl = (params.deliveryUrl ?? "").trim();
  if (trimmedUrl.length > 0) {
    let parsedUrl: URL;
    try {
      parsedUrl = new URL(trimmedUrl);
    } catch {
      return {
        ok: false,
        message:
          "Link giao file không hợp lệ (cần bắt đầu bằng https:// hoặc bỏ trống).",
      };
    }
    if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
      return {
        ok: false,
        message: "Chỉ chấp nhận đường dẫn http:// hoặc https://.",
      };
    }
  }

  const trimmedNote = (params.deliveryNote ?? "").trim().slice(0, 1000) || null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền giao bài đơn hàng." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { data: order, error: findErr } = await db
    .from("cart_orders")
    .select(
      "id, payment_code, public_token, user_id, customer_name, contact, fulfillment_status",
    )
    .eq("id", params.orderId)
    .maybeSingle();

  if (findErr || !order) {
    return { ok: false, message: "Không tìm thấy đơn hàng." };
  }

  if (order.fulfillment_status !== "in_progress") {
    return {
      ok: false,
      message: "Chỉ có thể xác nhận hoàn thành các đơn đang ở trạng thái Đang làm.",
    };
  }

  const now = new Date();
  const deliveredIso = now.toISOString();
  const warrantyUntilIso = new Date(
    now.getTime() + 24 * 60 * 60 * 1000,
  ).toISOString();

  const { data: updatedRows, error: updateErr } = await db
    .from("cart_orders")
    .update({
      fulfillment_status: "delivered",
      delivery_url: trimmedUrl || null,
      delivery_note: trimmedNote,
      delivered_at: deliveredIso,
      warranty_until: warrantyUntilIso,
    })
    .eq("id", order.id)
    .eq("fulfillment_status", "in_progress")
    .select("id");

  if (updateErr) {
    return {
      ok: false,
      message: `Không thể lưu trạng thái hoàn thành (${updateErr.code || "DB_ERROR"}).`,
    };
  }

  if (!updatedRows || updatedRows.length === 0) {
    return { ok: false, message: "Đơn này đã được giao trước đó." };
  }

  await db
    .from("cart_order_events")
    .insert({
      order_id: order.id,
      type: "delivered",
      message: trimmedNote || "Admin xác nhận hoàn thành và giao bài",
      actor_id: user.id,
    })
    .then(() => undefined, () => undefined);

  await db
    .from("requests")
    .update({ status: "completed" })
    .eq("quote_payment_code", order.payment_code)
    .then(() => undefined, () => undefined);

  await notifyOrderDelivered({
    paymentCode: order.payment_code,
    customerName: order.customer_name,
    contact: order.contact,
    deliveryUrl: trimmedUrl || null,
    deliveryNote: trimmedNote,
    deliveredBy: user.email,
  });

  // Auto-notify customer via Resend Email with delivery link
  let deliveredProfileEmail: string | null = null;
  if (order.user_id) {
    const { data: prof } = await db
      .from("profiles")
      .select("email")
      .eq("id", order.user_id)
      .maybeSingle();
    deliveredProfileEmail = (prof?.email as string | null) ?? null;
  }
  await sendOrderDeliveredEmail({
    to: extractEmailAddress(order.contact, deliveredProfileEmail),
    customerName: order.customer_name,
    paymentCode: order.payment_code,
    deliveryUrl: trimmedUrl || "https://3dslidestudio.vercel.app/don-hang",
    deliveryNote: trimmedNote,
    publicToken: (order.public_token as string | null) ?? null,
  });

  return {
    ok: true,
    message: `Đã hoàn thành và giao bài cho đơn ${order.payment_code}! Bảo hành 24 giờ đã bắt đầu.`,
  };
}

export async function sendSupportQuestionAction(params: {
  sessionId: string;
  question: string;
  senderName?: string;
}): Promise<{ ok: boolean }> {
  const question = params.question.trim();
  const sessionId = params.sessionId.trim();
  if (
    question.length < 1 ||
    question.length > 2000 ||
    sessionId.length < 8 ||
    sessionId.length > 80
  ) {
    return { ok: false };
  }

  if (hasEnvVars) {
    const supabase = await createClient();
    await supabase
      .from("support_messages")
      .insert({
        session_id: sessionId,
        sender: "customer",
        sender_name: params.senderName?.trim().slice(0, 100) || "Khách web",
        message: question,
      })
      .then(() => undefined, () => undefined);
  }

  await notifySupportQuestion({
    question,
    contact: `Phiên Chatbot: ${sessionId.slice(0, 12)} (trả lời ngay trên /admin)`,
  });

  return { ok: true };
}

export async function sendOrderChatMessageAction(params: {
  token: string;
  message: string;
}): Promise<{ ok: boolean; error?: string }> {
  const message = params.message.trim();
  if (!message || message.length > 2000) {
    return { ok: false, error: "Tin nhắn không hợp lệ." };
  }
  if (!z.string().uuid().safeParse(params.token).success) {
    return { ok: false, error: "Link đơn hàng không hợp lệ." };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("post_order_chat_by_token", {
    p_token: params.token,
    p_message: message,
  });

  const res = data as
    | { ok?: boolean; error?: string; payment_code?: string; customer_name?: string }
    | null;

  if (error || !res?.ok) {
    return { ok: false, error: res?.error || "Không thể gửi tin nhắn lúc này." };
  }

  await notifySupportQuestion({
    question: `[Đơn ${res.payment_code}] ${message}`,
    contact: `${res.customer_name || "Khách"} — trả lời trực tiếp trên /admin`,
  });

  return { ok: true };
}

export async function adminReplySupportAction(params: {
  sessionId?: string | null;
  orderId?: string | null;
  message: string;
}): Promise<{ ok: boolean; message: string }> {
  const cleanMsg = params.message.trim();
  if (cleanMsg.length < 1 || cleanMsg.length > 2000) {
    return { ok: false, message: "Vui lòng nhập nội dung trả lời." };
  }
  if (!params.sessionId && !params.orderId) {
    return { ok: false, message: "Thiếu đích gửi tin nhắn." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền trả lời." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db.from("support_messages").insert({
    session_id: params.orderId ? null : params.sessionId,
    order_id: params.orderId || null,
    sender: "admin",
    sender_name: user.email?.split("@")[0] || "Admin",
    message: cleanMsg,
  });

  if (error) {
    return {
      ok: false,
      message: `Không thể gửi trả lời (${error.code || "DB_ERROR"}).`,
    };
  }

  return { ok: true, message: "Đã gửi câu trả lời cho khách!" };
}

export async function quoteRequestAction(params: {
  requestId: string;
  priceVnd: number;
  quoteNote?: string;
}): Promise<{ ok: boolean; message: string; paymentCode?: string }> {
  if (!z.string().uuid().safeParse(params.requestId).success) {
    return { ok: false, message: "ID yêu cầu không hợp lệ." };
  }
  const cleanPrice = Math.round(Number(params.priceVnd));
  if (!Number.isFinite(cleanPrice) || cleanPrice < 1000 || cleanPrice > 100_000_000) {
    return { ok: false, message: "Vui lòng nhập giá báo hợp lệ (từ 1.000đ)." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền báo giá." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { data: existingReq } = await db
    .from("requests")
    .select("quote_payment_code, customer_name, contact, user_id, service_id")
    .eq("id", params.requestId)
    .maybeSingle();

  const paymentCode =
    (existingReq?.quote_payment_code as string | null) || generatePaymentCode();

  const { error } = await db
    .from("requests")
    .update({
      status: "quoted",
      quoted_price_vnd: cleanPrice,
      quote_note: params.quoteNote?.trim().slice(0, 1000) || null,
      quoted_at: new Date().toISOString(),
      quote_payment_code: paymentCode,
    })
    .eq("id", params.requestId);

  if (error) {
    return {
      ok: false,
      message: `Không thể lưu báo giá (${error.code || "DB_ERROR"}).`,
    };
  }

  // If customer already opened QR for this quote before, keep cart_orders total_vnd in sync
  await db
    .from("cart_orders")
    .update({ total_vnd: cleanPrice })
    .eq("payment_code", paymentCode)
    .eq("payment_status", "pending")
    .then(() => undefined, () => undefined);

  // Auto-notify customer via Resend Email when quote is sent
  if (existingReq) {
    let quoteProfileEmail: string | null = null;
    if (existingReq.user_id) {
      const { data: prof } = await db
        .from("profiles")
        .select("email")
        .eq("id", existingReq.user_id)
        .maybeSingle();
      quoteProfileEmail = (prof?.email as string | null) ?? null;
    }
    let serviceName = "Poster / CAD 3D";
    if (existingReq.service_id) {
      const { data: svc } = await db
        .from("services")
        .select("name")
        .eq("id", existingReq.service_id)
        .maybeSingle();
      if (svc?.name) serviceName = svc.name as string;
    }
    await sendQuoteReadyEmail({
      to: extractEmailAddress(
        existingReq.contact as string | null,
        quoteProfileEmail,
      ),
      customerName: (existingReq.customer_name as string | null) || "bạn",
      serviceName,
      priceVnd: cleanPrice,
      quoteNote: params.quoteNote?.trim().slice(0, 1000) || null,
      paymentCode,
    });
  }

  return {
    ok: true,
    paymentCode,
    message: `Đã gửi báo giá ${new Intl.NumberFormat("vi-VN").format(cleanPrice)}đ (mã ${paymentCode}) cho khách!`,
  };
}

export async function ensureQuoteOrderAction(requestId: string): Promise<{
  ok: boolean;
  message?: string;
  paymentCode?: string;
  publicToken?: string;
  totalVnd?: number;
  qrUrl?: string;
  alreadyPaid?: boolean;
}> {
  if (!z.string().uuid().safeParse(requestId).success) {
    return { ok: false, message: "ID yêu cầu báo giá không hợp lệ." };
  }

  const supabase = await createClient();
  const [maintenance, { data: { user } }] = await Promise.all([
    getMaintenanceStatus(),
    supabase.auth.getUser(),
  ]);

  if (maintenance.maintenanceMode && !isAdminEmail(user?.email)) {
    return {
      ok: false,
      message:
        "Website hiện đang tạm bảo trì để nâng cấp. Vui lòng quay lại sau nhé!",
    };
  }

  if (!user) {
    return { ok: false, message: "Vui lòng đăng nhập để thanh toán báo giá." };
  }

  const { data: req, error: reqErr } = await supabase
    .from("requests")
    .select(
      "id, user_id, customer_name, contact, service_id, is_rush, details, deadline, attachment_urls, quoted_price_vnd, quote_note, quote_payment_code",
    )
    .eq("id", requestId)
    .eq("user_id", user.id)
    .maybeSingle();

  if (reqErr || !req) {
    return { ok: false, message: "Không tìm thấy yêu cầu báo giá của bạn." };
  }

  const quotedPrice = Number(req.quoted_price_vnd);
  if (!Number.isFinite(quotedPrice) || quotedPrice < 1000) {
    return { ok: false, message: "Yêu cầu này chưa có giá báo hợp lệ." };
  }

  const paymentCode =
    (req.quote_payment_code as string | null) || generatePaymentCode();

  // Check if a cart_order already exists for this paymentCode
  const { data: existingOrder } = await supabase
    .from("cart_orders")
    .select("id, payment_code, public_token, total_vnd, payment_status")
    .eq("payment_code", paymentCode)
    .maybeSingle();

  if (existingOrder) {
    if (existingOrder.payment_status === "paid") {
      return {
        ok: true,
        alreadyPaid: true,
        paymentCode: existingOrder.payment_code as string,
        publicToken: (existingOrder.public_token as string | null) ?? undefined,
        totalVnd: Number(existingOrder.total_vnd),
      };
    }

    const totalVnd = Number(existingOrder.total_vnd);
    return {
      ok: true,
      paymentCode: existingOrder.payment_code as string,
      publicToken: (existingOrder.public_token as string | null) ?? undefined,
      totalVnd,
      qrUrl: buildSepayQrUrl({
        amount: totalVnd,
        des: existingOrder.payment_code as string,
        showinfo: true,
      }),
    };
  }

  // Resolve service name for cart_order_items
  let serviceName = "Dịch vụ báo giá theo yêu cầu";
  if (req.service_id) {
    const { data: svc } = await supabase
      .from("services")
      .select("name")
      .eq("id", req.service_id)
      .maybeSingle();
    if (svc?.name) {
      serviceName = `${svc.name as string} (Báo giá)`;
    }
  }

  const combinedDetails = [
    req.details ? String(req.details) : "",
    req.quote_note ? `[Ghi chú báo giá]: ${String(req.quote_note)}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const { data: createdOrder, error: createErr } = await supabase
    .from("cart_orders")
    .insert({
      payment_code: paymentCode,
      user_id: user.id,
      customer_name: req.customer_name,
      contact: req.contact,
      details: combinedDetails || null,
      deadline: req.deadline ?? null,
      attachment_urls: Array.isArray(req.attachment_urls)
        ? req.attachment_urls
        : [],
      total_vnd: quotedPrice,
      payment_status: "pending",
      fulfillment_status: "waiting_payment",
    })
    .select("id, payment_code, public_token, total_vnd")
    .single();

  if (createErr || !createdOrder) {
    return {
      ok: false,
      message: `Không thể khởi tạo đơn thanh toán báo giá (${createErr?.code || "DB_ERROR"}).`,
    };
  }

  await supabase
    .from("cart_order_items")
    .insert({
      order_id: createdOrder.id,
      service_id: req.service_id || "quote-custom",
      service_name: serviceName,
      addon_ids: [],
      addon_names: [],
      is_rush: Boolean(req.is_rush),
      quantity: 1,
      unit_price_vnd: quotedPrice,
      line_total_vnd: quotedPrice,
    })
    .then(() => undefined, () => undefined);

  return {
    ok: true,
    paymentCode: createdOrder.payment_code as string,
    publicToken: (createdOrder.public_token as string | null) ?? undefined,
    totalVnd: Number(createdOrder.total_vnd),
    qrUrl: buildSepayQrUrl({
      amount: Number(createdOrder.total_vnd),
      des: createdOrder.payment_code as string,
      showinfo: true,
    }),
  };
}

export async function resetAdminRevenueAction(options?: {
  clear?: boolean;
}): Promise<{
  ok: boolean;
  message: string;
  revenueResetAt?: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền thao tác doanh thu." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const nowIso = new Date().toISOString();
  const nextResetAt = options?.clear ? null : nowIso;

  const { error } = await db.from("studio_admin_stats").upsert(
    {
      id: 1,
      revenue_reset_at: nextResetAt,
      updated_at: nowIso,
    },
    { onConflict: "id" },
  );

  if (error) {
    return {
      ok: false,
      message: `Không thể cập nhật mốc doanh thu (${error.code || "DB_ERROR"}).`,
    };
  }

  return {
    ok: true,
    revenueResetAt: nextResetAt,
    message: options?.clear
      ? "Đã khôi phục tính tổng doanh thu toàn thời gian!"
      : "Đã reset Doanh thu đã thu về 0đ!",
  };
}

export async function updateDeliveredCountOverrideAction(
  count: number | null,
): Promise<{
  ok: boolean;
  message: string;
  deliveredCountOverride?: number | null;
}> {
  if (count !== null) {
    const clean = Math.round(Number(count));
    if (!Number.isFinite(clean) || clean < 0 || clean > 1_000_000) {
      return { ok: false, message: "Số đơn đã giao không hợp lệ (từ 0 trở lên)." };
    }
    count = clean;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền chỉnh sửa thống kê." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const nowIso = new Date().toISOString();

  const { error } = await db.from("studio_admin_stats").upsert(
    {
      id: 1,
      delivered_count_override: count,
      updated_at: nowIso,
    },
    { onConflict: "id" },
  );

  if (error) {
    return {
      ok: false,
      message: `Không thể lưu số đơn đã giao (${error.code || "DB_ERROR"}).`,
    };
  }

  return {
    ok: true,
    deliveredCountOverride: count,
    message:
      count === null
        ? "Đã chuyển số đơn đã giao về chế độ đếm tự động!"
        : `Đã cập nhật số đơn đã giao thành ${count}!`,
  };
}

export async function deleteOrderAction(orderId: string): Promise<{
  ok: boolean;
  message: string;
}> {
  if (!z.string().uuid().safeParse(orderId).success) {
    return { ok: false, message: "ID đơn hàng không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền xóa đơn hàng." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { data: existing, error: findErr } = await db
    .from("cart_orders")
    .select("id, payment_code, payment_status, fulfillment_status")
    .eq("id", orderId)
    .maybeSingle();

  if (findErr || !existing) {
    return { ok: false, message: "Không tìm thấy đơn hàng." };
  }

  const isDeletable =
    existing.fulfillment_status === "delivered" ||
    existing.payment_status === "cancelled" ||
    existing.payment_status === "expired";

  if (!isDeletable) {
    return {
      ok: false,
      message: "Chỉ có thể xóa đơn Đã giao hoặc Đã hủy/Hết hạn.",
    };
  }

  const { error } = await db.from("cart_orders").delete().eq("id", orderId);

  if (error) {
    return {
      ok: false,
      message: `Không thể xóa đơn hàng (${error.code || "DB_ERROR"}).`,
    };
  }

  return {
    ok: true,
    message: `Đã xóa đơn ${existing.payment_code} khỏi danh sách.`,
  };
}

export async function deleteChatbotThreadAction(sessionId: string): Promise<{
  ok: boolean;
  message: string;
}> {
  const cleanSession = sessionId.trim();
  if (cleanSession.length < 8 || cleanSession.length > 80) {
    return { ok: false, message: "Mã phiên chat không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền xóa hộp thư." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db
    .from("support_messages")
    .delete()
    .eq("session_id", cleanSession)
    .is("order_id", null);

  if (error) {
    return {
      ok: false,
      message: `Không thể xóa cuộc trò chuyện (${error.code || "DB_ERROR"}).`,
    };
  }

  return { ok: true, message: "Đã xóa cuộc trò chuyện Chatbot ngoài lề." };
}

export async function toggleMaintenanceModeAction(params: {
  enabled: boolean;
  message?: string | null;
}): Promise<{
  ok: boolean;
  message: string;
  maintenanceMode?: boolean;
  maintenanceMessage?: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền đổi trạng thái web." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const nowIso = new Date().toISOString();
  const cleanMsg = params.message?.trim().slice(0, 500) || null;

  const { error } = await db.from("studio_admin_stats").upsert(
    {
      id: 1,
      maintenance_mode: Boolean(params.enabled),
      maintenance_message: cleanMsg,
      updated_at: nowIso,
    },
    { onConflict: "id" },
  );

  if (error) {
    return {
      ok: false,
      message: `Không thể cập nhật trạng thái bảo trì (${error.code || "DB_ERROR"}).`,
    };
  }

  return {
    ok: true,
    maintenanceMode: Boolean(params.enabled),
    maintenanceMessage: cleanMsg,
    message: params.enabled
      ? "Đã BẬT chế độ Bảo trì web — Khách truy cập sẽ thấy trang tạm ngưng dịch vụ!"
      : "Đã TẮT chế độ bảo trì — Website đã hoạt động bình thường trở lại!",
  };
}

const ALLOWED_ASSIGNEES = new Set(["Hữu", "Cường", "Khánh"]);

export async function updateOrderAssignmentAction(params: {
  orderId: string;
  assignedTo: string | null;
  internalNote: string | null;
}): Promise<{
  ok: boolean;
  message: string;
  assignedTo?: string | null;
  internalNote?: string | null;
}> {
  if (!z.string().uuid().safeParse(params.orderId).success) {
    return { ok: false, message: "ID đơn hàng không hợp lệ." };
  }

  const rawAssignee = params.assignedTo?.trim() || null;
  if (rawAssignee && !ALLOWED_ASSIGNEES.has(rawAssignee)) {
    return { ok: false, message: "Người phụ trách không hợp lệ." };
  }

  const cleanNote = params.internalNote?.trim().slice(0, 2000) || null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Bạn không có quyền cập nhật phân công." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db
    .from("cart_orders")
    .update({
      assigned_to: rawAssignee,
      internal_note: cleanNote,
    })
    .eq("id", params.orderId);

  if (error) {
    return {
      ok: false,
      message: `Không thể lưu phân công (${error.code || "DB_ERROR"}).`,
    };
  }

  return {
    ok: true,
    assignedTo: rawAssignee,
    internalNote: cleanNote,
    message: rawAssignee
      ? `Đã phân công đơn cho ${rawAssignee} & lưu ghi chú nội bộ!`
      : "Đã lưu cập nhật phân công & ghi chú nội bộ!",
  };
}

// ============================================================
// VOUCHER ACTIONS (ADMIN MANAGEMENT + CUSTOMER VALIDATION)
// ============================================================

const createVoucherSchema = z.object({
  code: z
    .string()
    .trim()
    .toUpperCase()
    .regex(
      /^[A-Z0-9_-]{2,32}$/,
      "Mã voucher chỉ gồm 2–32 ký tự chữ hoa, số, gạch ngang (-) hoặc gạch dưới (_).",
    ),
  discountPercent: z.coerce
    .number()
    .int("Phần trăm giảm giá phải là số nguyên.")
    .min(1, "Mức giảm tối thiểu là 1%.")
    .max(100, "Mức giảm tối đa là 100%."),
  description: z
    .string()
    .trim()
    .max(200, "Mô tả tối đa 200 ký tự.")
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
  maxUses: z
    .union([z.number().int().min(1).max(100000), z.null(), z.undefined()])
    .optional(),
  expiresAt: z
    .string()
    .trim()
    .optional()
    .transform((v) => (v && v.length > 0 ? v : null)),
});

export async function validateVoucherAction(rawCode: string): Promise<{
  ok: boolean;
  message: string;
  code?: string;
  discountPercent?: number;
  description?: string | null;
}> {
  const code = rawCode.trim().toUpperCase();
  if (!/^[A-Z0-9_-]{2,32}$/.test(code)) {
    return { ok: false, message: "Mã voucher không đúng định dạng." };
  }

  if (!hasEnvVars || !hasAdminClientConfig()) {
    return {
      ok: false,
      message: "Hệ thống voucher chưa sẵn sàng trên server.",
    };
  }

  const admin = createAdminClient();
  const { data, error } = await admin
    .from("vouchers")
    .select("code, discount_percent, description, max_uses, used_count, expires_at, is_active")
    .eq("code", code)
    .maybeSingle();

  if (error) {
    return {
      ok: false,
      message: "Chưa kiểm tra được mã voucher. Vui lòng thử lại sau.",
    };
  }
  if (!data) {
    return { ok: false, message: "Mã voucher không tồn tại." };
  }
  if (!data.is_active) {
    return { ok: false, message: "Mã voucher này hiện đang tạm tắt." };
  }
  if (data.expires_at && new Date(data.expires_at).getTime() < Date.now()) {
    return { ok: false, message: "Mã voucher này đã hết hạn sử dụng." };
  }
  if (data.max_uses !== null && data.used_count >= data.max_uses) {
    return { ok: false, message: "Mã voucher này đã hết lượt sử dụng." };
  }

  return {
    ok: true,
    code: data.code,
    discountPercent: Number(data.discount_percent),
    description: data.description,
    message: `Áp dụng thành công mã ${data.code} (-${data.discount_percent}%).`,
  };
}

export async function createVoucherAction(input: {
  code: string;
  discountPercent: number;
  description?: string;
  maxUses?: number | null;
  expiresAt?: string;
}): Promise<{
  ok: boolean;
  message: string;
  voucher?: {
    id: string;
    code: string;
    discount_percent: number;
    description: string | null;
    max_uses: number | null;
    used_count: number;
    expires_at: string | null;
    is_active: boolean;
    created_by: string | null;
    created_at: string;
  };
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Chỉ Quản trị viên mới có quyền tạo voucher." };
  }

  const parsed = createVoucherSchema.safeParse(input);
  if (!parsed.success) {
    return {
      ok: false,
      message:
        parsed.error.issues[0]?.message || "Thông tin voucher không hợp lệ.",
    };
  }

  let parsedExpiresAt: string | null = null;
  if (parsed.data.expiresAt) {
    const dt = new Date(parsed.data.expiresAt);
    if (Number.isNaN(dt.getTime())) {
      return { ok: false, message: "Hạn sử dụng không hợp lệ." };
    }
    parsedExpiresAt = dt.toISOString();
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { data, error } = await db
    .from("vouchers")
    .insert({
      code: parsed.data.code,
      discount_percent: parsed.data.discountPercent,
      description: parsed.data.description,
      max_uses: parsed.data.maxUses ?? null,
      expires_at: parsedExpiresAt,
      is_active: true,
      created_by: user.email ?? null,
    })
    .select(
      "id, code, discount_percent, description, max_uses, used_count, expires_at, is_active, created_by, created_at",
    )
    .single();

  if (error) {
    if (error.code === "23505") {
      return { ok: false, message: `Mã voucher "${parsed.data.code}" đã tồn tại.` };
    }
    return {
      ok: false,
      message: `Không thể tạo voucher (${error.code || "DB_ERROR"}). Hãy chắc chắn đã chạy migration vouchers.`,
    };
  }

  return {
    ok: true,
    voucher: data,
    message: `Đã tạo voucher ${data.code} giảm ${data.discount_percent}%!`,
  };
}

export async function toggleVoucherAction(
  voucherId: string,
  isActive: boolean,
): Promise<{ ok: boolean; message: string }> {
  if (!z.string().uuid().safeParse(voucherId).success) {
    return { ok: false, message: "ID voucher không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Chỉ Quản trị viên mới có quyền chỉnh voucher." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db
    .from("vouchers")
    .update({ is_active: isActive })
    .eq("id", voucherId);

  if (error) {
    return { ok: false, message: `Không thể cập nhật voucher (${error.code || "DB_ERROR"}).` };
  }

  return {
    ok: true,
    message: isActive ? "Đã bật lại voucher." : "Đã tạm tắt voucher.",
  };
}

export async function deleteVoucherAction(
  voucherId: string,
): Promise<{ ok: boolean; message: string }> {
  if (!z.string().uuid().safeParse(voucherId).success) {
    return { ok: false, message: "ID voucher không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Chỉ Quản trị viên mới có quyền xóa voucher." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db.from("vouchers").delete().eq("id", voucherId);

  if (error) {
    return { ok: false, message: `Không thể xóa voucher (${error.code || "DB_ERROR"}).` };
  }

  return { ok: true, message: "Đã xóa voucher." };
}

const ALLOWED_WEATHER_THEMES = new Set([
  "auto",
  "off",
  "tet",
  "mid_autumn",
  "halloween",
  "christmas",
  "vn_holiday",
  "winter",
  "autumn",
  "spring",
  "summer",
]);

export async function updateWeatherThemeAction(
  theme: string,
): Promise<{ ok: boolean; message: string; theme?: string }> {
  if (!ALLOWED_WEATHER_THEMES.has(theme)) {
    return { ok: false, message: "Chủ đề thời tiết / sự kiện không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return {
      ok: false,
      message: "Chỉ Quản trị viên mới có quyền điều chỉnh hiệu ứng thời tiết.",
    };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db
    .from("studio_admin_stats")
    .upsert({ id: 1, weather_theme: theme }, { onConflict: "id" });

  if (error) {
    return {
      ok: false,
      message: `Không thể lưu chủ đề thời tiết (${error.code || "DB_ERROR"}). Hãy chắc chắn đã chạy migration weather_theme.`,
    };
  }

  return {
    ok: true,
    theme,
    message: "Đã cập nhật hiệu ứng thời tiết / sự kiện cho toàn bộ website!",
  };
}

export async function toggleRushOrdersPausedAction(params: {
  paused: boolean;
  message?: string;
}): Promise<{
  ok: boolean;
  message: string;
  rushOrdersPaused?: boolean;
  rushPausedMessage?: string | null;
}> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return {
      ok: false,
      message: "Chỉ Quản trị viên mới có quyền bật/tắt nhận đơn gấp.",
    };
  }

  const cleanMsg = params.message?.trim().slice(0, 300) || null;
  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { error } = await db
    .from("studio_admin_stats")
    .upsert(
      {
        id: 1,
        rush_orders_paused: params.paused,
        rush_paused_message: cleanMsg,
      },
      { onConflict: "id" },
    );

  if (error) {
    return {
      ok: false,
      message: `Không thể cập nhật trạng thái đơn gấp (${error.code || "DB_ERROR"}).`,
    };
  }

  return {
    ok: true,
    rushOrdersPaused: params.paused,
    rushPausedMessage: cleanMsg,
    message: params.paused
      ? "Đã tạm tắt nhận đơn gấp trong ngày!"
      : "Đã mở lại nhận đơn gấp trong ngày!",
  };
}

// ============================================================
// ADMIN 3D SHOWCASE MODELS (for /in-3d gallery)
// ============================================================

export interface Studio3dModelRow {
  id: string;
  title: string;
  description: string | null;
  source: "thingiverse" | "makerworld" | "studio";
  category: string;
  image_url: string;
  external_url: string | null;
  author_name: string;
  recommended_material: "pla" | "petg" | "abs" | "tpu";
  estimated_weight_grams: number;
  likes_count: number;
  downloads_count: number;
  created_at: string;
}

export async function createStudio3dModelAction(input: {
  title: string;
  description?: string;
  source: "thingiverse" | "makerworld" | "studio";
  category: string;
  imageUrl: string;
  externalUrl?: string;
  authorName?: string;
  recommendedMaterial: "pla" | "petg" | "abs" | "tpu";
  estimatedWeightGrams: number;
}): Promise<{ ok: boolean; message: string; model?: Studio3dModelRow }> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return {
      ok: false,
      message: "Chỉ Quản trị viên mới có quyền thêm mẫu trưng bày 3D.",
    };
  }

  const title = input.title.trim().slice(0, 140);
  const imageUrl = input.imageUrl.trim();
  const grams = Math.max(1, Math.min(20000, Math.round(Number(input.estimatedWeightGrams) || 30)));

  if (title.length < 2) {
    return { ok: false, message: "Vui lòng nhập tên mẫu 3D." };
  }
  if (!imageUrl.startsWith("http://") && !imageUrl.startsWith("https://") && !imageUrl.startsWith("/")) {
    return { ok: false, message: "Ảnh mẫu trưng bày không hợp lệ." };
  }

  const rawExternalUrl = input.externalUrl?.trim().slice(0, 500) || null;
  if (
    rawExternalUrl &&
    !rawExternalUrl.startsWith("http://") &&
    !rawExternalUrl.startsWith("https://") &&
    !rawExternalUrl.startsWith("/")
  ) {
    return {
      ok: false,
      message: "Đường dẫn ngoài của mẫu 3D không hợp lệ (cần bắt đầu bằng https:// hoặc /).",
    };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { data, error } = await db
    .from("studio_3d_models")
    .insert({
      title,
      description: input.description?.trim().slice(0, 400) || null,
      source: input.source,
      category: input.category,
      image_url: imageUrl,
      external_url: rawExternalUrl,
      author_name: input.authorName?.trim().slice(0, 80) || "3D&Slide Studio",
      recommended_material: input.recommendedMaterial,
      estimated_weight_grams: grams,
      is_active: true,
    })
    .select(
      "id, title, description, source, category, image_url, external_url, author_name, recommended_material, estimated_weight_grams, likes_count, downloads_count, created_at",
    )
    .single();

  if (error || !data) {
    return {
      ok: false,
      message: `Không thể lưu mẫu 3D (${error?.code || "DB_ERROR"}).`,
    };
  }

  return {
    ok: true,
    model: data as Studio3dModelRow,
    message: `Đã đăng mẫu "${title}" lên kho trưng bày /in-3d!`,
  };
}

export async function deleteStudio3dModelAction(
  id: string,
): Promise<{ ok: boolean; message: string }> {
  if (!z.string().uuid().safeParse(id).success) {
    return { ok: false, message: "ID mẫu 3D không hợp lệ." };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Chỉ Quản trị viên mới có quyền xóa mẫu 3D." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;
  const { error } = await db.from("studio_3d_models").delete().eq("id", id);

  if (error) {
    return { ok: false, message: `Không thể xóa mẫu 3D (${error.code || "DB_ERROR"}).` };
  }

  return { ok: true, message: "Đã xóa mẫu 3D khỏi kho trưng bày." };
}

export async function updateOrderGhnCodeAction(params: {
  orderId: string;
  ghnOrderCode: string;
}): Promise<{ ok: boolean; message: string; ghnOrderCode?: string | null }> {
  if (!z.string().uuid().safeParse(params.orderId).success) {
    return { ok: false, message: "ID đơn hàng không hợp lệ." };
  }

  const cleanCode = params.ghnOrderCode.trim().toUpperCase();
  if (cleanCode.length > 0 && !/^[A-Z0-9-]{4,32}$/.test(cleanCode)) {
    return {
      ok: false,
      message: "Mã vận đơn GHN không hợp lệ (chỉ gồm 4–32 ký tự chữ/số, VD: NVS864494054).",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user || !isAdminEmail(user.email)) {
    return { ok: false, message: "Chỉ Quản trị viên mới có quyền cập nhật mã GHN." };
  }

  const db = hasAdminClientConfig() ? createAdminClient() : supabase;

  const { data: order, error: findErr } = await db
    .from("cart_orders")
    .select(
      "id, payment_code, public_token, user_id, customer_name, contact, shipping_address",
    )
    .eq("id", params.orderId)
    .maybeSingle();

  if (findErr || !order) {
    return { ok: false, message: "Không tìm thấy đơn hàng." };
  }

  const { error: updateErr } = await db
    .from("cart_orders")
    .update({ ghn_order_code: cleanCode || null })
    .eq("id", order.id);

  if (updateErr) {
    return {
      ok: false,
      message: `Không thể lưu mã vận đơn GHN (${updateErr.code || "DB_ERROR"}).`,
    };
  }

  if (!cleanCode) {
    return {
      ok: true,
      ghnOrderCode: null,
      message: `Đã gỡ mã vận đơn GHN khỏi đơn ${order.payment_code}.`,
    };
  }

  await db
    .from("cart_order_events")
    .insert({
      order_id: order.id,
      type: "shipping",
      message: `Đã gửi Giao Hàng Nhanh (Mã vận đơn: ${cleanCode})`,
      actor_id: user.id,
    })
    .then(() => undefined, () => undefined);

  let profileEmail: string | null = null;
  if (order.user_id) {
    const { data: prof } = await db
      .from("profiles")
      .select("email")
      .eq("id", order.user_id)
      .maybeSingle();
    profileEmail = (prof?.email as string | null) ?? null;
  }

  const recipient = extractEmailAddress(order.contact, profileEmail);
  const emailed = recipient
    ? await sendOrderGhnShippingEmail({
        to: recipient,
        customerName: order.customer_name,
        paymentCode: order.payment_code,
        ghnOrderCode: cleanCode,
        shippingAddress: (order.shipping_address as string | null) ?? null,
        publicToken: (order.public_token as string | null) ?? null,
      })
    : false;

  return {
    ok: true,
    ghnOrderCode: cleanCode,
    message: emailed
      ? `Đã lưu mã GHN ${cleanCode} & gửi email tra cứu tới ${recipient}!`
      : `Đã lưu mã GHN ${cleanCode} lên trang đơn hàng của khách!`,
  };
}
