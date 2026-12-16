import { NextResponse, type NextRequest } from "next/server";
import {
  buildExternalSearchQuery,
  CATALOG_3D_MODELS,
  type Catalog3dModel,
  type Model3dCategory,
  type Model3dSource,
} from "@/lib/print-3d-catalog";
import type { Print3dMaterialId } from "@/lib/print-3d";
import { createClient } from "@/lib/supabase/server";
import { hasEnvVars } from "@/lib/utils";

interface ThingiverseHit {
  id: number;
  name?: string;
  thumbnail?: string;
  preview_image?: string;
  public_url?: string;
  like_count?: number;
  collect_count?: number;
  creator?: {
    name?: string;
    first_name?: string;
  };
}

async function fetchLiveThingiverse(
  query: string,
  sort: string,
): Promise<Catalog3dModel[]> {
  const token = process.env.THINGIVERSE_ACCESS_TOKEN?.trim();
  if (!token) return [];

  const enQuery = buildExternalSearchQuery(query || "3d print");
  const tvSort = sort === "popular" ? "popular" : "relevant";
  const url = `https://api.thingiverse.com/search/${encodeURIComponent(
    enQuery,
  )}?type=things&sort=${tvSort}&per_page=15`;

  try {
    const res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      next: { revalidate: 300 },
    });
    if (!res.ok) return [];
    const data = (await res.json()) as { hits?: ThingiverseHit[] };
    const hits = Array.isArray(data?.hits) ? data.hits : [];

    return hits
      .filter((h) => h && h.id && (h.preview_image || h.thumbnail))
      .map((h) => ({
        id: `tv-live-${h.id}`,
        title: h.name || `Thingiverse #${h.id}`,
        englishQuery: h.name || enQuery,
        description: `Mẫu trực tiếp từ Thingiverse — tải file STL gốc hoặc bấm đặt in ngay tại 3D&Slide Studio.`,
        source: "thingiverse" as Model3dSource,
        category: "trang-tri" as Model3dCategory,
        recommendedMaterial: "pla" as Print3dMaterialId,
        estimatedWeightGrams: 40,
        dimensionsMm: { x: 100, y: 100, z: 60 },
        popularity: h.like_count ?? 100,
        likesCount: h.like_count ?? 0,
        downloadsCount: h.collect_count ?? 0,
        authorName: h.creator?.name || h.creator?.first_name || "Thingiverse",
        imageUrl: h.preview_image || h.thumbnail || "/models-3d/octopus.jpg",
        accentGradient: "from-sky-500/25 via-cyan-500/15 to-blue-500/25",
        emoji: "🧊",
        externalUrl: h.public_url || `https://www.thingiverse.com/thing:${h.id}`,
      }));
  } catch {
    return [];
  }
}

export async function GET(request: NextRequest) {
  const sp = request.nextUrl.searchParams;
  const q = (sp.get("q") || "").trim();
  const source = (sp.get("source") || "all").trim();
  const sort = (sp.get("sort") || "relevant").trim();

  const dbModels: Catalog3dModel[] = [];

  if (hasEnvVars) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("studio_3d_models")
        .select(
          "id, title, description, source, category, image_url, external_url, author_name, recommended_material, estimated_weight_grams, likes_count, downloads_count",
        )
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(60);

      for (const row of data ?? []) {
        dbModels.push({
          id: `db-${row.id}`,
          title: row.title as string,
          englishQuery: row.title as string,
          description: (row.description as string | null) || "",
          source: (row.source as Model3dSource) || "studio",
          category: (row.category as Model3dCategory) || "trang-tri",
          recommendedMaterial:
            (row.recommended_material as Print3dMaterialId) || "pla",
          estimatedWeightGrams: Number(row.estimated_weight_grams) || 30,
          dimensionsMm: { x: 100, y: 100, z: 50 },
          popularity: Number(row.likes_count) || 50,
          likesCount: Number(row.likes_count) || 0,
          downloadsCount: Number(row.downloads_count) || 0,
          authorName: (row.author_name as string) || "3D&Slide Studio",
          imageUrl: row.image_url as string,
          accentGradient: "from-violet-500/30 via-indigo-500/20 to-sky-500/25",
          emoji: "🧊",
          externalUrl:
            typeof row.external_url === "string" &&
            (row.external_url.startsWith("https://") ||
              row.external_url.startsWith("http://") ||
              row.external_url.startsWith("/"))
              ? row.external_url
              : "/in-3d?service=print_3d",
        });
      }
    } catch {
      // Ignore if table not yet migrated
    }
  }

  const liveThingiverse =
    source === "all" || source === "thingiverse"
      ? await fetchLiveThingiverse(q, sort)
      : [];

  return NextResponse.json({
    liveThingiverseEnabled: Boolean(process.env.THINGIVERSE_ACCESS_TOKEN),
    models: [...dbModels, ...liveThingiverse, ...CATALOG_3D_MODELS],
  });
}
