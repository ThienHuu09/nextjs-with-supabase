-- Studio 3D Showcase Models (Admin-managed gallery for /in-3d)
CREATE TABLE IF NOT EXISTS public.studio_3d_models (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  source text NOT NULL DEFAULT 'studio' CHECK (source IN ('thingiverse', 'makerworld', 'studio')),
  category text NOT NULL DEFAULT 'trang-tri',
  image_url text NOT NULL,
  external_url text,
  author_name text NOT NULL DEFAULT '3D&Slide Studio',
  recommended_material text NOT NULL DEFAULT 'pla' CHECK (recommended_material IN ('pla', 'petg', 'abs', 'tpu')),
  estimated_weight_grams integer NOT NULL DEFAULT 30 CHECK (estimated_weight_grams >= 1),
  likes_count integer NOT NULL DEFAULT 0,
  downloads_count integer NOT NULL DEFAULT 0,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.studio_3d_models ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Public read active studio 3d models" ON public.studio_3d_models;
CREATE POLICY "Public read active studio 3d models"
  ON public.studio_3d_models
  FOR SELECT
  USING (is_active = true);
