-- =====================================================================
-- SEMILLAS DEL SABER — Esquema de Base de Datos (Supabase / PostgreSQL)
-- =====================================================================
-- Ejecutar completo en el SQL Editor de Supabase, en un proyecto NUEVO.
-- (Si tu proyecto ya existe, usa las migraciones 002/003/004 en vez de
-- este archivo — este es el punto de partida "todo en uno" al día.)
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------------------------------------------------------------------
-- 1. PROFILES  (1:1 con auth.users) — solo el ACUDIENTE tiene login
-- ---------------------------------------------------------------------
create table public.profiles (
  id              uuid primary key references auth.users(id) on delete cascade,
  role            text not null check (role in ('admin', 'padre')),
  nombre_completo text not null,
  telefono        text,
  direccion       text,
  email           text,
  created_at      timestamptz not null default now()
);

comment on table public.profiles is 'Extiende auth.users con rol y datos de contacto.';

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer set search_path = public
as $$
begin
  insert into public.profiles (id, role, nombre_completo, email)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'role', 'padre'),
    coalesce(new.raw_user_meta_data->>'nombre_completo', new.email),
    new.email
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------
-- 2. GRADOS (orden estricto por edad)
-- ---------------------------------------------------------------------
create table public.grados (
  id      uuid primary key default gen_random_uuid(),
  nombre  text not null unique,
  orden   int  not null unique check (orden between 1 and 4)
);

insert into public.grados (nombre, orden) values
  ('Párvulos',   1),
  ('Pre-Jardín', 2),
  ('Jardín',     3),
  ('Transición', 4);

-- ---------------------------------------------------------------------
-- 3. ESTUDIANTES
-- ---------------------------------------------------------------------
create table public.estudiantes (
  id                uuid primary key default gen_random_uuid(),
  nombres           text not null,
  apellidos         text not null,
  nombre_completo   text generated always as (trim(nombres || ' ' || apellidos)) stored,
  fecha_nacimiento  date,
  lugar_nacimiento  text,
  grado_id          uuid not null references public.grados(id),
  jornada           text check (jornada in ('Mañana', 'Tarde', 'Completa')),
  acudiente_id      uuid not null references public.profiles(id) on delete restrict,
  activo            boolean not null default true,
  foto_url          text,
  created_at        timestamptz not null default now(),

  -- Salud
  eps               text,
  tipo_sangre       text check (tipo_sangre in ('O+','O-','A+','A-','B+','B-','AB+','AB-')),
  alergias          text,
  diagnostico       text,
  con_quien_convive text,

  -- Familia (padre/madre son solo contacto, no tienen login propio)
  padre_nombre       text,
  padre_telefono     text,
  padre_email        text,
  padre_direccion    text,
  madre_nombre       text,
  madre_telefono     text,
  madre_email        text,
  madre_direccion    text,
  relacion_acudiente text -- 'Padre' | 'Madre' | texto libre si es "otro"
);

create index idx_estudiantes_acudiente on public.estudiantes(acudiente_id);
create index idx_estudiantes_grado on public.estudiantes(grado_id);

-- ---------------------------------------------------------------------
-- 4. CONCEPTOS DE COBRO
-- ---------------------------------------------------------------------
create table public.conceptos_cobro (
  id       uuid primary key default gen_random_uuid(),
  nombre   text not null unique,
  tipo     text not null check (tipo in ('unico', 'mensual', 'opcional')),
  monto    numeric(12,2) not null check (monto >= 0),
  activo   boolean not null default true
);

insert into public.conceptos_cobro (nombre, tipo, monto) values
  ('Matrícula',            'unico',    650000),
  ('Pensión',               'mensual',  380000),
  ('Restaurante Escolar',   'opcional', 180000),
  ('Materiales / Útiles',   'unico',    220000);

-- ---------------------------------------------------------------------
-- 5. SERVICIOS_ESTUDIANTE — qué conceptos opcionales consume cada alumno.
--    Si jornada = 'Completa', el Restaurante se asigna automáticamente
--    desde la app al crear el estudiante (regla de negocio, no trigger).
-- ---------------------------------------------------------------------
create table public.servicios_estudiante (
  id             uuid primary key default gen_random_uuid(),
  estudiante_id  uuid not null references public.estudiantes(id) on delete cascade,
  concepto_id    uuid not null references public.conceptos_cobro(id),
  activo         boolean not null default true,
  fecha_inicio   date not null default current_date,
  unique (estudiante_id, concepto_id)
);

-- ---------------------------------------------------------------------
-- 6. CARGOS — lo que se DEBE (antes de pagarse). Un cargo empieza en
--    'pendiente' y se salda con uno o varios abonos.
-- ---------------------------------------------------------------------
create table public.cargos (
  id                uuid primary key default gen_random_uuid(),
  estudiante_id     uuid not null references public.estudiantes(id) on delete cascade,
  concepto_id       uuid not null references public.conceptos_cobro(id),
  periodo           text not null,              -- ej: '2026-01' para pensión, 'anual' para matrícula
  monto             numeric(12,2) not null check (monto >= 0),
  fecha_vencimiento date not null,
  estado            text not null default 'pendiente' check (estado in ('pendiente', 'parcial', 'pagado')),
  notas             text,
  created_at        timestamptz not null default now()
);

