export type Print3dMaterialId = "pla" | "petg" | "abs" | "tpu";

export interface Print3dMaterial {
  id: Print3dMaterialId;
  name: string;
  pricePerGram: number;
  density: number; // g/cm3
  tagline: string;
  badge?: string;
}

export const PRINT_3D_MAX_EDGE_MM = 256; // 25.6 cm mỗi cạnh

export const PRINT_3D_MATERIALS: Print3dMaterial[] = [
  {
    id: "pla",
    name: "PLA Standard",
    pricePerGram: 1200,
    density: 1.24,
    tagline: "Bề mặt mịn, dễ in, lý tưởng cho mô hình & đồ án",
    badge: "Phổ biến",
  },
  {
    id: "petg",
    name: "PETG",
    pricePerGram: 1000,
    density: 1.27,
    tagline: "Bền cơ học, kháng nước nhẹ, chi phí tối ưu nhất",
    badge: "Tiết kiệm",
  },
  {
    id: "abs",
    name: "ABS",
    pricePerGram: 1800,
    density: 1.04,
    tagline: "Chịu nhiệt & va đập tốt, hợp chi tiết kỹ thuật",
  },
  {
    id: "tpu",
    name: "TPU (Dẻo)",
    pricePerGram: 2300,
    density: 1.21,
    tagline: "Đàn hồi như cao su, chống sốc, đệm & ốp bảo vệ",
  },
];

export const PRINT_3D_MATERIAL_MAP: Record<Print3dMaterialId, Print3dMaterial> =
  PRINT_3D_MATERIALS.reduce(
    (acc, item) => {
      acc[item.id] = item;
      return acc;
    },
    {} as Record<Print3dMaterialId, Print3dMaterial>,
  );

export interface Print3dColorOption {
  id: string;
  name: string;
  hex: string;
  border?: string;
}

export const PRINT_3D_COLORS: Print3dColorOption[] = [
  { id: "trang", name: "Trắng", hex: "#F8FAFC" },
  { id: "den", name: "Đen", hex: "#18181B", border: "#52525B" },
  { id: "xam", name: "Xám bạc", hex: "#94A3B8" },
  { id: "do", name: "Đỏ", hex: "#EF4444" },
  { id: "xanh-duong", name: "Xanh dương", hex: "#3B82F6" },
  { id: "xanh-la", name: "Xanh lá", hex: "#22C55E" },
  { id: "vang", name: "Vàng", hex: "#FACC15" },
  { id: "cam", name: "Cam", hex: "#F97316" },
  { id: "tim", name: "Tím", hex: "#8B5CF6" },
  { id: "hong", name: "Hồng", hex: "#EC4899" },
  { id: "xanh-ngoc", name: "Xanh ngọc", hex: "#14B8A6" },
  { id: "trong-suot", name: "Trong suốt", hex: "#CBD5E1" },
];

export const PRINT_3D_INFILL_OPTIONS = [
  { value: 15, label: "15%", desc: "Tiêu chuẩn (mô hình, trưng bày)" },
  { value: 25, label: "25%", desc: "Chắc chắn (vỏ hộp, gá kẹp)" },
  { value: 50, label: "50%", desc: "Chịu lực (chi tiết cơ khí)" },
  { value: 100, label: "100%", desc: "Đặc hoàn toàn (chịu tải cao)" },
] as const;

export const PRINT_3D_LAYER_HEIGHTS = [
  { value: 0.2, label: "0.20 mm", desc: "Tiêu chuẩn" },
  { value: 0.16, label: "0.16 mm", desc: "Mịn đẹp" },
  { value: 0.12, label: "0.12 mm", desc: "Siêu mịn" },
  { value: 0.28, label: "0.28 mm", desc: "In nhanh" },
] as const;

export interface ParsedMeshStats {
  volumeCm3: number;
  dimensionsMm: { x: number; y: number; z: number };
  triangleCount: number;
  exceedsBuildVolume: boolean;
}

/**
 * Estimates FDM 3D print weight (in grams) from solid mesh volume (cm3),
 * material density (g/cm3), and infill percentage (15-100).
 * Accounts for outer perimeters/top-bottom shells (~28% solid equivalent) + interior infill.
 */
