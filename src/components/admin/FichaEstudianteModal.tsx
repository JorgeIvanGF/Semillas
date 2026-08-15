import { useEffect, useState } from 'react';
import { X, Droplet, Heart, Users, MapPin, UtensilsCrossed, CheckCircle2, Circle, Lock } from 'lucide-react';
import type { ConceptoCobro, Estudiante, ServicioEstudiante } from '../../types';
import { formatFecha } from '../../lib/format';
import { supabase } from '../../lib/supabaseClient';

interface FichaEstudianteModalProps {
  estudiante: Estudiante;
  conceptos: ConceptoCobro[];
  onClose: () => void;
  onActualizado: () => void;
}

function Campo({ label, valor }: { label: string; valor: string | null | undefined }) {
  return (
    <div>
      <p className="text-[11px] text-slate-400">{label}</p>
      <p className="text-sm text-slate-700">{valor?.trim() ? valor : '—'}</p>
    </div>
  );
}

export default function FichaEstudianteModal({ estudiante: e, conceptos, onClose, onActualizado }: FichaEstudianteModalProps) {
  const [servicios, setServicios] = useState<ServicioEstudiante[]>([]);
  const [cargandoServicios, setCargandoServicios] = useState(true);
  const [procesando, setProcesando] = useState<string | null>(null);

  const conceptosOpcionales = conceptos.filter((c) => c.tipo === 'opcional');

  useEffect(() => {
    supabase
      .from('servicios_estudiante')
      .select('*, concepto:conceptos_cobro(*)')
      .eq('estudiante_id', e.id)
      .eq('activo', true)
      .then(({ data }) => {
        setServicios(data ?? []);
        setCargandoServicios(false);
      });
  }, [e.id]);

  const tieneServicio = (conceptoId: string) => servicios.some((s) => s.concepto_id === conceptoId);

  const toggleServicio = async (concepto: ConceptoCobro) => {
    setProcesando(concepto.id);
    const activo = tieneServicio(concepto.id);

    if (activo) {
      await supabase
        .from('servicios_estudiante')
        .delete()
        .eq('estudiante_id', e.id)
        .eq('concepto_id', concepto.id);
    } else {
      await supabase.from('servicios_estudiante').insert({
        estudiante_id: e.id,
        concepto_id: concepto.id,
        activo: true,
      });
    }

    const { data } = await supabase
      .from('servicios_estudiante')
      .select('*, concepto:conceptos_cobro(*)')
      .eq('estudiante_id', e.id)
      .eq('activo', true);
    setServicios(data ?? []);
    setProcesando(null);
    onActualizado();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center gap-4 px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <div className="h-14 w-14 rounded-full bg-slate-100 overflow-hidden shrink-0 flex items-center justify-center">
            {e.foto_url ? (
              <img src={e.foto_url} alt={e.nombre_completo} className="h-full w-full object-cover" />
            ) : (
              <span className="text-blue-900 font-semibold text-sm">
                {e.nombres[0]}
                {e.apellidos[0]}
              </span>
            )}
          </div>
          <div className="flex-1">
            <h3 className="font-semibold text-blue-900">{e.nombre_completo}</h3>
            <p className="text-xs text-slate-500">
              {e.grado?.nombre ?? '—'}
              {e.jornada && ` · Jornada ${e.jornada}`}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-7">
          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-3">
              <MapPin size={12} /> Datos personales
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Campo label="Fecha de nacimiento" valor={formatFecha(e.fecha_nacimiento)} />
              <Campo label="Lugar de nacimiento" valor={e.lugar_nacimiento} />
              <Campo label="Jornada" valor={e.jornada} />
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-3">
              <UtensilsCrossed size={12} /> Servicios contratados
            </p>
            {cargandoServicios ? (
              <p className="text-sm text-slate-400">Cargando...</p>
            ) : conceptosOpcionales.length === 0 ? (
              <p className="text-sm text-slate-400">No hay servicios opcionales configurados.</p>
            ) : (
              <ul className="space-y-1.5">
                {conceptosOpcionales.map((c) => {
                  const incluidoPorJornada = c.nombre === 'Restaurante Escolar' && e.jornada === 'Completa';
                  const activo = incluidoPorJornada || tieneServicio(c.id);

                  return (
                    <li key={c.id}>
                      <button
                        onClick={() => !incluidoPorJornada && toggleServicio(c)}
                        disabled={incluidoPorJornada || procesando === c.id}
                        className="w-full flex items-center gap-3 text-left disabled:cursor-default"
                      >
                        {incluidoPorJornada ? (
                          <Lock size={17} className="text-slate-400 shrink-0" />
                        ) : activo ? (
                          <CheckCircle2 size={19} className="text-emerald-600 shrink-0" />
                        ) : (
                          <Circle size={19} className="text-slate-300 shrink-0" />
                        )}
                        <span className="text-sm text-slate-700">{c.nombre}</span>
                        {incluidoPorJornada && (
                          <span className="text-[11px] text-slate-400 ml-1">(incluido por Jornada Completa)</span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-3">
              <Droplet size={12} /> Salud
            </p>
            <div className="grid grid-cols-2 gap-4 mb-4">
              <Campo label="EPS" valor={e.eps} />
              <Campo label="Tipo de sangre" valor={e.tipo_sangre} />
            </div>
            <div className="grid grid-cols-1 gap-4">
              <Campo label="Alergias" valor={e.alergias} />
              <Campo label="Enfermedad o diagnóstico" valor={e.diagnostico} />
              <Campo label="Con quién convive" valor={e.con_quien_convive} />
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-3">
              <Heart size={12} /> Datos del padre
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Campo label="Nombre" valor={e.padre_nombre} />
              <Campo label="Teléfono" valor={e.padre_telefono} />
              <Campo label="Email" valor={e.padre_email} />
              <Campo label="Dirección" valor={e.padre_direccion} />
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-3">
              <Heart size={12} /> Datos de la madre
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Campo label="Nombre" valor={e.madre_nombre} />
              <Campo label="Teléfono" valor={e.madre_telefono} />
              <Campo label="Email" valor={e.madre_email} />
              <Campo label="Dirección" valor={e.madre_direccion} />
            </div>
          </div>

          <div>
            <p className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-3">
              <Users size={12} /> Acudiente (acceso al portal)
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Campo label="Nombre" valor={e.acudiente?.nombre_completo} />
              <Campo label="Relación" valor={e.relacion_acudiente} />
              <Campo label="Email" valor={e.acudiente?.email} />
              <Campo label="Teléfono" valor={e.acudiente?.telefono} />
              <Campo label="Dirección" valor={e.acudiente?.direccion} />
            </div>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-slate-100">
          <button
            onClick={onClose}
            className="w-full rounded-lg border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