comment on table public.cargos is 'Lo que se le debe cobrar a un estudiante. "En mora" se calcula en el cliente (fecha_vencimiento < hoy AND saldo > 0), no se guarda como estado.';

create index idx_cargos_estudiante on public.cargos(estudiante_id);
create index idx_cargos_estado on public.cargos(estado);
create index idx_cargos_periodo on public.cargos(periodo);

-- ---------------------------------------------------------------------
-- 7. ABONOS — cada pago (completo o parcial) aplicado a un cargo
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

-- Vista con el saldo ya calculado (monto - suma de abonos), para no
-- tener que sumarlo a mano en cada consulta del frontend.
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
-- 8. MATERIALES (catálogo por grado) + ENTREGA (estado por alumno)
-- ---------------------------------------------------------------------
create table public.materiales (
  id           uuid primary key default gen_random_uuid(),
  grado_id     uuid not null references public.grados(id) on delete cascade,
  nombre_item  text not null,
  cantidad     int not null default 1,
  obligatorio  boolean not null default true
);

create table public.materiales_entregas (
  id            uuid primary key default gen_random_uuid(),
  estudiante_id uuid not null references public.estudiantes(id) on delete cascade,
  material_id   uuid not null references public.materiales(id) on delete cascade,
  entregado     boolean not null default false,
  fecha_entrega date,
  unique (estudiante_id, material_id)
);

-- =====================================================================
-- FUNCIONES DE APOYO PARA RLS
-- =====================================================================
create or replace function public.is_admin()
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.es_acudiente_de(p_estudiante_id uuid)
returns boolean
language sql
security definer set search_path = public
stable
as $$
  select exists (
    select 1 from public.estudiantes
    where id = p_estudiante_id and acudiente_id = auth.uid()
  );
$$;

-- =====================================================================
-- ROW LEVEL SECURITY
-- =====================================================================
alter table public.profiles             enable row level security;
alter table public.grados               enable row level security;
alter table public.estudiantes          enable row level security;
alter table public.conceptos_cobro      enable row level security;
alter table public.servicios_estudiante enable row level security;
alter table public.cargos               enable row level security;
alter table public.abonos               enable row level security;
alter table public.materiales           enable row level security;
alter table public.materiales_entregas  enable row level security;

-- --- profiles ---
create policy "profiles_select_own_or_admin"
  on public.profiles for select
  using (id = auth.uid() or public.is_admin());

create policy "profiles_update_own"
  on public.profiles for update
  using (id = auth.uid());

create policy "profiles_admin_all"
  on public.profiles for all
  using (public.is_admin());

-- --- grados ---
create policy "grados_select_authenticated"
  on public.grados for select
  using (auth.role() = 'authenticated');

create policy "grados_admin_write"
  on public.grados for all
  using (public.is_admin());

-- --- estudiantes ---
create policy "estudiantes_select_propio_o_admin"
  on public.estudiantes for select
  using (acudiente_id = auth.uid() or public.is_admin());

create policy "estudiantes_admin_write"
  on public.estudiantes for all
  using (public.is_admin());

-- --- conceptos_cobro ---
create policy "conceptos_select_authenticated"
  on public.conceptos_cobro for select
  using (auth.role() = 'authenticated');

create policy "conceptos_admin_write"
  on public.conceptos_cobro for all
  using (public.is_admin());

-- --- servicios_estudiante ---
create policy "servicios_select_propio_o_admin"
  on public.servicios_estudiante for select
  using (public.es_acudiente_de(estudiante_id) or public.is_admin());

create policy "servicios_admin_write"
  on public.servicios_estudiante for all
  using (public.is_admin());

-- --- cargos ---
create policy "cargos_select_propio_o_admin"
  on public.cargos for select
  using (public.es_acudiente_de(estudiante_id) or public.is_admin());

create policy "cargos_admin_write"
  on public.cargos for all
  using (public.is_admin());

-- --- abonos ---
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

-- --- materiales ---
create policy "materiales_select_authenticated"
  on public.materiales for select
  using (auth.role() = 'authenticated');

create policy "materiales_admin_write"
  on public.materiales for all
  using (public.is_admin());

-- --- materiales_entregas ---
create policy "entregas_select_propio_o_admin"
  on public.materiales_entregas for select
  using (public.es_acudiente_de(estudiante_id) or public.is_admin());

create policy "entregas_admin_write"
  on public.materiales_entregas for all
  using (public.is_admin());

-- =====================================================================
-- STORAGE — fotos de estudiante
-- =====================================================================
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
-- FIN DEL SCRIPT
-- =====================================================================
