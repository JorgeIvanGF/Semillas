import { useCallback, useEffect, useMemo, useState } from 'react';
import { CircleDollarSign, Search } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { EstadoBadge } from '../../components/EstadoBadge';
import AbonarModal from '../../components/admin/AbonarModal';
import { formatCOP, formatFecha, periodoLegible } from '../../lib/format';
import { estadoVisual, saldoDe } from '../../lib/cargos';
import type { Cargo, EstadoVisual, Grado } from '../../types';

interface CarteraSectionProps {
  grados: Grado[];
}

const FILTROS_ESTADO: { id: EstadoVisual | 'todos'; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'al_dia', label: 'Pagados' },
  { id: 'pendiente', label: 'Pendientes' },
  { id: 'parcial', label: 'Abono parcial' },
  { id: 'en_mora', label: 'En mora' },
];

export default function CarteraSection({ grados }: CarteraSectionProps) {
  const [cargos, setCargos] = useState<Cargo[]>([]);
  const [filtroEstado, setFiltroEstado] = useState<EstadoVisual | 'todos'>('todos');
  const [gradoSeleccionado, setGradoSeleccionado] = useState('todos');
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [cargoParaAbonar, setCargoParaAbonar] = useState<Cargo | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from('vw_cargos_saldo')
      .select('*, estudiante:estudiantes(*, grado:grados(*)), concepto:conceptos_cobro(*)')
      .order('fecha_vencimiento', { ascending: false });

    if (error) setError(error.message);
    else setCargos((data as Cargo[]) ?? []);
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const filtrados = useMemo(() => {
    let lista = cargos;
    if (gradoSeleccionado !== 'todos') {
      lista = lista.filter((c) => c.estudiante?.grado_id === gradoSeleccionado);
    }
    if (filtroEstado !== 'todos') {
      lista = lista.filter((c) => estadoVisual(c) === filtroEstado);
    }
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase();
      lista = lista.filter((c) => c.estudiante?.nombre_completo.toLowerCase().includes(q));
    }
    return lista;
  }, [cargos, gradoSeleccionado, filtroEstado, busqueda]);

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-blue-900">Cartera &amp; Pagos</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Cargos generados a cada estudiante y sus abonos
        </p>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-3">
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
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-5">
        {FILTROS_ESTADO.map((f) => (
          <button
            key={f.id}
            onClick={() => setFiltroEstado(f.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              filtroEstado === f.id
                ? 'bg-blue-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-900/40'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {error && <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm mb-4">{error}</div>}

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3 font-medium">Estudiante</th>
              <th className="px-5 py-3 font-medium">Concepto</th>
              <th className="px-5 py-3 font-medium">Periodo</th>
              <th className="px-5 py-3 font-medium">Monto</th>
              <th className="px-5 py-3 font-medium">Saldo</th>
              <th className="px-5 py-3 font-medium">Vence</th>
              <th className="px-5 py-3 font-medium">Estado</th>
              <th className="px-5 py-3 font-medium text-right">Acción</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={8} className="px-5 py-10 text-center text-slate-400">Cargando...</td>
              </tr>
            ) : filtrados.length === 0 ? (
              <tr>
                <td colSpan={8} className="px-5 py-10 text-center text-slate-400">
                  No hay cargos que coincidan con este filtro.
                </td>
              </tr>
            ) : (
              filtrados.map((c) => {
                const saldo = saldoDe(c);
                return (
                  <tr key={c.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                    <td className="px-5 py-3.5 font-medium text-blue-900">
                      {c.estudiante?.nombre_completo ?? '—'}
                      <p className="text-xs font-normal text-slate-400">{c.estudiante?.grado?.nombre}</p>
                    </td>
                    <td className="px-5 py-3.5 text-slate-600">{c.concepto?.nombre}</td>
                    <td className="px-5 py-3.5 text-slate-600">{periodoLegible(c.periodo)}</td>
                    <td className="px-5 py-3.5 text-slate-700">{formatCOP(c.monto)}</td>
                    <td className="px-5 py-3.5 text-slate-700">{saldo > 0 ? formatCOP(saldo) : '—'}</td>
                    <td className="px-5 py-3.5 text-slate-500">{formatFecha(c.fecha_vencimiento)}</td>
                    <td className="px-5 py-3.5">
                      <EstadoBadge estado={estadoVisual(c)} />
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      {saldo > 0 && (
                        <button
                          onClick={() => setCargoParaAbonar(c)}
                          className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <CircleDollarSign size={13} />
                          Abonar
                        </button>
                      )}
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {cargoParaAbonar && (
        <AbonarModal
          cargo={cargoParaAbonar}
          onClose={() => setCargoParaAbonar(null)}
          onGuardado={cargar}
        />
      )}
    </div>
  );
}
