# Semillas del Saber — Gestión Administrativa y de Cartera

Aplicación web para la gestión académica y financiera del colegio infantil
**Semillas del Saber**. Construida con React + TypeScript + Vite + Tailwind CSS,
sobre Supabase (PostgreSQL, Auth, RLS).

## Puesta en marcha

```bash
npm install
cp .env.example .env        # completa con tus credenciales de Supabase
npm run dev
```

⚠️ **`VITE_SUPABASE_URL` va SIN `/rest/v1/` al final** — solo
`https://tu-proyecto.supabase.co`. `supabase-js` arma esa ruta
internamente; si la incluyes, todas las consultas fallan.

1. Crea un proyecto en [supabase.com](https://supabase.com).
2. En el **SQL Editor**, ejecuta el contenido completo de `schema.sql`.
3. Si vienes de una versión anterior del proyecto, ejecuta también, **en
   este orden**:
   - `migration_002_datos_familiares.sql` (ficha ampliada: salud, familia)
   - `migration_003_foto_estudiante.sql` (foto del estudiante + bucket de Storage)
   - `migration_004_cartera_jornada.sql` (Cartera con cargos+abonos, Jornada)

   Un proyecto nuevo ya nace con todo esto incluido en `schema.sql`.
4. Copia `Project URL` y `anon public key` (Settings → API) a tu `.env`.
5. Para crear el primer usuario **admin**: regístralo desde
   `supabase.auth.signUp` (o desde el Dashboard de Supabase → Authentication
   → Add user) y luego, en la tabla `profiles`, cambia su `role` a
   `'admin'` manualmente.

## Alta de estudiantes (Camino A)

Desde **Estudiantes → "Nuevo estudiante"**, el admin llena los datos del
alumno **y** del acudiente en la misma pantalla — no hay un paso previo de
"crear el padre":

- Si el email del acudiente ya existe (caso de **hermanos**), el botón
  "Verificar" lo detecta y el nuevo estudiante se vincula a esa cuenta
  existente, sin duplicarla.
- Si es un acudiente nuevo, se genera una contraseña temporal en pantalla
  (con opción de regenerarla) que el admin comparte manualmente. El
  acudiente inicia sesión con esas credenciales en el Portal de Padres.

Por qué el acudiente sigue siendo el que tiene la cuenta (y no el
estudiante): en Supabase solo puede iniciar sesión quien tiene una fila en
`auth.users`; un estudiante de preescolar nunca inicia sesión, así que la
cuenta de acceso pertenece siempre al acudiente. El formulario unifica la
creación de ambos para que, desde la perspectiva del admin, se sienta como
un solo paso.

Técnicamente, la cuenta del acudiente se crea con un **cliente Supabase
auxiliar aislado** (`src/lib/supabaseAuxClient.ts`, `persistSession: false`)
para que `auth.signUp()` no reemplace la sesión activa del admin en el
navegador.

⚠️ **Revisa esta configuración en tu proyecto de Supabase:**
Authentication → Providers → Email → **"Confirm email"**. Si está
activado, el acudiente no podrá iniciar sesión con la contraseña temporal
hasta confirmar su correo (recibirá un email de Supabase). Para un colegio
pequeño donde el admin entrega la contraseña en persona, lo más simple
suele ser **desactivar esa opción**, así el acudiente puede entrar de
inmediato.

## Estructura del proyecto

```
src/
├── types/index.ts              # Tipos TS espejo del esquema SQL
├── lib/
│   ├── supabaseClient.ts       # Cliente Supabase (usa variables VITE_*)
│   └── format.ts                # Helpers de moneda / fecha
├── components/
│   ├── EstadoBadge.tsx          # Badge Al día / En mora / Pendiente
│   ├── admin/
│   │   ├── AdminSidebar.tsx     # Navegación admin + módulos "Próximamente"
│   │   ├── MetricCard.tsx
│   │   └── RegistrarPagoModal.tsx
│   └── padre/
│       └── MaterialesChecklist.tsx
├── pages/
│   ├── LandingPage.tsx          # Selector de rol
│   ├── AdminDashboard.tsx       # Panel de administración
│   └── ParentPortal.tsx         # Portal del acudiente
└── App.tsx                      # Enrutador simple basado en estado
```

> **Nota:** las páginas de Dashboard y Portal usan datos de ejemplo
> (`_MOCK`) con comentarios que indican exactamente la consulta Supabase
> que los reemplaza en producción. Esto permite revisar la UI de inmediato
> sin depender de datos reales, y conectar el backend de forma incremental.

## Decisiones de arquitectura

- **RLS como única fuente de verdad de permisos.** Las políticas en
  `schema.sql` garantizan que un `padre` solo pueda leer sus propios
  estudiantes, pagos y entregas de materiales — incluso si el frontend
  tuviera un error, el backend no expone datos ajenos.
- **`is_admin()` y `es_acudiente_de()` como funciones `security definer`**
  evitan la recursión infinita típica de las políticas RLS que consultan
  su propia tabla (`profiles` consultando `profiles`).
- **Estados de pago (`pagado` / `pendiente` / `vencido`)** se calculan por
  fila de pago, no por estudiante. El "estado general" del estudiante
  (Al día / En mora) es una agregación en el cliente (o se puede exponer
  como una vista SQL `vw_estado_cartera` si el volumen de datos crece).
- **`servicios_estudiante`** desacopla "qué conceptos opcionales consume
  un alumno" (p. ej. Restaurante) de los `pagos` en sí, para poder generar
  automáticamente el cobro mensual correcto según los servicios activos.
- **Cliente auxiliar aislado para altas de acudientes**
  (`supabaseAuxClient.ts`): `auth.signUp()` inicia sesión automáticamente
  como el usuario recién creado. Ejecutarlo con el cliente principal
  reemplazaría la sesión del admin en el navegador. El cliente auxiliar usa
  `persistSession: false`, así que esa sesión temporal nunca toca
  `localStorage` y la sesión del admin queda intacta.
- **`materiales` vs `materiales_entregas`**: el catálogo por grado es
  independiente del registro de entrega por alumno, permitiendo que el
  colegio publique la lista una vez y controle la entrega individualmente.

## Escalabilidad futura

El `AdminSidebar` ya reserva espacio visual (sección "Próximamente") para:

- **Control de Asistencia**
- **Circulares**
- **Agenda Escolar**

Para activarlos: crear la tabla correspondiente + políticas RLS en Supabase,
mover el ítem de `ITEMS_FUTUROS` a `ITEMS_ACTIVOS` en `AdminSidebar.tsx`, y
construir la vista en `src/pages/`.

## Cómo funciona Cartera (cargos + abonos)

Se separaron dos conceptos que antes vivían mezclados en una sola tabla
`pagos`:

- **`cargos`** — lo que se DEBE. Se crea con el botón "Nuevo cargo" (en
  el Dashboard o en Cartera), antes de que se pague. Empieza en
  `pendiente`.
- **`abonos`** — lo que se HA PAGADO. Uno o varios por cargo (pagos
  parciales). El saldo del cargo = monto − suma de sus abonos.

El estado de un cargo se recalcula solo mediante un trigger cada vez que
se crea/edita/borra un abono: `pagado` si el saldo llega a 0, `parcial`
si hay algo pagado pero no todo, `pendiente` si no se ha pagado nada.

**"En mora" nunca se guarda en la base de datos.** Se calcula en el
cliente (`src/lib/cargos.ts` → `estadoVisual()`) comparando
`fecha_vencimiento` con la fecha de hoy. Así siempre es exacto, sin
depender de ningún cron/job programado.

Flujos disponibles:
- **"Nuevo cargo"** (`NuevoCargoModal.tsx`) — crea un cargo. Tiene un
  checkbox "Ya fue pagado" para los casos donde alguien paga en efectivo
  algo que no estaba pre-facturado: crea el cargo y el abono completo en
  un solo paso.
- **"Abonar"** (`AbonarModal.tsx`) — sobre un cargo con saldo > 0,
  registra un pago parcial o total.
- **Cartera & Pagos** — lista todos los cargos con filtro por estado,
  grado, y buscador por estudiante; usa la vista `vw_cargos_saldo`
  (saldo ya calculado) en vez de sumar abonos a mano en cada consulta.

## Jornada y servicios contratados

Cada estudiante tiene una `jornada` (Mañana / Tarde / Completa),
capturada en el formulario de alta. Regla de negocio: **Jornada
Completa incluye el Restaurante Escolar automáticamente** (se inserta
en `servicios_estudiante` al crear el estudiante); en Mañana/Tarde es
opcional y se activa/desactiva desde "Ver ficha" → Servicios
contratados.

La Pensión mantiene un único precio, igual en cualquier jornada. Si
más adelante cambia (ej. jornada completa cuesta más), habría que
mover el monto de `conceptos_cobro` (un valor fijo) a una tabla de
tarifas por jornada — avísame cuando tengas esos valores definidos.

## Control de acceso admin vs. padres

`App.tsx` recuerda por cuál puerta entró la persona (`login_admin` o
`login_padre`). Si el rol real en `profiles` no coincide con esa puerta,
cierra la sesión de inmediato y muestra un mensaje explicativo en el
propio formulario ("Esta cuenta es de Administración, usa el otro
acceso"), en vez de redirigir en silencio al panel correcto.

## Gestión de estudiantes

Desde **Estudiantes** ahora se puede:

- **Buscar** por nombre con el cuadro de búsqueda.
- **Activar/Inactivar** con el botón de encendido — no borra nada, solo
  cambia `estudiantes.activo` (útil para un estudiante que se retira a
  mitad de año, sin perder su historial).
- **Eliminar** definitivamente (ícono de basura). ⚠️ Esto SÍ borra en
  cascada el historial de pagos, servicios y entregas de materiales de
  ese estudiante (`on delete cascade` en `schema.sql`) — por eso pide
  confirmación explícita. Para la mayoría de los casos (estudiante que se
  retira, repite matrícula el otro año, etc.) es preferible usar
  Activar/Inactivar en vez de Eliminar.
- **Ver la foto** como avatar en la tabla y en la ficha completa.

## Foto del estudiante

Se sube al bucket de Storage `estudiantes-fotos` (público, ruta con el
UUID del estudiante — no listable ni adivinable, pero si alguien
consigue el link exacto puede verla sin iniciar sesión). Es el mismo
patrón usado en CASTFOLIO. Si más adelante se necesita una privacidad
más estricta (solo admin + el acudiente de ese estudiante), se puede
volver el bucket privado y generar URLs firmadas (`createSignedUrl`) en
vez de `getPublicUrl`.

## Ficha ampliada del estudiante

El formulario "Nuevo estudiante" ahora captura:

- **Datos personales:** nombres, apellidos (`nombre_completo` se calcula
  solo, como columna generada en PostgreSQL), fecha y lugar de nacimiento.
- **Salud:** EPS, tipo de sangre, alergias, diagnóstico, con quién convive.
- **Familia:** datos de contacto del padre y de la madre (sin cuenta de
  acceso propia — son solo información).
- **Acudiente:** selector "Padre / Madre / Otro". Si eliges Padre o Madre,
  reutiliza automáticamente esos datos (no se repiten). Si eliges "Otro",
  pide nombre, relación con el estudiante, teléfono, email y dirección
  aparte. El email del acudiente es el que se usa para el login.

Para consultar toda esta información después de creada (no cabe en la
tabla), cada fila en **Estudiantes** tiene un botón **"Ver ficha"** que
abre un detalle de solo lectura (`FichaEstudianteModal.tsx`).

## Estado actual de la conexión a Supabase

- **Login real implementado.** `AuthContext` (`src/contexts/AuthContext.tsx`)
  mantiene la sesión de Supabase Auth y el `profile` asociado, reactivo a
  login/logout. `LoginPage.tsx` es el formulario (reutilizado para admin y
  padres). Una vez hay sesión, `App.tsx` enruta **según el rol real** en
  `profiles.role` — no según qué botón usó la persona para llegar al login.
- **`AdminDashboard`** está 100% conectado: `ResumenSection`,
  `EstudiantesSection`, `CarteraSection` y `MaterialesSection` leen y
  escriben directamente en Supabase.
- **`ParentPortal`** todavía usa datos `_MOCK` para la info de hijos/pagos
  (el login y el logout ya son reales) — es el siguiente paso natural.

## Pendientes para producción

- Conectar los datos de `ParentPortal.tsx` a Supabase (mismo patrón que
  las secciones del admin), ahora que ya existe sesión real del acudiente.
- Generación automática de "Nuevo cargo" (Pensión, y Restaurante si
  aplica) al iniciar cada mes para todos los estudiantes activos, en vez
  de crearlos uno por uno manualmente. (Ya no hace falta un cron para
  "vencido" — eso se calcula solo — pero sí para automatizar la creación
  mensual de cargos).
- Flujo de "olvidé mi contraseña" (`supabase.auth.resetPasswordForEmail`).
- Historial de pagos del padre en `ParentPortal` está listo para mostrar
  varios abonos por cargo (pagos parciales); falta conectarlo a datos reales.
