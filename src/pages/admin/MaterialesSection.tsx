import { useCallback, useEffect, useState } from 'react';
import { Plus, Trash2, CheckCircle2, Circle } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import type { Estudiante, Grado, Material } from '../../types';

interface MaterialesSectionProps {
  grados: Grado[];
}

export default function MaterialesSection({ grados }: MaterialesSectionProps) {
  const [gradoId, setGradoId] = useState(grados[0]?.id ?? '');
  const [materiales, setMateriales] = useState<Material[]>([]);
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [estudianteId, setEstudianteId] = useState<string>('');
  const [entregados, setEntregados] = useState<Set<string>>(new Set());
  const [cargando, setCargando] = useState(true);

  const [nuevoItem, setNuevoItem] = useState('');
  const [nuevaCantidad, setNuevaCantidad] = useState(1);
  const [nuevoObligatorio, setNuevoObligatorio] = useState(true);

  const cargarCatalogoYAlumnos = useCallback(async () => {
    if (!gradoId) return;
    setCargando(true);
    const [materialesRes, estudiantesRes] = await Promise.all([
      supabase.from('materiales').select('*').eq('grado_id', gradoId).order('nombre_item'),
      supabase.from('estudiantes').select('*').eq('grado_id', gradoId).eq('activo', true).order('nombre_completo'),
    ]);
    setMateriales(materialesRes.data ?? []);
    setEstudiantes(estudiantesRes.data ?? []);
    setEstudianteId(estudiantesRes.data?.[0]?.id ?? '');
    setCargando(false);
  }, [gradoId]);

  useEffect(() => {
    cargarCatalogoYAlumnos();
  }, [cargarCatalogoYAlumnos]);

  useEffect(() => {
    if (!estudianteId) {
      setEntregados(new Set());
      return;
    }
    supabase
      .from('materiales_entregas')
      .select('material_id')
      .eq('estudiante_id', estudianteId)
      .eq('entregado', true)
      .then(({ data }) => setEntregados(new Set((data ?? []).map((r) => r.material_id))));
  }, [estudianteId]);

  const agregarMaterial = async () => {
    if (!nuevoItem.trim() || !gradoId) return;
    const { error } = await supabase.from('materiales').insert({
      grado_id: gradoId,
      nombre_item: nuevoItem.trim(),
      cantidad: nuevaCantidad,
      obligatorio: nuevoObligatorio,
    });
    if (error) {
      alert(error.message);
      return;
    }
    setNuevoItem('');
    setNuevaCantidad(1);
    setNuevoObligatorio(true);
    cargarCatalogoYAlumnos();
  };

  const eliminarMaterial = async (id: string) => {
    if (!confirm('¿Eliminar este material del catálogo del grado?')) return;
    const { error } = await supabase.from('materiales').delete().eq('id', id);
    if (error) {
      alert(error.message);
      return;
    }
    cargarCatalogoYAlumnos();
  };

  const toggleEntrega = async (materialId: string) => {
    if (!estudianteId) return;
    const yaEntregado = entregados.has(materialId);

    const { error } = await supabase.from('materiales_entregas').upsert(
      {
        estudiante_id: estudianteId,
        material_id: materialId,
        entregado: !yaEntregado,
        fecha_entrega: !yaEntregado ? new Date().toISOString().slice(0, 10) : null,
      },
      { onConflict: 'estudiante_id,material_id' }
    );

    if (error) {
      alert(error.message);
      return;
    }
    setEntregados((prev) => {
      const next = new Set(prev);
      yaEntregado ? next.delete(materialId) : next.add(materialId);
      return next;
    });
  };

  return (
    <div>
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-blue-900">Materiales</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Catálogo de útiles por grado y control de entrega por alumno
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2 mb-6">
        {grados.map((g) => (
          <button
            key={g.id}
            onClick={() => setGradoId(g.id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium transition-colors ${
              gradoId === g.id
                ? 'bg-blue-900 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:border-blue-900/40'
            }`}
          >
            {g.nombre}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Catálogo del grado */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-blue-900 mb-4">Catálogo del grado</h2>

          <div className="flex flex-wrap gap-2 mb-5">
            <input
              value={nuevoItem}
              onChange={(e) => setNuevoItem(e.target.value)}
              placeholder="Nombre del material"
              className="flex-1 min-w-[140px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
            />
            <input
              type="number"
              min={1}
              value={nuevaCantidad}
              onChange={(e) => setNuevaCantidad(Number(e.target.value))}
              className="w-16 rounded-lg border border-slate-300 px-2 py-2 text-sm text-center focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
            />
            <label className="flex items-center gap-1.5 text-xs text-slate-600 px-1">
              <input
                type="checkbox"
                checked={nuevoObligatorio}
                onChange={(e) => setNuevoObligatorio(e.target.checked)}
              />
              Obligatorio
            </label>
            <button
              onClick={agregarMaterial}
              className="inline-flex items-center gap-1 rounded-lg bg-blue-900 px-3 py-2 text-xs font-semibold text-white hover:bg-blue-800"
            >
              <Plus size={14} />
              Agregar
            </button>
          </div>

          <ul className="divide-y divide-slate-50">
            {materiales.map((m) => (
              <li key={m.id} className="flex items-center justify-between py-2.5">
                <div>
                  <span className="text-sm text-slate-700">{m.nombre_item}</span>
                  {m.cantidad > 1 && <span className="text-slate-400 text-sm"> × {m.cantidad}</span>}
                  {!m.obligatorio && (
                    <span className="ml-2 text-[10px] uppercase tracking-wide text-yellow-700 bg-yellow-50 rounded-full px-2 py-0.5">
                      Opcional
                    </span>
                  )}
                </div>
                <button onClick={() => eliminarMaterial(m.id)} className="text-slate-300 hover:text-red-500">
                  <Trash2 size={15} />
                </button>
              </li>
            ))}
            {materiales.length === 0 && !cargando && (
              <p className="text-sm text-slate-400 py-6 text-center">Aún no hay materiales para este grado.</p>
            )}
          </ul>
        </div>

        {/* Entrega por alumno */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6">
          <h2 className="font-semibold text-blue-900 mb-4">Entrega por alumno</h2>

          {estudiantes.length === 0 ? (
            <p className="text-sm text-slate-400">No hay estudiantes activos en este grado.</p>
          ) : (
            <>
              <select
                value={estudianteId}
                onChange={(e) => setEstudianteId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm mb-4 focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
              >
                {estudiantes.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre_completo}
                  </option>
                ))}
              </select>

              <ul className="divide-y divide-slate-50">
                {materiales.map((m) => {
                  const entregado = entregados.has(m.id);
                  return (
                    <li key={m.id}>
                      <button
                        onClick={() => toggleEntrega(m.id)}
                        className="w-full flex items-center gap-3 py-2.5 text-left"
                      >
                        {entregado ? (
                          <CheckCircle2 size={19} className="text-emerald-600 shrink-0" />
                        ) : (
                          <Circle size={19} className="text-slate-300 shrink-0" />
                        )}
                        <span className={`text-sm ${entregado ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
                          {m.nombre_item}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
              {materiales.length === 0 && (
                <p className="text-sm text-slate-400 py-6 text-center">
                  Agrega materiales al catálogo para poder registrar entregas.
                </p>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
