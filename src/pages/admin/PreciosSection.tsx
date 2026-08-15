import { useCallback, useEffect, useState } from 'react';
import { Save, Plus, X, DollarSign, History } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { formatCOP, formatFecha } from '../../lib/format';
import type { ConceptoCobro, Estudiante, PrecioHistorial } from '../../types';

interface PreciosSectionProps {
  conceptos: ConceptoCobro[];
}

// Conceptos principales cuyo precio se configura desde aqui
const CONCEPTOS_PRINCIPALES = ['Matrícula', 'Pensión', 'Restaurante Escolar'];

export default function PreciosSection({ conceptos }: PreciosSectionProps) {
  // -- Estado para precios principales --
  const [editandoId, setEditandoId] = useState<string | null>(null);
  const [nuevoMonto, setNuevoMonto] = useState('');
  const [guardando, setGuardando] = useState(false);
  const [conceptosLocales, setConceptosLocales] = useState<ConceptoCobro[]>(conceptos);
  const [historial, setHistorial] = useState<PrecioHistorial[]>([]);
  const [historialVisible, setHistorialVisible] = useState<string | null>(null);

  // -- Estado para errores --
  const [error, setError] = useState<string | null>(null);

  // -- Estado para extracurriculares --
  const [mostrarFormExtra, setMostrarFormExtra] = useState(false);
  const [extraNombre, setExtraNombre] = useState('');
  const [extraMonto, setExtraMonto] = useState('');
  const [extraFecha, setExtraFecha] = useState('');
  const [estudiantesSeleccionados, setEstudiantesSeleccionados] = useState<string[]>([]);
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [guardandoExtra, setGuardandoExtra] = useState(false);
  const [extracurriculares, setExtracurriculares] = useState<ConceptoCobro[]>([]);

  useEffect(() => {
    setConceptosLocales(conceptos);
  }, [conceptos]);

  // Cargar estudiantes activos para asignacion de extracurriculares
  const cargarEstudiantes = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('estudiantes')
      .select('*, grado:grados(*)')
      .eq('activo', true)
      .order('nombre_completo');
    if (err) {
      setError(`Error cargando estudiantes: ${err.message}`);
    } else {
      setEstudiantes((data as Estudiante[]) ?? []);
    }
  }, []);

  // Cargar conceptos extracurriculares existentes
  const cargarExtracurriculares = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('conceptos_cobro')
      .select('*')
      .eq('tipo', 'extracurricular')
      .order('nombre');
    if (err) {
      setError(`Error cargando extracurriculares: ${err.message}`);
    } else {
      setExtracurriculares((data as ConceptoCobro[]) ?? []);
    }
  }, []);

  useEffect(() => {
    cargarEstudiantes();
    cargarExtracurriculares();
  }, [cargarEstudiantes, cargarExtracurriculares]);

  // -- Editar precio de un concepto principal --
  const iniciarEdicion = (concepto: ConceptoCobro) => {
    setEditandoId(concepto.id);
    setNuevoMonto(String(concepto.monto));
  };

  const cancelarEdicion = () => {
    setEditandoId(null);
    setNuevoMonto('');
  };

  const guardarPrecio = async (concepto: ConceptoCobro) => {
    const monto = parseFloat(nuevoMonto);
    if (isNaN(monto) || monto <= 0) return;
    setGuardando(true);
    setError(null);

    // Actualizar monto en conceptos_cobro
    const { error: errUpdate } = await supabase
      .from('conceptos_cobro')
      .update({ monto })
      .eq('id', concepto.id);

    if (errUpdate) {
      setError(`Error actualizando precio: ${errUpdate.message}`);
      setGuardando(false);
      return;
    }

    // Registrar en historial
    const { error: errHistorial } = await supabase.from('precio_historial').insert({
      concepto_id: concepto.id,
      monto,
      vigente_desde: new Date().toISOString().slice(0, 10),
    });

    if (errHistorial) {
      setError(`Precio actualizado pero error registrando historial: ${errHistorial.message}`);
    }

    setConceptosLocales((prev) =>
      prev.map((c) => (c.id === concepto.id ? { ...c, monto } : c))
    );

    setEditandoId(null);
    setNuevoMonto('');
    setGuardando(false);
  };

  // -- Ver historial de precios de un concepto --
  const toggleHistorial = async (conceptoId: string) => {
    if (historialVisible === conceptoId) {
      setHistorialVisible(null);
      return;
    }
    const { data, error: err } = await supabase
      .from('precio_historial')
      .select('*')
      .eq('concepto_id', conceptoId)
      .order('vigente_desde', { ascending: false })
      .limit(10);
    if (err) {
      setError(`Error cargando historial: ${err.message}`);
      return;
    }
    if (data) setHistorial(data as PrecioHistorial[]);
    setHistorialVisible(conceptoId);
  };

  // -- Crear cobro extracurricular --
  const crearExtracurricular = async () => {
    if (!extraNombre.trim() || !extraMonto || !extraFecha) return;
    const monto = parseFloat(extraMonto);
    if (isNaN(monto) || monto <= 0) return;

    setGuardandoExtra(true);
    setError(null);

    // Crear concepto extracurricular
    const { data: conceptoCreado, error: errConcepto } = await supabase
      .from('conceptos_cobro')
      .insert({ nombre: extraNombre.trim(), tipo: 'extracurricular', monto, activo: true })
      .select()
      .single();

    if (errConcepto || !conceptoCreado) {
      setError(`Error creando concepto extracurricular: ${errConcepto?.message ?? 'Sin datos de respuesta'}`);
      setGuardandoExtra(false);
      return;
    }

    // Generar cargos para los estudiantes seleccionados
    if (estudiantesSeleccionados.length > 0) {
      // Use the month of fecha_vencimiento as periodo (yyyy-MM)
      const periodoFecha = extraFecha.slice(0, 7);
      const cargos = estudiantesSeleccionados.map((estId) => ({
        estudiante_id: estId,
        concepto_id: conceptoCreado.id,
        periodo: periodoFecha,
        monto,
        fecha_vencimiento: extraFecha,
        estado: 'pendiente',
      }));
      const { error: errCargos } = await supabase.from('cargos').insert(cargos);

      if (errCargos) {
        setError(`Concepto creado pero error generando cargos: ${errCargos.message}. Revise los cargos manualmente.`);
        setGuardandoExtra(false);
        cargarExtracurriculares();
        return;
      }
    }

    // Limpiar formulario
    setExtraNombre('');
    setExtraMonto('');
    setExtraFecha('');
    setEstudiantesSeleccionados([]);
    setMostrarFormExtra(false);
    setGuardandoExtra(false);
    cargarExtracurriculares();
  };

  const toggleEstudiante = (id: string) => {
    setEstudiantesSeleccionados((prev) =>
      prev.includes(id) ? prev.filter((e) => e !== id) : [...prev, id]
    );
  };

  const seleccionarTodos = () => {
    if (estudiantesSeleccionados.length === estudiantes.length) {
      setEstudiantesSeleccionados([]);
    } else {
      setEstudiantesSeleccionados(estudiantes.map((e) => e.id));
    }
  };

  const conceptosPrincipales = conceptosLocales.filter((c) =>
    CONCEPTOS_PRINCIPALES.includes(c.nombre)
  );

  const tipoLabel = (tipo: string) => {
    switch (tipo) {
      case 'unico': return 'Pago unico';
      case 'mensual': return 'Mensual';
      case 'opcional': return 'Opcional';
      case 'extracurricular': return 'Extracurricular';
      default: return tipo;
    }
  };

  return (
    <div>
      {/* Encabezado */}
      <div className="mb-7">
        <h1 className="text-2xl font-bold text-blue-900">Configuracion de Precios</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Establece los precios de Matricula, Pension y Restaurante. Crea cobros extracurriculares.
        </p>
      </div>

      {/* Error banner */}
      {error && (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm mb-6 flex items-center justify-between">
          <span>{error}</span>
          <button onClick={() => setError(null)} className="text-red-400 hover:text-red-600 ml-3">
            <X size={16} />
          </button>
        </div>
      )}

      {/* --- Precios principales --- */}
      <h2 className="text-lg font-semibold text-blue-900 mb-4">Precios Principales</h2>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
        {conceptosPrincipales.map((concepto) => (
          <div
            key={concepto.id}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center justify-between mb-3">
              <div>
                <p className="text-sm font-semibold text-blue-900">{concepto.nombre}</p>
                <p className="text-xs text-slate-400">{tipoLabel(concepto.tipo)}</p>
              </div>
              <div className="h-8 w-8 rounded-lg bg-blue-900 flex items-center justify-center">
                <DollarSign size={16} className="text-white" />
              </div>
            </div>

            {editandoId === concepto.id ? (
              <div className="space-y-2">
                <input
                  type="number"
                  value={nuevoMonto}
                  onChange={(e) => setNuevoMonto(e.target.value)}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
                  placeholder="Nuevo monto"
                  min={0}
                />
                <div className="flex gap-2">
                  <button
                    onClick={() => guardarPrecio(concepto)}
                    disabled={guardando}
                    className="flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    <Save size={13} />
                    Guardar
                  </button>
                  <button
                    onClick={cancelarEdicion}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200"
                  >
                    Cancelar
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <p className="text-2xl font-bold text-blue-900 mb-2">{formatCOP(concepto.monto)}</p>
                <div className="flex gap-2">
                  <button
                    onClick={() => iniciarEdicion(concepto)}
                    className="flex items-center gap-1.5 rounded-lg bg-yellow-500 px-3 py-1.5 text-xs font-semibold text-blue-900 hover:bg-yellow-400"
                  >
                    Editar precio
                  </button>
                  <button
                    onClick={() => toggleHistorial(concepto.id)}
                    className="flex items-center gap-1.5 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-200"
                  >
                    <History size={13} />
                    Historial
                  </button>
                </div>
              </div>
            )}

            {/* Historial desplegable */}
            {historialVisible === concepto.id && (
              <div className="mt-3 border-t border-slate-100 pt-3">
                <p className="text-xs font-medium text-slate-500 mb-2">Historial de precios</p>
                {historial.length === 0 ? (
                  <p className="text-xs text-slate-400">Sin historial registrado</p>
                ) : (
                  <ul className="space-y-1">
                    {historial.map((h) => (
                      <li key={h.id} className="flex justify-between text-xs text-slate-600">
                        <span>{formatCOP(h.monto)}</span>
                        <span className="text-slate-400">{formatFecha(h.vigente_desde)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* --- Cobros Extracurriculares --- */}
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-blue-900">Cobros Extracurriculares</h2>
        <button
          onClick={() => setMostrarFormExtra(!mostrarFormExtra)}
          className="flex items-center gap-1.5 rounded-lg bg-yellow-500 px-4 py-2 text-sm font-semibold text-blue-900 hover:bg-yellow-400 transition-colors"
        >
          {mostrarFormExtra ? <X size={15} /> : <Plus size={15} />}
          {mostrarFormExtra ? 'Cancelar' : 'Nuevo cobro'}
        </button>
      </div>

      {/* Formulario nuevo extracurricular */}
      {mostrarFormExtra && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm mb-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Nombre del cobro</label>
              <input
                type="text"
                value={extraNombre}
                onChange={(e) => setExtraNombre(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
                placeholder="Ej: Salida pedagogica"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Monto</label>
              <input
                type="number"
                value={extraMonto}
                onChange={(e) => setExtraMonto(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
                placeholder="50000"
                min={0}
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1">Fecha de vencimiento</label>
              <input
                type="date"
                value={extraFecha}
                onChange={(e) => setExtraFecha(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
              />
            </div>
          </div>

          {/* Selector de estudiantes */}
          <div className="mb-4">
            <div className="flex items-center justify-between mb-2">
              <label className="text-xs font-medium text-slate-600">Asignar a estudiantes</label>
              <button
                onClick={seleccionarTodos}
                className="text-xs text-blue-900 hover:underline font-medium"
              >
                {estudiantesSeleccionados.length === estudiantes.length ? 'Deseleccionar todos' : 'Seleccionar todos'}
              </button>
            </div>
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 p-2 space-y-1">
              {estudiantes.map((est) => (
                <label key={est.id} className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer hover:bg-slate-50 px-2 py-1 rounded">
                  <input
                    type="checkbox"
                    checked={estudiantesSeleccionados.includes(est.id)}
                    onChange={() => toggleEstudiante(est.id)}
                    className="rounded border-slate-300 text-blue-900 focus:ring-blue-900"
                  />
                  <span>{est.nombre_completo}</span>
                  <span className="text-xs text-slate-400 ml-auto">{est.grado?.nombre}</span>
                </label>
              ))}
            </div>
          </div>

          <button
            onClick={crearExtracurricular}
            disabled={guardandoExtra || !extraNombre.trim() || !extraMonto || !extraFecha}
            className="flex items-center gap-1.5 rounded-lg bg-blue-900 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 disabled:opacity-50 transition-colors"
          >
            <Plus size={15} />
            Crear cobro y generar cargos
          </button>
        </div>
      )}

      {/* Lista de extracurriculares existentes */}
      {extracurriculares.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/60 text-left text-xs uppercase tracking-wide text-slate-500">
                <th className="px-5 py-3 font-medium">Nombre</th>
                <th className="px-5 py-3 font-medium">Monto</th>
                <th className="px-5 py-3 font-medium">Estado</th>
              </tr>
            </thead>
            <tbody>
              {extracurriculares.map((c) => (
                <tr key={c.id} className="border-b border-slate-50 last:border-0 hover:bg-slate-50/50">
                  <td className="px-5 py-3.5 font-medium text-blue-900">{c.nombre}</td>
                  <td className="px-5 py-3.5 text-slate-700">{formatCOP(c.monto)}</td>
                  <td className="px-5 py-3.5">
                    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${c.activo ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                      {c.activo ? 'Activo' : 'Inactivo'}
                    </span>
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
