import { ImageResponse } from "next/og";

export const alt =
  "3D&Slide Studio — Làm slide gọn gàng, đẹp mắt, giao đúng hẹn";
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 64px",
          background:
            "radial-gradient(circle at 85% 15%, rgba(124,108,255,0.45), transparent 45%), radial-gradient(circle at 15% 85%, rgba(91,75,239,0.4), transparent 50%), #07061A",
          color: "#F2F0FF",
          fontFamily: "sans-serif",
          position: "relative",
        }}
      >
        {/* Top Brand Row */}
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: "16px" }}>
            <div
              style={{
                width: "52px",
                height: "52px",
                borderRadius: "16px",
                background: "linear-gradient(135deg, #5B4BEF, #A99BFF)",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                fontSize: "26px",
                fontWeight: 900,
                color: "#FFFFFF",
              }}
            >
              3D
            </div>
            <div style={{ display: "flex", flexDirection: "column" }}>
              <span
                style={{ fontSize: "28px", fontWeight: 800, color: "#FFFFFF" }}
              >
                3D&amp;Slide Studio
              </span>
              <span style={{ fontSize: "16px", color: "#B7B2E6" }}>
                Slide · Poster · Bản vẽ CAD 3D
              </span>
            </div>
          </div>

          <div
            style={{
              display: "flex",
              padding: "10px 20px",
              borderRadius: "999px",
              border: "1px solid rgba(201,193,255,0.35)",
              background: "rgba(124,108,255,0.16)",
              color: "#C9C1FF",
              fontSize: "18px",
              fontWeight: 700,
            }}
          >
            3dslidestudio.vercel.app
          </div>
        </div>

        {/* Center Headline */}
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: "18px",
            maxWidth: "1020px",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontSize: "62px",
              fontWeight: 900,
              lineHeight: 1.12,
              letterSpacing: "-0.02em",
              color: "#FFFFFF",
            }}
          >
            <div style={{ display: "flex", flexWrap: "wrap" }}>
              <span>Làm slide&nbsp;</span>
              <span style={{ color: "#C9C1FF" }}>gọn gàng, đẹp mắt,</span>
            </div>
            <div style={{ display: "flex" }}>giao đúng hẹn.</div>
          </div>
          <div
            style={{
              display: "flex",
              fontSize: "24px",
              lineHeight: 1.45,
              color: "#B7B2E6",
            }}
          >
            Thiết kế Slide thuyết trình, Poster &amp; CAD 3D chuyên nghiệp ·
            Thanh toán QR SePay · Bảo hành chỉnh sửa 24h
          </div>
        </div>

        {/* Bottom Pricing Highlights */}
        <div style={{ display: "flex", gap: "18px", alignItems: "center" }}>
          {[
            { label: "Gói Sinh viên", value: "30.000đ" },
            { label: "Gói Phở sáng", value: "50.000đ" },
            { label: "Gói RMIT", value: "100.000đ" },
            { label: "Bảo hành", value: "24 giờ miễn phí" },
          ].map((item) => (
            <div
              key={item.label}
              style={{
                display: "flex",
                flexDirection: "column",
                padding: "14px 22px",
                borderRadius: "18px",
                border: "1px solid rgba(169,155,255,0.28)",
                background: "rgba(124,108,255,0.12)",
              }}
            >
              <span style={{ fontSize: "14px", color: "#B7B2E6" }}>
                {item.label}
              </span>
              <span
                style={{
                  fontSize: "24px",
                  fontWeight: 800,
                  color: "#C9C1FF",
                  marginTop: "4px",
                }}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