export function estimatePrint3dWeightGrams(
  volumeCm3: number,
  materialId: Print3dMaterialId,
  infillPercent: number,
): number {
  const material = PRINT_3D_MATERIAL_MAP[materialId];
  if (!material || !Number.isFinite(volumeCm3) || volumeCm3 <= 0) return 0;
  const safeInfill = Math.max(5, Math.min(100, infillPercent));
  const effectiveFill = Math.min(1, 0.28 + (safeInfill / 100) * 0.72);
  const grams = volumeCm3 * material.density * effectiveFill;
  return Math.max(1, Math.round(grams));
}

export function computePrint3dUnitPriceVnd(
  materialId: Print3dMaterialId,
  weightGrams: number,
): number {
  const material = PRINT_3D_MATERIAL_MAP[materialId];
  if (!material || !Number.isFinite(weightGrams) || weightGrams <= 0) return 0;
  return Math.max(1000, Math.round(weightGrams * material.pricePerGram));
}

function signedTetrahedronVolume(
  ax: number,
  ay: number,
  az: number,
  bx: number,
  by: number,
  bz: number,
  cx: number,
  cy: number,
  cz: number,
): number {
  return (
    (ax * (by * cz - bz * cy) -
      ay * (bx * cz - bz * cx) +
      az * (bx * cy - by * cx)) /
    6
  );
}

function parseBinaryStl(buffer: ArrayBuffer): ParsedMeshStats | null {
  if (buffer.byteLength < 84) return null;
  const view = new DataView(buffer);
  const triCount = view.getUint32(80, true);
  if (triCount === 0 || 84 + triCount * 50 !== buffer.byteLength) {
    return null;
  }

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  let volMm3 = 0;

  let offset = 84;
  for (let i = 0; i < triCount; i++) {
    // Skip normal vector (12 bytes)
    offset += 12;
    const ax = view.getFloat32(offset, true);
    const ay = view.getFloat32(offset + 4, true);
    const az = view.getFloat32(offset + 8, true);
    const bx = view.getFloat32(offset + 12, true);
    const by = view.getFloat32(offset + 16, true);
    const bz = view.getFloat32(offset + 20, true);
    const cx = view.getFloat32(offset + 24, true);
    const cy = view.getFloat32(offset + 28, true);
    const cz = view.getFloat32(offset + 32, true);
    offset += 38; // 36 bytes vertices + 2 bytes attribute byte count

    if (ax < minX) minX = ax;
    if (bx < minX) minX = bx;
    if (cx < minX) minX = cx;
    if (ax > maxX) maxX = ax;
    if (bx > maxX) maxX = bx;
    if (cx > maxX) maxX = cx;

    if (ay < minY) minY = ay;
    if (by < minY) minY = by;
    if (cy < minY) minY = cy;
    if (ay > maxY) maxY = ay;
    if (by > maxY) maxY = by;
    if (cy > maxY) maxY = cy;

    if (az < minZ) minZ = az;
    if (bz < minZ) minZ = bz;
    if (cz < minZ) minZ = cz;
    if (az > maxZ) maxZ = az;
    if (bz > maxZ) maxZ = bz;
    if (cz > maxZ) maxZ = cz;

    volMm3 += signedTetrahedronVolume(ax, ay, az, bx, by, bz, cx, cy, cz);
  }

  const dx = Math.max(0, maxX - minX);
  const dy = Math.max(0, maxY - minY);
  const dz = Math.max(0, maxZ - minZ);
  const volumeCm3 = Math.abs(volMm3) / 1000;

  if (!Number.isFinite(volumeCm3) || volumeCm3 <= 0) return null;

  return {
    volumeCm3: Number(volumeCm3.toFixed(2)),
    dimensionsMm: {
      x: Number(dx.toFixed(1)),
      y: Number(dy.toFixed(1)),
      z: Number(dz.toFixed(1)),
    },
    triangleCount: triCount,
    exceedsBuildVolume:
      dx > PRINT_3D_MAX_EDGE_MM ||
      dy > PRINT_3D_MAX_EDGE_MM ||
      dz > PRINT_3D_MAX_EDGE_MM,
  };
}

