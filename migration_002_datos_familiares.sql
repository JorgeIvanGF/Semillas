-- =====================================================================
-- MIGRACIÓN 002 — Ficha ampliada del estudiante (salud + datos familiares)
-- =====================================================================
-- Ejecutar en el SQL Editor de Supabase, sobre un proyecto que YA tiene
-- el schema.sql original aplicado (no reemplaza tablas, las modifica).
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Separar nombre_completo en nombres + apellidos
-- ---------------------------------------------------------------------
alter table public.estudiantes add column nombres text;
alter table public.estudiantes add column apellidos text;

-- Migra los estudiantes que ya existan: toma la primera palabra como
-- "nombres" y el resto como "apellidos". Es una división aproximada —
-- si ya creaste estudiantes de prueba, revisa/corrige el resultado en
-- el Table Editor después de correr esto.
update public.estudiantes
set
  nombres = split_part(nombre_completo, ' ', 1),
  apellidos = trim(substring(nombre_completo from position(' ' in nombre_completo)))
where nombres is null;

alter table public.estudiantes alter column nombres set not null;
alter table public.estudiantes alter column apellidos set not null;

-- nombre_completo pasa a ser una columna calculada automáticamente:
-- ya no se inserta directamente, se arma sola a partir de nombres+apellidos.
alter table public.estudiantes drop column nombre_completo;
alter table public.estudiantes add column nombre_completo text
  generated always as (trim(nombres || ' ' || apellidos)) stored;

-- ---------------------------------------------------------------------
-- 2. Datos personales adicionales
-- ---------------------------------------------------------------------
alter table public.estudiantes
  add column lugar_nacimiento text,
  add column eps text,
  add column tipo_sangre text check (tipo_sangre in ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  add column alergias text,
  add column diagnostico text,
  add column con_quien_convive text;

-- ---------------------------------------------------------------------
-- 3. Datos familiares (padre / madre) — solo información de contacto,
--    NO tienen cuenta de acceso propia.
-- ---------------------------------------------------------------------
alter table public.estudiantes
  add column padre_nombre text,
  add column padre_telefono text,
  add column padre_email text,
  add column padre_direccion text,
  add column madre_nombre text,
  add column madre_telefono text,
  add column madre_email text,
  add column madre_direccion text,
  add column relacion_acudiente text; -- 'Padre' | 'Madre' | texto libre si es "otro"

-- ---------------------------------------------------------------------
-- 4. Dirección del acudiente (quien sí tiene cuenta de acceso)
-- ---------------------------------------------------------------------
alter table public.profiles add column direccion text;

-- =====================================================================
-- FIN DE LA MIGRACIÓN
-- =====================================================================
