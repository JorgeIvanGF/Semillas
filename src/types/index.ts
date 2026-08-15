// =====================================================================
// SEMILLAS DEL SABER — Tipos TypeScript (espejo del esquema Supabase)
// =====================================================================

export type Rol = 'admin' | 'padre';

export interface Perfil {
  id: string;
  role: Rol;
  nombre_completo: string;
  telefono: string | null;
  direccion: string | null;
  email: string | null;
  created_at: string;
}

export interface Grado {
  id: string;
  nombre: 'Párvulos' | 'Pre-Jardín' | 'Jardín' | 'Transición' | string;
  orden: 1 | 2 | 3 | 4;
}

export type TipoSangre = 'O+' | 'O-' | 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-';
export type Jornada = 'Mañana' | 'Tarde' | 'Completa';

export interface Estudiante {
  id: string;
  nombres: string;
  apellidos: string;
  /** Calculado automáticamente en la base de datos (nombres + apellidos). */
  nombre_completo: string;
  fecha_nacimiento: string | null;
  lugar_nacimiento: string | null;
  grado_id: string;
  jornada: Jornada | null;
  acudiente_id: string;
  activo: boolean;
  foto_url: string | null;
  created_at: string;

  // Salud
  eps: string | null;
  tipo_sangre: TipoSangre | null;
  alergias: string | null;
  diagnostico: string | null;
  con_quien_convive: string | null;

  // Familia (contacto, sin login propio)
  padre_nombre: string | null;
  padre_telefono: string | null;
  padre_email: string | null;
  padre_direccion: string | null;
  madre_nombre: string | null;
  madre_telefono: string | null;
  madre_email: string | null;
  madre_direccion: string | null;
  relacion_acudiente: string | null;

  // Campos "join" opcionales, útiles para vistas ya resueltas desde Supabase
  grado?: Grado;
  acudiente?: Perfil;
}

export type TipoConcepto = 'unico' | 'mensual' | 'opcional' | 'extracurricular';

export interface ConceptoCobro {
  id: string;
  nombre: 'Matrícula' | 'Pensión' | 'Restaurante Escolar' | 'Materiales / Útiles' | string;
  tipo: TipoConcepto;
  monto: number;
  activo: boolean;
}

export interface ServicioEstudiante {
  id: string;
  estudiante_id: string;
  concepto_id: string;
  activo: boolean;
  fecha_inicio: string;
  concepto?: ConceptoCobro;
}

// El estado guardado solo refleja eventos reales (abonos). "Vencido" NO
// se guarda -- se calcula en el cliente comparando fecha_vencimiento
// con hoy, para no depender de ningún proceso programado.
export type EstadoCargo = 'pendiente' | 'parcial' | 'pagado';
export type EstadoVisual = 'al_dia' | 'parcial' | 'en_mora' | 'pendiente';
export type MetodoPago = 'efectivo' | 'transferencia' | 'tarjeta' | 'pse';

/** Lo que se le debe cobrar a un estudiante (antes de pagarse). */
export interface Cargo {
  id: string;
  estudiante_id: string;
  concepto_id: string;
  periodo: string; // '2026-01' para mensualidades, 'anual' para pagos únicos
  monto: number;
  fecha_vencimiento: string;
  estado: EstadoCargo;
  notas: string | null;
  created_at: string;
  // Presentes cuando se consulta vw_cargos_saldo
  monto_abonado?: number;
  saldo?: number;
  // Joins opcionales
  concepto?: ConceptoCobro;
  estudiante?: Estudiante;
  abonos?: Abono[];
}

/** Un pago (completo o parcial) aplicado a un cargo. */
export interface Abono {
  id: string;
  cargo_id: string;
  monto: number;
  fecha_abono: string;
  metodo_pago: MetodoPago | null;
  registrado_por: string | null;
  notas: string | null;
  created_at: string;
}

export interface Material {
  id: string;
  grado_id: string;
  nombre_item: string;
  cantidad: number;
  obligatorio: boolean;
}

export interface MaterialEntrega {
  id: string;
  estudiante_id: string;
  material_id: string;
  entregado: boolean;
  fecha_entrega: string | null;
  material?: Material;
}

export interface PrecioHistorial {
  id: string;
  concepto_id: string;
  monto: number;
  vigente_desde: string;
  created_at: string;
}

// =====================================================================
// Tipos derivados / de UI (no existen como tabla, se calculan en cliente)
// =====================================================================

/** Métricas globales del dashboard administrativo. */
export interface MetricasDashboard {
  totalRecaudadoMes: number;
  totalCarteraVencida: number;
  totalEstudiantesActivos: number;
  porcentajeAlDia: number;
}

// Roles de navegación, usados para proteger rutas en el router
export type VistaActiva = 'landing' | 'login_admin' | 'login_padre' | 'admin' | 'padre';
