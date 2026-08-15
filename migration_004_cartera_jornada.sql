-- =====================================================================
-- MIGRACIÓN 004 — Cartera con cargos + abonos, Jornada del estudiante
-- =====================================================================
-- Ejecutar en el SQL Editor de Supabase.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Jornada del estudiante
-- ---------------------------------------------------------------------
alter table public.estudiantes
  add column jornada text check (jornada in ('Mañana', 'Tarde', 'Completa'));

-- ---------------------------------------------------------------------
-- 2. Renombrar pagos -> cargos (lo que se DEBE, antes de que se pague).
--    Postgres conserva las policies de RLS al renombrar una tabla.
-- ---------------------------------------------------------------------
alter table public.pagos rename to cargos;

-- El modelo anterior guardaba fecha_pago/metodo_pago/registrado_por en
-- la misma fila del cargo, asumiendo un solo pago completo. Ahora esos
-- datos viven en la tabla `abonos` (uno o varios pagos parciales por
-- cargo), así que se retiran de aquí.
alter table public.cargos drop column if exists fecha_pago;
alter table public.cargos drop column if exists metodo_pago;
alter table public.cargos drop column if exists registrado_por;

-- El estado ya no incluye 'vencido' como valor guardado -- se calcula
-- al vuelo comparando fecha_vencimiento con la fecha actual. Solo se
-- guardan los estados que dependen de abonos reales (eventos), nunca
-- del paso del tiempo.
alter table public.cargos drop constraint if exists pagos_estado_check;
alter table public.cargos
  add constraint cargos_estado_check check (estado in ('pendiente', 'parcial', 'pagado'));
update public.cargos set estado = 'pendiente' where estado = 'vencido';

comment on table public.cargos is 'Lo que se le debe cobrar a un estudiante (cargo/factura). El saldo real se calcula contra sus abonos.';

-- ---------------------------------------------------------------------
-- 3. Abonos — cada pago (completo o parcial) aplicado a un cargo
-- ---------------------------------------------------------------------
create table public.abonos (
  id             uuid primary key default gen_random_uuid(),
  cargo_id       uuid not null references public.cargos(id) on delete cascade,
  monto          numeric(12,2) not null check (monto > 0),
  fecha_abono    date not null default current_date,
  metodo_pago    text check (metodo_pago in ('efectivo', 'transferencia', 'tarjeta', 'pse')),
  registrado_por uuid references public.profiles(id),
  notas          text,
  created_at     timestamptz not null default now()
);

create index idx_abonos_cargo on public.abonos(cargo_id);

-- Recalcula el estado del cargo automáticamente cada vez que se
-- crea/edita/borra un abono. Así el estado siempre refleja la realidad
-- sin que el admin tenga que actualizarlo a mano.
create or replace function public.recalcular_estado_cargo()
returns trigger
language plpgsql
security definer set search_path = public
as $$
declare
  v_cargo_id uuid := coalesce(new.cargo_id, old.cargo_id);
  v_monto    numeric;
  v_abonado  numeric;
begin
  select monto into v_monto from public.cargos where id = v_cargo_id;
  select coalesce(sum(monto), 0) into v_abonado from public.abonos where cargo_id = v_cargo_id;

  update public.cargos
  set estado = case
    when v_abonado >= v_monto then 'pagado'
    when v_abonado > 0 then 'parcial'
    else 'pendiente'
  end
  where id = v_cargo_id;

  return null;
end;
$$;

create trigger trg_abonos_recalcula
  after insert or update or delete on public.abonos
  for each row execute function public.recalcular_estado_cargo();

-- Ya no hace falta el job que marcaba 'vencido' -- "en mora" ahora se
-- calcula en el cliente (fecha_vencimiento < hoy AND saldo > 0), sin
-- depender de ningún cron.
drop function if exists public.actualizar_pagos_vencidos();

-- ---------------------------------------------------------------------
-- 4. Vista con el saldo ya calculado, para no sumar abonos a mano en
--    cada consulta desde el frontend.
-- ---------------------------------------------------------------------
create view public.vw_cargos_saldo
  with (security_invoker = true) as
select
  c.*,
  coalesce(sum(a.monto), 0) as monto_abonado,
  c.monto - coalesce(sum(a.monto), 0) as saldo
from public.cargos c
left join public.abonos a on a.cargo_id = c.id
group by c.id;

grant select on public.vw_cargos_saldo to authenticated;

-- ---------------------------------------------------------------------
-- 5. RLS de abonos (mismo patrón que cargos: admin todo, padre solo lectura
--    de los abonos de sus propios hijos)
-- ---------------------------------------------------------------------
alter table public.abonos enable row level security;

create policy "abonos_select_propio_o_admin"
  on public.abonos for select
  using (
    public.is_admin()
    or exists (
      select 1 from public.cargos c
      where c.id = abonos.cargo_id and public.es_acudiente_de(c.estudiante_id)
    )
  );

create policy "abonos_admin_write"
  on public.abonos for all
  using (public.is_admin());

-- =====================================================================
-- FIN DE LA MIGRACIÓN
-- =====================================================================