function parseAsciiStl(text: string): ParsedMeshStats | null {
  const vertexRegex =
    /vertex\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)\s+([+-]?\d*\.?\d+(?:[eE][+-]?\d+)?)/g;

  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  let volMm3 = 0;
  let triCount = 0;

  const verts: number[] = [];
  let match: RegExpExecArray | null;
  while ((match = vertexRegex.exec(text)) !== null) {
    const x = parseFloat(match[1]);
    const y = parseFloat(match[2]);
    const z = parseFloat(match[3]);
    if (!Number.isFinite(x) || !Number.isFinite(y) || !Number.isFinite(z)) {
      continue;
    }
    verts.push(x, y, z);
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;

    if (verts.length === 9) {
      volMm3 += signedTetrahedronVolume(
        verts[0],
        verts[1],
        verts[2],
        verts[3],
        verts[4],
        verts[5],
        verts[6],
        verts[7],
        verts[8],
      );
      verts.length = 0;
      triCount += 1;
    }
  }

  if (triCount === 0) return null;

  const dx = Math.max(0, maxX - minX);
  const dy = Math.max(0, maxY - minY);
  const dz = Math.max(0, maxZ - minZ);
  const volumeCm3 = Math.abs(volMm3) / 1000;
  if (!Number.isFinite(volumeCm3) || volumeCm3 <= 0) return null;

  return {
    volumeCm3: Number(volumeCm3.toFixed(2)),
    dimensionsMm: {
      x: Number(dx.toFixed(1)),
      y: Number(dy.toFixed(1)),
      z: Number(dz.toFixed(1)),
    },
    triangleCount: triCount,
    exceedsBuildVolume:
      dx > PRINT_3D_MAX_EDGE_MM ||
      dy > PRINT_3D_MAX_EDGE_MM ||
      dz > PRINT_3D_MAX_EDGE_MM,
  };
}

function parseObj(text: string): ParsedMeshStats | null {
  const vertices: Array<[number, number, number]> = [];
  let minX = Infinity;
  let minY = Infinity;
  let minZ = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  let maxZ = -Infinity;
  let volMm3 = 0;
  let triCount = 0;

  const lines = text.split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("v ")) {
      const parts = line.split(/\s+/);
      if (parts.length >= 4) {
        const x = parseFloat(parts[1]);
        const y = parseFloat(parts[2]);
        const z = parseFloat(parts[3]);
        if (Number.isFinite(x) && Number.isFinite(y) && Number.isFinite(z)) {
          vertices.push([x, y, z]);
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
          if (z < minZ) minZ = z;
          if (z > maxZ) maxZ = z;
        }
      }
    } else if (line.startsWith("f ")) {
      const parts = line.split(/\s+/).slice(1);
      if (parts.length >= 3) {
        const indices = parts
          .map((token) => {
            const idx = parseInt(token.split("/")[0], 10);
            if (!Number.isFinite(idx)) return -1;
            return idx < 0 ? vertices.length + idx : idx - 1;
          })
          .filter((idx) => idx >= 0 && idx < vertices.length);

        for (let i = 1; i + 1 < indices.length; i++) {
          const a = vertices[indices[0]];
          const b = vertices[indices[i]];
          const c = vertices[indices[i + 1]];
          volMm3 += signedTetrahedronVolume(
            a[0],
            a[1],
            a[2],
            b[0],
            b[1],
            b[2],
            c[0],
            c[1],
            c[2],
          );
          triCount += 1;
        }
      }
    }
  }

  if (triCount === 0 || vertices.length === 0) return null;

  const dx = Math.max(0, maxX - minX);
  const dy = Math.max(0, maxY - minY);
  const dz = Math.max(0, maxZ - minZ);
  const volumeCm3 = Math.abs(volMm3) / 1000;
  if (!Number.isFinite(volumeCm3) || volumeCm3 <= 0) return null;

  return {
    volumeCm3: Number(volumeCm3.toFixed(2)),
    dimensionsMm: {
      x: Number(dx.toFixed(1)),
      y: Number(dy.toFixed(1)),
      z: Number(dz.toFixed(1)),
    },
    triangleCount: triCount,
    exceedsBuildVolume:
      dx > PRINT_3D_MAX_EDGE_MM ||
      dy > PRINT_3D_MAX_EDGE_MM ||
      dz > PRINT_3D_MAX_EDGE_MM,
  };
}

/**
 * Parses an STL (binary or ASCII) or OBJ file in the browser to compute
 * bounding box (mm) and mesh volume (cm3). Returns null for STEP/3MF/ZIP
 * so the user can enter/confirm estimated weight manually.
 */
export async function analyze3dModelFile(
  file: File,
): Promise<ParsedMeshStats | null> {
  const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
  try {
    if (ext === "stl") {
      const buffer = await file.arrayBuffer();
      const binary = parseBinaryStl(buffer);
      if (binary) return binary;
      const text = new TextDecoder("utf-8").decode(buffer);
      return parseAsciiStl(text);
    }
    if (ext === "obj") {
      const text = await file.text();
      return parseObj(text);
    }
  } catch {
    return null;
  }
  return null;
}
