"use server";

import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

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
    is_rush: formData.get("is_rush") === "on" || formData.get("is_rush") === "true",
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

  const supabase = await createClient();

  // Verify service exists & is active on the server
  const { data: service, error: serviceError } = await supabase
    .from("services")
    .select("id, allows_rush")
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

  // IMPORTANT: Never chain .select() after .insert() because anon only has INSERT permission
  const { error: insertError } = await supabase.from("requests").insert({
    customer_name: parsed.data.customer_name,
    contact: parsed.data.contact,
    service_id: service.id,
    addon_ids: validAddonIds,
    is_rush: safeIsRush,
    details: parsed.data.details,
    deadline: parsedDeadline,
    status: "new",
  });

  if (insertError) {
    return {
      status: "error",
      message:
        "Không thể gửi yêu cầu lúc này do lỗi kết nối. Bạn vui lòng thử lại sau ít phút.",
    };
  }

  return {
    status: "success",
    message:
      "Cảm ơn bạn đã gửi yêu cầu! Nhóm đã nhận thông tin và sẽ liên hệ lại với bạn sớm nhất.",
  };
}
