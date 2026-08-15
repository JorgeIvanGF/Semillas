-- =====================================================================
-- Migration 005 - Soporte extracurriculares y tabla de historial de precios
-- =====================================================================

-- 1. Ampliar el CHECK de tipo en conceptos_cobro para permitir 'extracurricular'
ALTER TABLE public.conceptos_cobro
  DROP CONSTRAINT IF EXISTS conceptos_cobro_tipo_check;

ALTER TABLE public.conceptos_cobro
  ADD CONSTRAINT conceptos_cobro_tipo_check
  CHECK (tipo IN ('unico', 'mensual', 'opcional', 'extracurricular'));

-- 2. Tabla de historial de precios (permite rastrear cambios de monto por concepto)
CREATE TABLE IF NOT EXISTS public.precio_historial (
  id          uuid           PRIMARY KEY DEFAULT gen_random_uuid(),
  concepto_id uuid           NOT NULL REFERENCES public.conceptos_cobro(id) ON DELETE CASCADE,
  monto       numeric(12,2)  NOT NULL,
  vigente_desde date         NOT NULL DEFAULT current_date,
  created_at  timestamptz    NOT NULL DEFAULT now()
);

-- Indice para consultas por concepto ordenadas por vigencia
CREATE INDEX IF NOT EXISTS idx_precio_historial_concepto_vigencia
  ON public.precio_historial (concepto_id, vigente_desde DESC);

-- 3. RLS para precio_historial
ALTER TABLE public.precio_historial ENABLE ROW LEVEL SECURITY;

-- Lectura: cualquier usuario autenticado puede leer el historial
CREATE POLICY "Authenticated users can read precio_historial"
  ON public.precio_historial
  FOR SELECT
  TO authenticated
  USING (true);

-- Escritura: solo admins (role = 'admin' en perfiles)
CREATE POLICY "Admins can insert precio_historial"
  ON public.precio_historial
  FOR INSERT
  TO authenticated
  WITH CHECK (
    EXISTS (
      SELECT 1 FROM public.perfiles
      WHERE perfiles.id = auth.uid() AND perfiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can update precio_historial"
  ON public.precio_historial
  FOR UPDATE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles
      WHERE perfiles.id = auth.uid() AND perfiles.role = 'admin'
    )
  );

CREATE POLICY "Admins can delete precio_historial"
  ON public.precio_historial
  FOR DELETE
  TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.perfiles
      WHERE perfiles.id = auth.uid() AND perfiles.role = 'admin'
    )
  );
