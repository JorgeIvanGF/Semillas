import { useCallback, useEffect, useMemo, useState } from 'react';
import { Search, User, Wallet, TrendingUp, AlertTriangle } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { EstadoBadge } from '../../components/EstadoBadge';
import MetricCard from '../../components/admin/MetricCard';
import { formatCOP, formatFecha, periodoLegible } from '../../lib/format';
import { estadoVisual, saldoDe } from '../../lib/cargos';
import type { Cargo, Estudiante, Grado } from '../../types';

interface FichaCarteraSectionProps {
  grados: Grado[];
}

interface CargosAgrupados {
  mes: string;
  mesLabel: string;
  cargos: Cargo[];
}

export default function FichaCarteraSection({ grados }: FichaCarteraSectionProps) {
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [busqueda, setBusqueda] = useState('');
  const [gradoFiltro, setGradoFiltro] = useState('todos');
  const [seleccionado, setSeleccionado] = useState<Estudiante | null>(null);
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [cargandoCargos, setCargandoCargos] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Cargar estudiantes activos
  useEffect(() => {
    const cargar = async () => {
      const { data, error: err } = await supabase
        .from('estudiantes')
        .select('*, grado:grados(*)')
        .eq('activo', true)
        .order('nombre_completo');
      if (err) { setError(err.message); return; }
      if (data) setEstudiantes(data as Estudiante[]);
    };
    cargar();
  }, []);

  // Cargar cargos cuando se selecciona un estudiante
  const cargarFicha = useCallback(async (estudianteId: string) => {
    setCargandoCargos(true);
    const { data, error: err } = await supabase
      .from('vw_cargos_saldo')
      .select('*, concepto:conceptos_cobro(*), abonos(*)')
      .eq('estudiante_id', estudianteId)
      .order('fecha_vencimiento', { ascending: false });

    if (err) { setError(err.message); setCargandoCargos(false); return; }
    if (data) setCargos(data as Cargo[]);
    setCargandoCargos(false);
  }, []);

  const seleccionarEstudiante = (est: Estudiante) => {
    setSeleccionado(est);
    cargarFicha(est.id);
  };

  // Filtrar lista de estudiantes
  const estudiantesFiltrados = useMemo(() => {
    let lista = estudiantes;
    if (gradoFiltro !== 'todos') {
      lista = lista.filter((e) => e.grado_id === gradoFiltro);
    }
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase();
      lista = lista.filter((e) => e.nombre_completo.toLowerCase().includes(q));
    }
    return lista;
  }, [estudiantes, gradoFiltro, busqueda]);

  // Metricas resumen del estudiante seleccionado
  const totalCobrado = cargos.reduce((acc, c) => acc + c.monto, 0);
  const totalAbonado = cargos.reduce((acc, c) => acc + (c.monto_abonado ?? 0), 0);
  const totalPendiente = cargos.reduce((acc, c) => acc + saldoDe(c), 0);

  // Agrupar cargos por mes (yyyy-MM)
  const cargosAgrupados: CargosAgrupados[] = useMemo(() => {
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
      .map(([mes, cargosArr]) => {
        const [anio, m] = mes.split('-');
        const idx = Number(m) - 1;
        const mesLabel = meses[idx] ? `${meses[idx]} ${anio}` : mes;
        return { mes, mesLabel, cargos: cargosArr };
      });
  }, [cargos]);

  return (
    <div>
      {/* Encabezado */}
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-blue-900">Ficha de Cartera</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Historial completo de cobros, pagos y saldos por estudiante
        </p>
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm mb-4">{error}</div>
      )}

      {/* Selector de estudiante */}
      {!seleccionado ? (
        <div>
          <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-4">
            <div className="relative flex-1 max-w-xs">
              <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar estudiante..."
                className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
              />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                onClick={() => setGradoFiltro('todos')}
                className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                  gradoFiltro === 'todos'
                    ? 'bg-blue-900 text-white'
                    : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-900/40'
                }`}
              >
                Todos
              </button>
              {grados.map((g) => (
                <button
                  key={g.id}
                  onClick={() => setGradoFiltro(g.id)}
                  className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
                    gradoFiltro === g.id
                      ? 'bg-blue-900 text-white'
                      : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-900/40'
                  }`}
                >
                  {g.nombre}
                </button>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs uppercase tracking-wide text-slate-500">
                  <th className="px-5 py-3 font-medium">Estudiante</th>
                  <th className="px-5 py-3 font-medium">Grado</th>
                  <th className="px-5 py-3 font-medium text-right">Accion</th>
                </tr>
              </thead>
              <tbody>
                {estudiantesFiltrados.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-5 py-10 text-center text-slate-400">
                      No se encontraron estudiantes.
                    </td>
                  </tr>
                ) : (
                  estudiantesFiltrados.map((est) => (
                    <tr key={est.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                      <td className="px-5 py-3.5 font-medium text-blue-900">{est.nombre_completo}</td>
                      <td className="px-5 py-3.5 text-slate-600">{est.grado?.nombre ?? '-'}</td>
                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => seleccionarEstudiante(est)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-500 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-yellow-400 transition-colors"
                        >
                          <User size={13} />
                          Ver ficha
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div>
          {/* Boton volver */}
          <button
            onClick={() => { setSeleccionado(null); setCargos([]); }}
            className="mb-5 text-sm text-blue-900 hover:underline font-medium"
          >
            &larr; Volver a la lista
          </button>

          {/* Info estudiante */}
          <div className="flex items-center gap-3 mb-5">
            <div className="h-10 w-10 rounded-full bg-blue-900 flex items-center justify-center">
              <User size={18} className="text-white" />
            </div>
            <div>
              <p className="text-lg font-bold text-blue-900">{seleccionado.nombre_completo}</p>
              <p className="text-sm text-slate-500">{seleccionado.grado?.nombre}</p>
            </div>
          </div>

          {/* Metricas */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
            <MetricCard label="Total cobrado" value={formatCOP(totalCobrado)} icon={Wallet} tone="blue" />
            <MetricCard label="Total abonado" value={formatCOP(totalAbonado)} icon={TrendingUp} tone="emerald" />
            <MetricCard label="Saldo pendiente" value={formatCOP(totalPendiente)} icon={AlertTriangle} tone="red" />
          </div>

          {/* Cargos agrupados por mes */}
          {cargandoCargos ? (
            <p className="text-sm text-slate-400">Cargando historial...</p>
          ) : cargosAgrupados.length === 0 ? (
            <p className="text-sm text-slate-400">Este estudiante no tiene cargos registrados.</p>
          ) : (
            <div className="space-y-5">
              {cargosAgrupados.map(({ mes, mesLabel, cargos: cargosMes }) => (
                <div key={mes}>
                  <h3 className="text-sm font-semibold text-blue-900 mb-2">{mesLabel}</h3>
                  <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
                    <table className="w-full text-sm">
                      <thead>
                        <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs uppercase tracking-wide text-slate-500">
                          <th className="px-5 py-2.5 font-medium">Concepto</th>
                          <th className="px-5 py-2.5 font-medium">Periodo</th>
                          <th className="px-5 py-2.5 font-medium">Monto</th>
                          <th className="px-5 py-2.5 font-medium">Abonado</th>
                          <th className="px-5 py-2.5 font-medium">Saldo</th>
                          <th className="px-5 py-2.5 font-medium">Vence</th>
                          <th className="px-5 py-2.5 font-medium">Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {cargosMes.map((c) => (
                          <tr key={c.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                            <td className="px-5 py-3 text-slate-700">{c.concepto?.nombre ?? '-'}</td>
                            <td className="px-5 py-3 text-slate-600">{periodoLegible(c.periodo)}</td>
                            <td className="px-5 py-3 text-slate-700">{formatCOP(c.monto)}</td>
                            <td className="px-5 py-3 text-emerald-700">{formatCOP(c.monto_abonado ?? 0)}</td>
                            <td className="px-5 py-3 text-slate-700 font-medium">{formatCOP(saldoDe(c))}</td>
                            <td className="px-5 py-3 text-slate-500">{formatFecha(c.fecha_vencimiento)}</td>
                            <td className="px-5 py-3">
                              <EstadoBadge estado={estadoVisual(c)} />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
