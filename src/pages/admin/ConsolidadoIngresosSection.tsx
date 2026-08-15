import { useCallback, useEffect, useMemo, useState } from 'react';
import { TrendingUp, DollarSign, Hash } from 'lucide-react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from 'recharts';
import { supabase } from '../../lib/supabaseClient';
import MetricCard from '../../components/admin/MetricCard';
import { formatCOP } from '../../lib/format';

interface AbonoConCargo {
  id: string;
  monto: number;
  fecha_abono: string;
  cargo: {
    concepto: {
      id: string;
      nombre: string;
    };
  };
}

interface DatosMensuales {
  mes: string;
  [concepto: string]: string | number;
}

interface DatosConcepto {
  concepto: string;
  total: number;
}

type VistaGrafico = 'mensual' | 'concepto';

export default function ConsolidadoIngresosSection() {
  const hoy = new Date();
  const inicioAnio = `${hoy.getFullYear()}-01`;
  const mesActual = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}`;

  const [desde, setDesde] = useState(inicioAnio);
  const [hasta, setHasta] = useState(mesActual);
  const [abonos, setAbonos] = useState<AbonoConCargo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [vista, setVista] = useState<VistaGrafico>('mensual');
  const [error, setError] = useState<string | null>(null);

  const cargarAbonos = useCallback(async () => {
    setCargando(true);
    const fechaDesde = `${desde}-01`;
    // Ultimo dia del mes "hasta"
    const [anioH, mesH] = hasta.split('-').map(Number);
    const ultimoDia = new Date(anioH, mesH, 0).getDate();
    const fechaHasta = `${hasta}-${String(ultimoDia).padStart(2, '0')}`;

    const { data, error: err } = await supabase
      .from('abonos')
      .select('id, monto, fecha_abono, cargo:cargos(concepto:conceptos_cobro(id, nombre))')
      .gte('fecha_abono', fechaDesde)
      .lte('fecha_abono', fechaHasta)
      .order('fecha_abono', { ascending: true });

    if (err) { setError(err.message); setCargando(false); return; }
    if (data) setAbonos(data as unknown as AbonoConCargo[]);
    setCargando(false);
  }, [desde, hasta]);

  useEffect(() => {
    cargarAbonos();
  }, [cargarAbonos]);

  // Metricas
  const totalIngreso = abonos.reduce((acc, a) => acc + Number(a.monto), 0);
  const totalAbonos = abonos.length;
  const promedioAbono = totalAbonos > 0 ? totalIngreso / totalAbonos : 0;

  // Obtener lista unica de conceptos
  const conceptosUnicos = useMemo(() => {
    const set = new Set<string>();
    for (const a of abonos) {
      const nombre = a.cargo?.concepto?.nombre;
      if (nombre) set.add(nombre);
    }
    return Array.from(set).sort();
  }, [abonos]);

  // Detect items falling into "Otro" bucket (indicates missing nested data)
  const tieneOtro = useMemo(() => {
    const count = abonos.filter((a) => !a.cargo?.concepto?.nombre).length;
    if (count > 0) {
      console.warn(
        `[ConsolidadoIngresos] ${count} abono(s) sin concepto asociado (agrupados como "Otro"). Verifique que las relaciones cargo->concepto esten correctas.`
      );
    }
    return count;
  }, [abonos]);

  // Datos para grafico mensual (barras agrupadas por concepto)
  const datosMensuales: DatosMensuales[] = useMemo(() => {
    const mapa = new Map<string, Record<string, number>>();

    for (const a of abonos) {
      const mes = a.fecha_abono.slice(0, 7);
      const concepto = a.cargo?.concepto?.nombre ?? 'Otro';
      const registro = mapa.get(mes) ?? {};
      registro[concepto] = (registro[concepto] ?? 0) + Number(a.monto);
      mapa.set(mes, registro);
    }

    const meses = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun',
      'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];

    return Array.from(mapa.entries())
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([mes, valores]) => {
        const [, m] = mes.split('-');
        const idx = Number(m) - 1;
        const label = meses[idx] ?? mes;
        return { mes: label, ...valores };
      });
  }, [abonos]);

  // Datos para grafico por concepto (totales)
  const datosConcepto: DatosConcepto[] = useMemo(() => {
    const mapa = new Map<string, number>();
    for (const a of abonos) {
      const concepto = a.cargo?.concepto?.nombre ?? 'Otro';
      mapa.set(concepto, (mapa.get(concepto) ?? 0) + Number(a.monto));
    }
    return Array.from(mapa.entries())
      .map(([concepto, total]) => ({ concepto, total }))
      .sort((a, b) => b.total - a.total);
  }, [abonos]);

  // Colores para las barras
  const COLORES = ['#1e3a5f', '#eab308', '#10b981', '#6366f1', '#f97316', '#ec4899'];

  return (
    <div>
      {/* Encabezado */}
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-blue-900">Consolidado de Ingresos</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Reporte grafico de ingresos por concepto y por mes
        </p>
      </div>

      {/* Filtro de rango de fechas */}
      <div className="flex flex-wrap items-end gap-4 mb-6">
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Desde</label>
          <input
            type="month"
            value={desde}
            onChange={(e) => setDesde(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-600 mb-1">Hasta</label>
          <input
            type="month"
            value={hasta}
            onChange={(e) => setHasta(e.target.value)}
            className="rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
          />
        </div>
      </div>

      {/* Metricas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <MetricCard label="Total ingresos" value={formatCOP(totalIngreso)} icon={TrendingUp} tone="blue" />
        <MetricCard label="Cantidad de abonos" value={String(totalAbonos)} icon={Hash} tone="yellow" />
        <MetricCard label="Promedio por abono" value={formatCOP(promedioAbono)} icon={DollarSign} tone="emerald" />
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm mb-4">{error}</div>
      )}

      {/* Selector de vista */}
      <div className="flex items-center gap-2 mb-5">
        <button
          onClick={() => setVista('mensual')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            vista === 'mensual'
              ? 'bg-blue-900 text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-900/40'
          }`}
        >
          Por mes
        </button>
        <button
          onClick={() => setVista('concepto')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            vista === 'concepto'
              ? 'bg-blue-900 text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-900/40'
          }`}
        >
          Por concepto
        </button>
      </div>

      {/* Graficos */}
      {cargando ? (
        <p className="text-sm text-slate-400">Cargando datos...</p>
      ) : abonos.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center">
          <p className="text-sm text-slate-400">No hay ingresos registrados en este periodo.</p>
        </div>
      ) : (
        <>
          {tieneOtro > 0 && (
            <div className="rounded-xl bg-amber-50 border border-amber-200 text-amber-700 px-4 py-3 text-sm mb-4">
              <strong>Nota:</strong> {tieneOtro} abono{tieneOtro > 1 ? 's' : ''} no tiene{tieneOtro === 1 ? '' : 'n'} concepto asociado y se agrupan como &quot;Otro&quot;.
              Esto puede indicar un problema con las relaciones de datos.
            </div>
          )}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          {vista === 'mensual' ? (
            <div>
              <h3 className="text-sm font-semibold text-blue-900 mb-4">Ingresos por mes y concepto</h3>
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={datosMensuales} margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="mes" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip
                    formatter={(value: number) => formatCOP(value)}
                    labelStyle={{ fontWeight: 600 }}
                  />
                  <Legend wrapperStyle={{ fontSize: 12 }} />
                  {conceptosUnicos.map((concepto, i) => (
                    <Bar
                      key={concepto}
                      dataKey={concepto}
                      fill={COLORES[i % COLORES.length]}
                      radius={[4, 4, 0, 0]}
                    />
                  ))}
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div>
              <h3 className="text-sm font-semibold text-blue-900 mb-4">Total de ingresos por concepto</h3>
              <ResponsiveContainer width="100%" height={360}>
                <BarChart data={datosConcepto} margin={{ top: 10, right: 30, left: 20, bottom: 5 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                  <XAxis dataKey="concepto" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} tickFormatter={(v: number) => `$${(v / 1000).toFixed(0)}k`} />
                  <Tooltip formatter={(value: number) => formatCOP(value)} />
                  <Bar dataKey="total" fill="#1e3a5f" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
        </>
      )}

      {/* Tabla resumen por concepto */}
      {!cargando && datosConcepto.length > 0 && (
        <div className="mt-6 rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3 font-medium">Concepto</th>
                <th className="px-5 py-3 font-medium text-right">Total recaudado</th>
                <th className="px-5 py-3 font-medium text-right">% del total</th>
              </tr>
            </thead>
            <tbody>
              {datosConcepto.map((d) => (
                <tr key={d.concepto} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3.5 font-medium text-blue-900">{d.concepto}</td>
                  <td className="px-5 py-3.5 text-right text-slate-700">{formatCOP(d.total)}</td>
                  <td className="px-5 py-3.5 text-right text-slate-500">
                    {totalIngreso > 0 ? `${((d.total / totalIngreso) * 100).toFixed(1)}%` : '0%'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
