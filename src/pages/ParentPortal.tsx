import { useMemo, useState } from 'react';
import { Sprout, LogOut, Wallet, Receipt, ChevronDown } from 'lucide-react';
import { EstadoBadge } from '../components/EstadoBadge';
import MaterialesChecklist from '../components/padre/MaterialesChecklist';
import { formatCOP, formatFecha, periodoLegible } from '../lib/format';
import { useAuth } from '../contexts/AuthContext';
import { estadoVisual, saldoDe } from '../lib/cargos';
import type { Cargo, Estudiante, EstadoVisual, Material } from '../types';

// =====================================================================
// Datos de ejemplo — reemplazar por consultas reales, filtradas siempre
// por el acudiente autenticado (RLS ya restringe esto en el backend):
//
// const { data: hijos } = await supabase
//   .from('estudiantes')
//   .select('*, grado:grados(*)')
//   .eq('acudiente_id', user.id);
//
// const { data: cargos } = await supabase
//   .from('vw_cargos_saldo')
//   .select('*, concepto:conceptos_cobro(*), abonos(*)')
//   .eq('estudiante_id', hijoSeleccionado.id)
//   .order('fecha_vencimiento', { ascending: false });
// =====================================================================

const HIJOS_MOCK: Estudiante[] = [
  {
    id: 'e2', nombres: 'Samuel', apellidos: 'Gómez Peña', nombre_completo: 'Samuel Gómez Peña',
    fecha_nacimiento: '2021-08-02', lugar_nacimiento: 'Duitama, Boyacá',
    grado_id: 'g1', jornada: 'Completa', acudiente_id: 'p2', activo: true, created_at: '',
    eps: null, tipo_sangre: null, alergias: null, diagnostico: null, con_quien_convive: null,
    padre_nombre: null, padre_telefono: null, padre_email: null, padre_direccion: null,
    madre_nombre: null, madre_telefono: null, madre_email: null, madre_direccion: null,
    relacion_acudiente: null,
    foto_url: null,
  },
];

const CARGOS_MOCK: Cargo[] = [
  {
    id: 'cg1', estudiante_id: 'e2', concepto_id: 'c2', periodo: '2026-08', monto: 380000,
    fecha_vencimiento: '2026-08-05', estado: 'pendiente', notas: null, created_at: '',
    monto_abonado: 0, saldo: 380000,
    concepto: { id: 'c2', nombre: 'Pensión', tipo: 'mensual', monto: 380000, activo: true },
  },
  {
    id: 'cg2', estudiante_id: 'e2', concepto_id: 'c3', periodo: '2026-08', monto: 180000,
    fecha_vencimiento: '2026-08-05', estado: 'parcial', notas: null, created_at: '',
    monto_abonado: 80000, saldo: 100000,
    concepto: { id: 'c3', nombre: 'Restaurante Escolar', tipo: 'opcional', monto: 180000, activo: true },
  },
  {
    id: 'cg3', estudiante_id: 'e2', concepto_id: 'c2', periodo: '2026-07', monto: 380000,
    fecha_vencimiento: '2026-07-05', estado: 'pagado', notas: null, created_at: '',
    monto_abonado: 380000, saldo: 0,
    concepto: { id: 'c2', nombre: 'Pensión', tipo: 'mensual', monto: 380000, activo: true },
    abonos: [{ id: 'ab1', cargo_id: 'cg3', monto: 380000, fecha_abono: '2026-07-03', metodo_pago: 'transferencia', registrado_por: null, notas: null, created_at: '' }],
  },
  {
    id: 'cg4', estudiante_id: 'e2', concepto_id: 'c1', periodo: 'anual', monto: 650000,
    fecha_vencimiento: '2026-01-15', estado: 'pagado', notas: null, created_at: '',
    monto_abonado: 650000, saldo: 0,
    concepto: { id: 'c1', nombre: 'Matrícula', tipo: 'unico', monto: 650000, activo: true },
    abonos: [{ id: 'ab2', cargo_id: 'cg4', monto: 650000, fecha_abono: '2026-01-10', metodo_pago: 'pse', registrado_por: null, notas: null, created_at: '' }],
  },
];

const MATERIALES_MOCK: Material[] = [
  { id: 'm1', grado_id: 'g1', nombre_item: 'Caja de colores x12', cantidad: 1, obligatorio: true },
  { id: 'm2', grado_id: 'g1', nombre_item: 'Cuaderno cuadriculado', cantidad: 2, obligatorio: true },
  { id: 'm3', grado_id: 'g1', nombre_item: 'Plastilina', cantidad: 1, obligatorio: true },
  { id: 'm4', grado_id: 'g1', nombre_item: 'Lonchera térmica', cantidad: 1, obligatorio: false },
];

const ENTREGADOS_OFICIAL_MOCK = new Set(['m1']);

const PESO_ESTADO: Record<EstadoVisual, number> = { al_dia: 0, pendiente: 1, parcial: 2, en_mora: 3 };

