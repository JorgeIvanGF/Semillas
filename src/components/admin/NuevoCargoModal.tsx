import { useState } from 'react';
import { X } from 'lucide-react';
import type { ConceptoCobro, Estudiante, MetodoPago } from '../../types';
import { formatCOP } from '../../lib/format';
import { supabase } from '../../lib/supabaseClient';

interface NuevoCargoModalProps {
  estudiante: Estudiante;
  conceptos: ConceptoCobro[];
  onClose: () => void;
  onGuardado: () => void;
}

export default function NuevoCargoModal({ estudiante, conceptos, onClose, onGuardado }: NuevoCargoModalProps) {
  const [conceptoId, setConceptoId] = useState(conceptos[0]?.id ?? '');
  const [monto, setMonto] = useState(conceptos[0]?.monto ?? 0);
  const [periodo, setPeriodo] = useState(new Date().toISOString().slice(0, 7)); // YYYY-MM
  const [fechaVencimiento, setFechaVencimiento] = useState(new Date().toISOString().slice(0, 10));
  const [yaPagado, setYaPagado] = useState(true);
  const [metodo, setMetodo] = useState<MetodoPago>('transferencia');
  const [guardando, setGuardando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleConceptoChange = (id: string) => {
    setConceptoId(id);
    const c = conceptos.find((x) => x.id === id);
    if (c) setMonto(c.monto);
  };

  const handleGuardar = async () => {
    setGuardando(true);
    setErrorMsg(null);
    try {
      const { data: cargo, error: cargoError } = await supabase
        .from('cargos')
        .insert({
          estudiante_id: estudiante.id,
          concepto_id: conceptoId,
          periodo,
          monto,
          fecha_vencimiento: fechaVencimiento,
        })
        .select()
        .single();

      if (cargoError || !cargo) {
        setErrorMsg(cargoError?.message ?? 'No se pudo crear el cargo.');
        return;
      }

      if (yaPagado) {
        const { data: userData } = await supabase.auth.getUser();
        const { error: abonoError } = await supabase.from('abonos').insert({
          cargo_id: cargo.id,
          monto,
          metodo_pago: metodo,
          registrado_por: userData.user?.id ?? null,
        });
        if (abonoError) {
          setErrorMsg(`El cargo se creó, pero el abono falló: ${abonoError.message}`);
          return;
        }
      }

      onGuardado();
      onClose();
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h3 className="font-semibold text-blue-900">Nuevo cargo</h3>
            <p className="text-xs text-slate-500 mt-0.5">{estudiante.nombre_completo}</p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Concepto</label>
            <select
              value={conceptoId}
              onChange={(e) => handleConceptoChange(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
            >
              {conceptos.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nombre}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Periodo</label>
              <input
                type="month"
                value={periodo}
                onChange={(e) => setPeriodo(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Monto</label>
              <input
                type="number"
                value={monto}
                onChange={(e) => setMonto(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Fecha de vencimiento</label>
            <input
              type="date"
              value={fechaVencimiento}
              onChange={(e) => setFechaVencimiento(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
            />
          </div>

          <label className="flex items-center gap-2 text-sm text-slate-700">
            <input type="checkbox" checked={yaPagado} onChange={(e) => setYaPagado(e.target.checked)} />
            Ya fue pagado (registrar el abono completo de una vez)
          </label>

          {yaPagado && (
            <div>
              <label className="block text-xs font-medium text-slate-600 mb-1.5">Método de pago</label>
              <div className="grid grid-cols-4 gap-2">
                {(['efectivo', 'transferencia', 'tarjeta', 'pse'] as const).map((m) => (
                  <button
                    key={m}
                    onClick={() => setMetodo(m)}
                    className={`rounded-lg border px-2 py-2 text-xs capitalize transition-colors ${
                      metodo === m
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-lg bg-yellow-50 px-3 py-2 text-sm text-yellow-800">
            {yaPagado ? 'Se registrará como pagado: ' : 'Quedará pendiente por: '}
            <span className="font-semibold">{formatCOP(monto)}</span>
          </div>

          {errorMsg && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorMsg}</div>}
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-slate-100">
          <button
            onClick={onClose}
            className="flex-1 rounded-lg border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
          >
            Cancelar
          </button>
          <button
            onClick={handleGuardar}
            disabled={guardando}
            className="flex-1 rounded-lg bg-blue-900 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {guardando ? 'Guardando...' : 'Crear cargo'}
          </button>
        </div>
      </div>
    </div>
  );
}
