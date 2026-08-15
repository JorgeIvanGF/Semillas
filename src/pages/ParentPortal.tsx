import { useCallback, useEffect, useMemo, useState } from 'react';
import { Sprout, LogOut, Wallet, Receipt, ChevronDown, CalendarDays } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';
import { EstadoBadge } from '../components/EstadoBadge';
import MaterialesChecklist from '../components/padre/MaterialesChecklist';
import { formatCOP, formatFecha, periodoLegible } from '../lib/format';
import { useAuth } from '../contexts/AuthContext';
import { estadoVisual, saldoDe } from '../lib/cargos';
import type { Cargo, Estudiante, EstadoVisual, Material, MaterialEntrega } from '../types';

const PESO_ESTADO: Record<EstadoVisual, number> = { al_dia: 0, pendiente: 1, parcial: 2, en_mora: 3 };

export default function ParentPortal() {
  const { session, profile, signOut } = useAuth();

  // ---- State ----
  const [hijos, setHijos] = useState<Estudiante[]>([]);
  const [hijoSeleccionadoId, setHijoSeleccionadoId] = useState<string | null>(null);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [materiales, setMateriales] = useState<Material[]>([]);
  const [entregas, setEntregas] = useState<MaterialEntrega[]>([]);
  const [cargandoHijos, setCargandoHijos] = useState(true);
  const [cargandoCargos, setCargandoCargos] = useState(false);
  const [cargandoMateriales, setCargandoMateriales] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // ---- Cargar hijos del acudiente (explicit acudiente_id filter + RLS) ----
  const cargarHijos = useCallback(async () => {
    const userId = session?.user?.id;
    if (!userId) return;

    setCargandoHijos(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('estudiantes')
      .select('*, grado:grados(*)')
      .eq('activo', true)
      .eq('acudiente_id', userId);

    if (err) {
      setError(err.message);
      setCargandoHijos(false);
      return;
    }
    const lista = (data as Estudiante[]) ?? [];
    setHijos(lista);
    if (lista.length > 0) {
      setHijoSeleccionadoId((prev) => prev ?? lista[0].id);
    }
    setCargandoHijos(false);
  }, [session?.user?.id]);

  useEffect(() => {
    cargarHijos();
  }, [cargarHijos]);

  // ---- Cargar cargos del hijo seleccionado ----
  const cargarCargos = useCallback(async (estudianteId: string) => {
    setCargandoCargos(true);
    setError(null);
    const { data, error: err } = await supabase
      .from('vw_cargos_saldo')
      .select('*, concepto:conceptos_cobro(*), abonos(*)')
      .eq('estudiante_id', estudianteId)
      .order('fecha_vencimiento', { ascending: false });

    if (err) {
      setError(err.message);
    } else {
      setCargos((data as Cargo[]) ?? []);
    }
    setCargandoCargos(false);
  }, []);

  // ---- Cargar materiales y entregas del hijo seleccionado ----
  const cargarMateriales = useCallback(async (estudianteId: string, gradoId: string) => {
    setCargandoMateriales(true);
    const [matRes, entRes] = await Promise.all([
      supabase.from('materiales').select('*').eq('grado_id', gradoId),
      supabase.from('materiales_entregas').select('*').eq('estudiante_id', estudianteId).eq('entregado', true),
    ]);

    if (matRes.error) setError(matRes.error.message);
    else setMateriales((matRes.data as Material[]) ?? []);

    if (entRes.error) setError(entRes.error.message);
    else setEntregas((entRes.data as MaterialEntrega[]) ?? []);

    setCargandoMateriales(false);
  }, []);

  // ---- Efecto: cuando cambia hijo seleccionado, recargar cargos y materiales ----
  useEffect(() => {
    if (!hijoSeleccionadoId) return;
    const hijo = hijos.find((h) => h.id === hijoSeleccionadoId);
    if (!hijo) return;

    cargarCargos(hijoSeleccionadoId);
    cargarMateriales(hijoSeleccionadoId, hijo.grado_id);
  }, [hijoSeleccionadoId, hijos, cargarCargos, cargarMateriales]);

  // ---- Datos derivados ----
  const hijoSeleccionado = hijos.find((h) => h.id === hijoSeleccionadoId) ?? null;

  const pendientes = useMemo(() => cargos.filter((c) => c.estado !== 'pagado'), [cargos]);
  const historial = useMemo(() => cargos.filter((c) => c.estado === 'pagado'), [cargos]);

  const saldoPendiente = useMemo(
    () => pendientes.reduce((acc, c) => acc + saldoDe(c), 0),
    [pendientes]
  );
  const totalCobrado = useMemo(() => cargos.reduce((acc, c) => acc + c.monto, 0), [cargos]);
  const totalAbonado = useMemo(
    () => cargos.reduce((acc, c) => acc + (c.monto_abonado ?? 0), 0),
    [cargos]
  );

  const peorEstado: EstadoVisual = useMemo(
    () =>
      pendientes.reduce<EstadoVisual>((peor, c) => {
        const actual = estadoVisual(c);
        return PESO_ESTADO[actual] > PESO_ESTADO[peor] ? actual : peor;
      }, 'al_dia'),
    [pendientes]
  );

  const entregadosOficial = useMemo(
    () => new Set(entregas.map((e) => e.material_id)),
    [entregas]
  );

  // ---- Cargos agrupados por mes de fecha_vencimiento para la Ficha de Cartera ----
  const cargosAgrupados = useMemo(() => {
    const mapa = new Map<string, Cargo[]>();
    for (const c of cargos) {
      const mes = c.fecha_vencimiento.slice(0, 7); // yyyy-MM
      const arr = mapa.get(mes) ?? [];
      arr.push(c);
      mapa.set(mes, arr);
    }

    const meses = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
      'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];

    return Array.from(mapa.entries())
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([mes, cargosMes]) => {
        const [anio, m] = mes.split('-');
        const idx = Number(m) - 1;
        const mesLabel = meses[idx] ? `${meses[idx]} ${anio}` : mes;
        return { mes, mesLabel, cargos: cargosMes };
      });
  }, [cargos]);

  // ---- Render ----
  if (cargandoHijos) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <p className="text-sm text-slate-400">Cargando...</p>
      </div>
    );
  }

  if (error && hijos.length === 0) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-6">
        <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm">{error}</div>
      </div>
    );
  }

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
        {/* Selector de hijo (si tiene mas de uno) */}
        {hijos.length > 1 && (
          <div className="relative mb-6 w-full sm:w-72">
            <select
              value={hijoSeleccionadoId ?? ''}
              onChange={(e) => setHijoSeleccionadoId(e.target.value)}
              className="w-full appearance-none rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm font-medium text-blue-900 pr-9"
            >
              {hijos.map((h) => (
                <option key={h.id} value={h.id}>
                  {h.nombre_completo}
                </option>
              ))}
            </select>
            <ChevronDown size={16} className="absolute right-3 top-3.5 text-slate-400 pointer-events-none" />
          </div>
        )}

        {hijoSeleccionado && (
          <>
            <h1 className="text-xl font-bold text-blue-900 mb-1">{hijoSeleccionado.nombre_completo}</h1>
            <p className="text-sm text-slate-500 mb-6">
              {hijoSeleccionado.grado?.nombre ?? 'Grado sin asignar'} &middot; Estado de cuenta y actividad escolar
            </p>
          </>
        )}

        {error && (
          <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm mb-4">{error}</div>
        )}

        {hijos.length === 0 && !cargandoHijos && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 text-center">
            <p className="text-sm text-slate-500">No se encontraron estudiantes vinculados a tu cuenta.</p>
          </div>
        )}

        {hijoSeleccionado && (
          <>
            {/* Resumen de saldo */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
              <div className="flex items-center justify-between mb-5">
                <div className="flex items-center gap-2.5">
                  <Wallet size={18} className="text-blue-900" />
                  <h2 className="font-semibold text-blue-900">Cobros pendientes</h2>
                </div>
                <EstadoBadge estado={peorEstado} />
              </div>

              {cargandoCargos ? (
                <p className="text-sm text-slate-400">Cargando...</p>
              ) : (
                <>
                  <div className="space-y-2.5">
                    {pendientes.map((c) => (
                      <div
                        key={c.id}
                        className="flex items-center justify-between rounded-lg bg-slate-50 px-4 py-3"
                      >
                        <div>
                          <p className="text-sm font-medium text-blue-900">{c.concepto?.nombre}</p>
                          <p className="text-xs text-slate-500">
                            {periodoLegible(c.periodo)} &middot; vence {formatFecha(c.fecha_vencimiento)}
                            {c.estado === 'parcial' && ` \u00B7 abonado ${formatCOP(c.monto_abonado ?? 0)}`}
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
                        No tienes pagos pendientes. &iexcl;Todo al d&iacute;a! &#127793;
                      </p>
                    )}
                  </div>

                  {saldoPendiente > 0 && (
                    <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                      <span className="text-sm text-slate-500">Total pendiente</span>
                      <span className="text-lg font-bold text-blue-900">{formatCOP(saldoPendiente)}</span>
                    </div>
                  )}
                </>
              )}
            </div>

            {/* Ficha de Cartera - Todos los cobros por periodo */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
              <div className="flex items-center gap-2.5 mb-2">
                <CalendarDays size={18} className="text-blue-900" />
                <h2 className="font-semibold text-blue-900">Ficha de Cartera</h2>
              </div>
              <p className="text-xs text-slate-500 mb-4">
                Historial completo de cobros organizado por mes
              </p>

              {cargandoCargos ? (
                <p className="text-sm text-slate-400">Cargando...</p>
              ) : cargos.length === 0 ? (
                <p className="text-sm text-slate-400 py-4 text-center">No hay cobros registrados.</p>
              ) : (
                <>
                  {/* Totales resumen */}
                  <div className="grid grid-cols-3 gap-3 mb-5">
                    <div className="rounded-xl bg-blue-50 px-4 py-3 text-center">
                      <p className="text-[11px] font-medium text-blue-600 uppercase tracking-wide">Total cobrado</p>
                      <p className="text-base font-bold text-blue-900 mt-0.5">{formatCOP(totalCobrado)}</p>
                    </div>
                    <div className="rounded-xl bg-emerald-50 px-4 py-3 text-center">
                      <p className="text-[11px] font-medium text-emerald-600 uppercase tracking-wide">Total abonado</p>
                      <p className="text-base font-bold text-emerald-700 mt-0.5">{formatCOP(totalAbonado)}</p>
                    </div>
                    <div className="rounded-xl bg-amber-50 px-4 py-3 text-center">
                      <p className="text-[11px] font-medium text-amber-600 uppercase tracking-wide">Saldo pendiente</p>
                      <p className="text-base font-bold text-amber-700 mt-0.5">{formatCOP(saldoPendiente)}</p>
                    </div>
                  </div>

                  {/* Cargos agrupados por mes de fecha_vencimiento */}
                  <div className="space-y-4">
                    {cargosAgrupados.map(({ mes, mesLabel, cargos: cargosMes }) => (
                      <div key={mes}>
                        <p className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                          {mesLabel}
                        </p>
                        <div className="divide-y divide-slate-50 rounded-lg border border-slate-100 overflow-hidden">
                          {cargosMes.map((c) => {
                            const saldo = saldoDe(c);
                            return (
                              <div key={c.id} className="flex items-center justify-between px-4 py-3 bg-white">
                                <div>
                                  <p className="text-sm font-medium text-slate-700">{c.concepto?.nombre}</p>
                                  <p className="text-xs text-slate-400">
                                    Vence: {formatFecha(c.fecha_vencimiento)}
                                    {c.abonos && c.abonos.length > 0 && (
                                      <span>
                                        {' '}&middot; {c.abonos.length} abono{c.abonos.length > 1 ? 's' : ''}
                                      </span>
                                    )}
                                  </p>
                                </div>
                                <div className="text-right flex items-center gap-3">
                                  <div>
                                    <p className="text-sm font-semibold text-slate-700">{formatCOP(c.monto)}</p>
                                    {saldo > 0 && saldo !== c.monto && (
                                      <p className="text-[11px] text-amber-600">Saldo: {formatCOP(saldo)}</p>
                                    )}
                                  </div>
                                  <EstadoBadge estado={estadoVisual(c)} />
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Historial de pagos */}
            <div className="rounded-2xl border border-slate-200 bg-white p-6 mb-6">
              <div className="flex items-center gap-2.5 mb-4">
                <Receipt size={18} className="text-blue-900" />
                <h2 className="font-semibold text-blue-900">Historial de pagos</h2>
              </div>

              {cargandoCargos ? (
                <p className="text-sm text-slate-400">Cargando...</p>
              ) : (
                <div className="divide-y divide-slate-50">
                  {historial.map((c) => {
                    const ultimoAbono = c.abonos?.[c.abonos.length - 1];
                    return (
                      <div key={c.id} className="flex items-center justify-between py-3">
                        <div>
                          <p className="text-sm font-medium text-slate-700">{c.concepto?.nombre}</p>
                          <p className="text-xs text-slate-400">
                            {periodoLegible(c.periodo)}
                            {ultimoAbono && ` \u00B7 pagado el ${formatFecha(ultimoAbono.fecha_abono)} \u00B7 ${ultimoAbono.metodo_pago}`}
                          </p>
                        </div>
                        <p className="text-sm font-semibold text-emerald-700">{formatCOP(c.monto)}</p>
                      </div>
                    );
                  })}
                  {historial.length === 0 && (
                    <p className="text-sm text-slate-400 py-6 text-center">
                      No hay pagos completados registrados.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Materiales */}
            {cargandoMateriales ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-6">
                <p className="text-sm text-slate-400">Cargando materiales...</p>
              </div>
            ) : (
              <MaterialesChecklist materiales={materiales} entregadosOficial={entregadosOficial} />
            )}
          </>
        )}
      </main>
    </div>
  );
}
