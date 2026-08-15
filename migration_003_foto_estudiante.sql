-- =====================================================================
-- MIGRACIÓN 003 — Foto del estudiante
-- =====================================================================
-- Ejecutar en el SQL Editor de Supabase.
-- =====================================================================

alter table public.estudiantes add column foto_url text;

-- Bucket de Storage para las fotos. Público para simplicidad (igual
-- patrón que usaste en CASTFOLIO): la ruta de cada foto usa el UUID del
-- estudiante, así que no es adivinable, aunque técnicamente cualquiera
-- con el link exacto podría verla. Si más adelante quieres restringirlo
-- solo a admin + el acudiente correspondiente, se puede endurecer con
-- policies que usen public.es_acudiente_de() sobre storage.objects.
insert into storage.buckets (id, name, public)
values ('estudiantes-fotos', 'estudiantes-fotos', true)
on conflict (id) do nothing;

create policy "fotos_estudiantes_lectura_publica"
  on storage.objects for select
  using (bucket_id = 'estudiantes-fotos');

create policy "fotos_estudiantes_admin_sube"
  on storage.objects for insert
  with check (bucket_id = 'estudiantes-fotos' and public.is_admin());

create policy "fotos_estudiantes_admin_actualiza"
  on storage.objects for update
  using (bucket_id = 'estudiantes-fotos' and public.is_admin());

create policy "fotos_estudiantes_admin_elimina"
  on storage.objects for delete
  using (bucket_id = 'estudiantes-fotos' and public.is_admin());

-- =====================================================================
-- FIN DE LA MIGRACIÓN
-- =====================================================================