export default function ParentPortal() {
  const { profile, signOut } = useAuth();
  const [hijoSeleccionadoId, setHijoSeleccionadoId] = useState(HIJOS_MOCK[0]?.id);
  const hijoSeleccionado = HIJOS_MOCK.find((h) => h.id === hijoSeleccionadoId) ?? HIJOS_MOCK[0];

  const cargosDelHijo = useMemo(
    () => CARGOS_MOCK.filter((c) => c.estudiante_id === hijoSeleccionado.id),
    [hijoSeleccionado]
  );

  const pendientes = cargosDelHijo.filter((c) => c.estado !== 'pagado');
  const historial = cargosDelHijo.filter((c) => c.estado === 'pagado');
  const saldoPendiente = pendientes.reduce((acc, c) => acc + saldoDe(c), 0);

  const peorEstado: EstadoVisual = pendientes.reduce<EstadoVisual>((peor, c) => {
    const actual = estadoVisual(c);
    return PESO_ESTADO[actual] > PESO_ESTADO[peor] ? actual : peor;
  }, 'al_dia');

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Encabezado */}
      <header className="bg-blue-900 text-white">
        <div className="mx-auto max-w-4xl px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="h-9 w-9 rounded-lg bg-yellow-500 flex items-center justify-center">
              <Sprout size={18} className="text-blue-900" strokeWidth={2.4} />
            </div>
            <div>
              <p className="text-sm font-semibold leading-none">Semillas del Saber</p>
              <p className="text-[11px] text-blue-200 leading-none mt-1">
                {profile?.nombre_completo ?? 'Portal de Padres'}
              </p>
            </div>
          </div>
          <button
            onClick={signOut}
            className="flex items-center gap-1.5 text-sm text-blue-100 hover:text-white"
          >
            <LogOut size={15} />
            Salir
          </button>
        </div>
      </header>

      <main className="mx-auto max-w-4xl px-6 py-8">
        {/* Selector de hijo (si tiene más de uno) */}
        {HIJOS_MOCK.length > 1 && (
          <div className="relative mb-6 w-full sm:w-72">
            <select
              value={hijoSeleccionadoId}
              onChange={(e) => setHijoSeleccionadoId(e.target.value)}
              className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-blue-900 pr-9"
            >
              {HIJOS_MOCK.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.nombre_completo}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="absolute right-3 top-3.5 text-slate-400 pointer-events-none" />
          </div>
        )}

        <h1 className="text-xl font-bold text-blue-900 mb-1">{hijoSeleccionado.nombre_completo}</h1>
        <p className="text-sm text-slate-500 mb-6">Estado de cuenta y actividad escolar</p>

        {/* Resumen de saldo */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-2.5">
              <Wallet size={18} className="text-blue-900" />
              <h2 className="font-semibold text-blue-900">Estado de cuenta — este mes</h2>
            </div>
            <EstadoBadge estado={peorEstado} />
          </div>

          <div className="space-y-2.5">
            {pendientes.map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-blue-900">{c.concepto?.nombre}</p>
                  <p className="text-xs text-slate-500">
                    {periodoLegible(c.periodo)} · vence {formatFecha(c.fecha_vencimiento)}
                    {c.estado === 'parcial' && ` · abonado ${formatCOP(c.monto_abonado ?? 0)}`}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-sm font-semibold text-slate-700">{formatCOP(saldoDe(c))}</p>
                  <EstadoBadge estado={estadoVisual(c)} />
                </div>
              </div>
            ))}
            {pendientes.length === 0 && (
              <p className="text-sm text-emerald-700 bg-emerald-50 rounded-lg px-4 py-3">
                No tienes pagos pendientes. ¡Todo al día! 🌱
              </p>
            )}
          </div>

          {saldoPendiente > 0 && (
            <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
              <span className="text-sm text-slate-500">Total pendiente</span>
              <span className="text-lg font-bold text-blue-900">{formatCOP(saldoPendiente)}</span>
            </div>
          )}
        </div>

        {/* Historial de pagos */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
          <div className="flex items-center gap-2.5 mb-4">
            <Receipt size={18} className="text-blue-900" />
            <h2 className="font-semibold text-blue-900">Historial de pagos</h2>
          </div>
          <div className="divide-y divide-slate-50">
            {historial.map((c) => {
              const ultimoAbono = c.abonos?.[c.abonos.length - 1];
              return (
                <div key={c.id} className="flex items-center justify-between py-3">
                  <div>
                    <p className="text-sm font-medium text-slate-700">{c.concepto?.nombre}</p>
                    <p className="text-xs text-slate-400">
                      {periodoLegible(c.periodo)}
                      {ultimoAbono && ` · pagado el ${formatFecha(ultimoAbono.fecha_abono)} · ${ultimoAbono.metodo_pago}`}
                    </p>
                  </div>
                  <p className="text-sm font-semibold text-emerald-700">{formatCOP(c.monto)}</p>
                </div>
              );
            })}
            {historial.length === 0 && (
              <p className="text-sm text-slate-400 py-6 text-center">Aún no hay pagos registrados.</p>
            )}
          </div>
        </div>

        {/* Materiales */}
        <MaterialesChecklist materiales={MATERIALES_MOCK} entregadosOficial={ENTREGADOS_OFICIAL_MOCK} />
      </main>
    </div>
  );
}
