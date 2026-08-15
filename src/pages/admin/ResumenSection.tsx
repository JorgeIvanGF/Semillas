import { useCallback, useEffect, useState } from 'react';
import { Wallet, AlertTriangle, Users2, TrendingUp, CreditCard } from 'lucide-react';
import MetricCard from '../../components/admin/MetricCard';
import { EstadoBadge } from '../../components/EstadoBadge';
import NuevoCargoModal from '../../components/admin/NuevoCargoModal';
import { supabase } from '../../lib/supabaseClient';
import { formatCOP } from '../../lib/format';
import { estadoVisual } from '../../lib/cargos';
import type { ConceptoCobro, Estudiante, Grado } from '../../types';

interface FilaAlumno {
  estudiante: Estudiante;
  saldoPendiente: number;
  peorEstado: 'al_dia' | 'parcial' | 'en_mora';
}

interface ResumenSectionProps {
  grados: Grado[];
  conceptos: ConceptoCobro[];
}

const PESO_ESTADO: Record<'al_dia' | 'parcial' | 'en_mora', number> = { al_dia: 0, parcial: 1, en_mora: 2 };

export default function ResumenSection({ grados, conceptos }: ResumenSectionProps) {
  const [gradoSeleccionado, setGradoSeleccionado] = useState<string>('todos');
  const [alumnos, setAlumnos] = useState<FilaAlumno[]>([]);
  const [totalRecaudadoMes, setTotalRecaudadoMes] = useState(0);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [alumnoParaCargo, setAlumnoParaCargo] = useState<Estudiante | null>(null);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    setError(null);

    const inicioMes = new Date(new Date().getFullYear(), new Date().getMonth(), 1).toISOString().slice(0, 10);

    const [estudiantesRes, cargosRes, abonosMesRes] = await Promise.all([
      supabase.from('estudiantes').select('*, grado:grados(*)').eq('activo', true),
      supabase.from('vw_cargos_saldo').select('*').gt('saldo', 0),
      supabase.from('abonos').select('monto').gte('fecha_abono', inicioMes),
    ]);

    if (estudiantesRes.error || cargosRes.error || abonosMesRes.error) {
      setError(estudiantesRes.error?.message ?? cargosRes.error?.message ?? abonosMesRes.error?.message ?? 'Error');
      setCargando(false);
      return;
    }

    const porEstudiante = new Map<string, { saldo: number; estado: 'al_dia' | 'parcial' | 'en_mora' }>();
    for (const c of cargosRes.data ?? []) {
      const visual = estadoVisual(c);
      const estadoNormalizado: 'al_dia' | 'parcial' | 'en_mora' = visual === 'en_mora' ? 'en_mora' : visual === 'parcial' ? 'parcial' : 'al_dia';

      const actual = porEstudiante.get(c.estudiante_id) ?? { saldo: 0, estado: 'al_dia' as const };
      porEstudiante.set(c.estudiante_id, {
        saldo: actual.saldo + Number(c.saldo),
        estado: PESO_ESTADO[estadoNormalizado] > PESO_ESTADO[actual.estado] ? estadoNormalizado : actual.estado,
      });
    }

    const filas: FilaAlumno[] = (estudiantesRes.data ?? []).map((e) => {
      const info = porEstudiante.get(e.id);
      return {
        estudiante: e,
        saldoPendiente: info?.saldo ?? 0,
        peorEstado: info?.estado ?? 'al_dia',
      };
    });

    setAlumnos(filas);
    setTotalRecaudadoMes((abonosMesRes.data ?? []).reduce((acc, a) => acc + Number(a.monto), 0));
    setCargando(false);
  }, []);

  useEffect(() => {
    cargarDatos();
  }, [cargarDatos]);

  const alumnosFiltrados =
    gradoSeleccionado === 'todos' ? alumnos : alumnos.filter((a) => a.estudiante.grado_id === gradoSeleccionado);

  const totalVencido = alumnos.filter((a) => a.peorEstado === 'en_mora').reduce((acc, a) => acc + a.saldoPendiente, 0);
  const alDia = alumnos.filter((a) => a.peorEstado === 'al_dia').length;
  const porcentajeAlDia = alumnos.length > 0 ? Math.round((alDia / alumnos.length) * 100) : 0;

  if (error) {
    return (
      <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm">
        Error cargando el dashboard: {error}
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-7">
        <div>
          <h1 className="text-2xl font-bold text-blue-900">Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">Resumen general de cartera y matrícula</p>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
        <MetricCard label="Recaudado este mes" value={formatCOP(totalRecaudadoMes)} icon={TrendingUp} tone="blue" />
        <MetricCard label="Cartera en mora" value={formatCOP(totalVencido)} icon={AlertTriangle} tone="red" />
        <MetricCard label="Estudiantes activos" value={String(alumnos.length)} icon={Users2} tone="yellow" />
        <MetricCard label="% Al día" value={`${porcentajeAlDia}%`} icon={Wallet} tone="emerald" />
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        <button
          onClick={() => setGradoSeleccionado('todos')}
          className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
            gradoSeleccionado === 'todos'
              ? 'bg-blue-900 text-white'
              : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-900/40'
          }`}
        >
          Todos los grados
        </button>
        {grados.map((g) => (
          <button
            key={g.id}
            onClick={() => setGradoSeleccionado(g.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              gradoSeleccionado === g.id
                ? 'bg-blue-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-900/40'
            }`}
          >
            {g.nombre}
          </button>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3 font-medium">Estudiante</th>
              <th className="px-5 py-3 font-medium">Grado</th>
              <th className="px-5 py-3 font-medium">Estado</th>
              <th className="px-5 py-3 font-medium">Saldo pendiente</th>
              <th className="px-5 py-3 font-medium text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  Cargando...
                </td>
              </tr>
            ) : alumnosFiltrados.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-slate-400">
                  No hay estudiantes registrados en este grado.
                </td>
              </tr>
            ) : (
              alumnosFiltrados.map(({ estudiante, saldoPendiente, peorEstado }) => (
                <tr key={estudiante.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3.5 font-medium text-blue-900">{estudiante.nombre_completo}</td>
                  <td className="px-5 py-3.5 text-slate-600">{estudiante.grado?.nombre ?? '—'}</td>
                  <td className="px-5 py-3.5">
                    <EstadoBadge estado={peorEstado} />
                  </td>
                  <td className="px-5 py-3.5 text-slate-700">
                    {saldoPendiente > 0 ? formatCOP(saldoPendiente) : '—'}
                  </td>
                  <td className="px-5 py-3.5 text-right">
                    <button
                      onClick={() => setAlumnoParaCargo(estudiante)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-yellow-500 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-yellow-400 transition-colors"
                    >
                      <CreditCard size={13} />
                      Nuevo cargo
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {alumnoParaCargo && (
        <NuevoCargoModal
          estudiante={alumnoParaCargo}
          conceptos={conceptos}
          onClose={() => setAlumnoParaCargo(null)}
          onGuardado={cargarDatos}
        />
      )}
    </div>
  );
}
