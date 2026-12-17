import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";

export async function GET(
  _req: NextRequest,
  context: { params: Promise<{ size: string }> },
) {
  const { size: rawSize } = await context.params;
  const dim = rawSize === "512" ? 512 : 192;
  const fontSize = Math.round(dim * 0.42);
  const radius = Math.round(dim * 0.24);

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#07061A",
        }}
      >
        <div
          style={{
            width: `${Math.round(dim * 0.84)}px`,
            height: `${Math.round(dim * 0.84)}px`,
            borderRadius: `${radius}px`,
            background: "linear-gradient(135deg, #5B4BEF 0%, #A99BFF 100%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            color: "#FFFFFF",
            fontFamily: "sans-serif",
            fontWeight: 900,
            fontSize: `${fontSize}px`,
            letterSpacing: "-0.04em",
          }}
        >
          3D
        </div>
      </div>
    ),
    { width: dim, height: dim },
  );
}
