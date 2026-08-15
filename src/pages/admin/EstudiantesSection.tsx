import { useCallback, useEffect, useMemo, useState } from 'react';
import { UserPlus, Mail, Phone, FileText, Search, Trash2, Power } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import NuevoEstudianteModal from '../../components/admin/NuevoEstudianteModal';
import FichaEstudianteModal from '../../components/admin/FichaEstudianteModal';
import type { ConceptoCobro, Estudiante, Grado } from '../../types';

interface EstudiantesSectionProps {
  grados: Grado[];
  conceptos: ConceptoCobro[];
}

function Avatar({ nombre, fotoUrl }: { nombre: string; fotoUrl: string | null }) {
  if (fotoUrl) {
    return <img src={fotoUrl} alt={nombre} className="h-9 w-9 rounded-full object-cover shrink-0" />;
  }
  const iniciales = nombre
    .split(' ')
    .slice(0, 2)
    .map((p) => p[0])
    .join('')
    .toUpperCase();
  return (
    <div className="h-9 w-9 rounded-full bg-blue-900 text-white text-xs font-semibold flex items-center justify-center shrink-0">
      {iniciales}
    </div>
  );
}

export default function EstudiantesSection({ grados, conceptos }: EstudiantesSectionProps) {
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [gradoSeleccionado, setGradoSeleccionado] = useState<string>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [estudianteFicha, setEstudianteFicha] = useState<Estudiante | null>(null);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);

  const cargar = useCallback(async () => {
    setCargando(true);
    const { data, error } = await supabase
      .from('estudiantes')
      .select('*, grado:grados(*), acudiente:profiles(*)')
      .order('nombre_completo');

    if (error) setError(error.message);
    else setEstudiantes(data ?? []);
    setCargando(false);
  }, []);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const filtrados = useMemo(() => {
    let lista = gradoSeleccionado === 'todos' ? estudiantes : estudiantes.filter((e) => e.grado_id === gradoSeleccionado);
    if (busqueda.trim()) {
      const q = busqueda.trim().toLowerCase();
      lista = lista.filter((e) => e.nombre_completo.toLowerCase().includes(q));
    }
    return lista;
  }, [estudiantes, gradoSeleccionado, busqueda]);

  const toggleActivo = async (e: Estudiante) => {
    setProcesandoId(e.id);
    const { error } = await supabase.from('estudiantes').update({ activo: !e.activo }).eq('id', e.id);
    setProcesandoId(null);
    if (error) {
      alert(error.message);
      return;
    }
    cargar();
  };

  const eliminarEstudiante = async (e: Estudiante) => {
    const confirmado = confirm(
      `¿Eliminar definitivamente a ${e.nombre_completo}?\n\nEsto también borra su historial de pagos, servicios y entregas de materiales. Esta acción no se puede deshacer.\n\nSi solo quieres que deje de aparecer como matriculado, usa el botón de Activo/Inactivo en vez de eliminar.`
    );
    if (!confirmado) return;

    setProcesandoId(e.id);
    const { error } = await supabase.from('estudiantes').delete().eq('id', e.id);
    setProcesandoId(null);
    if (error) {
      alert(error.message);
      return;
    }
    cargar();
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-7">
        <div>
          <h1 className="text-2xl font-bold text-blue-900">Estudiantes</h1>
          <p className="text-sm text-slate-500 mt-0.5">Matrícula activa y datos de contacto del acudiente</p>
        </div>
        <button
          onClick={() => setModalAbierto(true)}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-800"
        >
          <UserPlus size={16} />
          Nuevo estudiante
        </button>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-5">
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

      {error && <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm mb-4">{error}</div>}

      <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs uppercase tracking-wide text-slate-500">
              <th className="px-5 py-3 font-medium">Estudiante</th>
              <th className="px-5 py-3 font-medium">Grado</th>
              <th className="px-5 py-3 font-medium">Acudiente</th>
              <th className="px-5 py-3 font-medium">Contacto</th>
              <th className="px-5 py-3 font-medium">Estado</th>
              <th className="px-5 py-3 font-medium text-right">Acciones</th>
            </tr>
          </thead>
          <tbody>
            {cargando ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-400">Cargando...</td>
              </tr>
            ) : filtrados.length === 0 ? (
              <tr>
                <td colSpan={6} className="px-5 py-10 text-center text-slate-400">
                  {busqueda.trim() ? 'Ningún estudiante coincide con la búsqueda.' : 'No hay estudiantes registrados en este grado.'}
                </td>
              </tr>
            ) : (
              filtrados.map((e) => (
                <tr key={e.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3">
                    <div className="flex items-center gap-3">
                      <Avatar nombre={e.nombre_completo} fotoUrl={e.foto_url} />
                      <button
                        onClick={() => setEstudianteFicha(e)}
                        className="font-medium text-blue-900 hover:underline text-left"
                      >
                        {e.nombre_completo}
                      </button>
                    </div>
                  </td>
                  <td className="px-5 py-3.5 text-slate-600">{e.grado?.nombre ?? '—'}</td>
                  <td className="px-5 py-3.5 text-slate-600">{e.acudiente?.nombre_completo ?? '—'}</td>
                  <td className="px-5 py-3.5 text-slate-500">
                    <div className="flex flex-col gap-0.5 text-xs">
                      {e.acudiente?.email && (
                        <span className="flex items-center gap-1"><Mail size={11} />{e.acudiente.email}</span>
                      )}
                      {e.acudiente?.telefono && (
                        <span className="flex items-center gap-1"><Phone size={11} />{e.acudiente.telefono}</span>
                      )}
                    </div>
                  </td>
                  <td className="px-5 py-3.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-medium ${
                        e.activo ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                      }`}
                    >
                      {e.activo ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td className="px-5 py-3.5">
                    <div className="flex items-center justify-end gap-1.5">
                      <button
                        onClick={() => setEstudianteFicha(e)}
                        title="Ver ficha"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-blue-900/40 hover:text-blue-900"
                      >
                        <FileText size={13} />
                      </button>
                      <button
                        onClick={() => toggleActivo(e)}
                        disabled={procesandoId === e.id}
                        title={e.activo ? 'Marcar inactivo' : 'Marcar activo'}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-yellow-500 hover:text-yellow-700 disabled:opacity-50"
                      >
                        <Power size={13} />
                      </button>
                      <button
                        onClick={() => eliminarEstudiante(e)}
                        disabled={procesandoId === e.id}
                        title="Eliminar"
                        className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:border-red-400 hover:text-red-600 disabled:opacity-50"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {modalAbierto && (
        <NuevoEstudianteModal
          grados={grados}
          conceptos={conceptos}
          onClose={() => setModalAbierto(false)}
          onGuardado={cargar}
        />
      )}

      {estudianteFicha && (
        <FichaEstudianteModal
          estudiante={estudianteFicha}
          conceptos={conceptos}
          onClose={() => setEstudianteFicha(null)}
          onActualizado={cargar}
        />
      )}
    </div>
  );
}
