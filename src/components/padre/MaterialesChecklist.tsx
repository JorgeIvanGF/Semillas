import { useState } from 'react';
import { Package, CheckCircle2, Circle } from 'lucide-react';
import type { Material } from '../../types';

interface MaterialesChecklistProps {
  materiales: Material[];
  /** ids de materiales ya marcados como "entregados en el colegio" (controlado por administración) */
  entregadosOficial: Set<string>;
}

export default function MaterialesChecklist({ materiales, entregadosOficial }: MaterialesChecklistProps) {
  // Checklist personal del acudiente para llevar su propio control de compra en casa.
  // No modifica el estado oficial de entrega (eso solo lo actualiza el colegio).
  const [marcadosEnCasa, setMarcadosEnCasa] = useState<Set<string>>(new Set());

  const toggle = (id: string) => {
    setMarcadosEnCasa((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  };

  const obligatorios = materiales.filter((m) => m.obligatorio);
  const opcionales = materiales.filter((m) => !m.obligatorio);

  const renderItem = (m: Material) => {
    const entregadoOficial = entregadosOficial.has(m.id);
    const marcado = marcadosEnCasa.has(m.id) || entregadoOficial;

    return (
      <li key={m.id} className="flex items-center justify-between py-2.5 px-1">
        <button
          onClick={() => !entregadoOficial && toggle(m.id)}
          disabled={entregadoOficial}
          className="flex items-center gap-3 text-left flex-1 disabled:cursor-default"
        >
          {marcado ? (
            <CheckCircle2 size={19} className="text-emerald-600 shrink-0" />
          ) : (
            <Circle size={19} className="text-slate-300 shrink-0" />
          )}
          <span className={`text-sm ${marcado ? 'text-slate-400 line-through' : 'text-slate-700'}`}>
            {m.nombre_item}
            {m.cantidad > 1 && <span className="text-slate-400"> × {m.cantidad}</span>}
          </span>
        </button>
        {entregadoOficial && (
          <span className="text-[11px] font-medium text-emerald-600 shrink-0 ml-2">
            Recibido en el colegio
          </span>
        )}
      </li>
    );
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-6">
      <div className="flex items-center gap-2.5 mb-1">
        <Package size={18} className="text-blue-900" />
        <h3 className="font-semibold text-blue-900">Lista de materiales</h3>
      </div>
      <p className="text-xs text-slate-500 mb-3">
        Marca en casa lo que ya tienes listo. El colegio confirmará la entrega oficial.
      </p>

      {obligatorios.length > 0 && (
        <>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mt-4 mb-1">
            Obligatorios
          </p>
          <ul className="divide-y divide-slate-50">{obligatorios.map(renderItem)}</ul>
        </>
      )}

      {opcionales.length > 0 && (
        <>
          <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-400 mt-4 mb-1">
            Opcionales
          </p>
          <ul className="divide-y divide-slate-50">{opcionales.map(renderItem)}</ul>
        </>
      )}

      {materiales.length === 0 && (
        <p className="text-sm text-slate-400 py-6 text-center">
          Aún no se ha publicado la lista de materiales para este grado.
        </p>
      )}
    </div>
  );
}
