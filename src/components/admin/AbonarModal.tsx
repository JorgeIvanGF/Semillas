import { useState } from 'react';
import { X } from 'lucide-react';
import type { Cargo, MetodoPago } from '../../types';
import { formatCOP } from '../../lib/format';
import { supabase } from '../../lib/supabaseClient';
import { saldoDe } from '../../lib/cargos';

interface AbonarModalProps {
  cargo: Cargo;
  onClose: () => void;
  onGuardado: () => void;
}

export default function AbonarModal({ cargo, onClose, onGuardado }: AbonarModalProps) {
  const saldo = saldoDe(cargo);
  const [monto, setMonto] = useState(saldo);
  const [metodo, setMetodo] = useState<MetodoPago>('transferencia');
  const [guardando, setGuardando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleGuardar = async () => {
    if (monto <= 0) {
      setErrorMsg('El monto debe ser mayor a cero.');
      return;
    }
    if (monto > saldo) {
      setErrorMsg(`El abono no puede ser mayor al saldo pendiente (${formatCOP(saldo)}).`);
      return;
    }

    setGuardando(true);
    setErrorMsg(null);

    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from('abonos').insert({
      cargo_id: cargo.id,
      monto,
      metodo_pago: metodo,
      registrado_por: userData.user?.id ?? null,
    });

    setGuardando(false);
    if (error) {
      setErrorMsg(error.message);
      return;
    }
    onGuardado();
    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100">
          <div>
            <h3 className="font-semibold text-blue-900">Registrar abono</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {cargo.estudiante?.nombre_completo} · {cargo.concepto?.nombre}
            </p>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-4">
          <div className="rounded-lg bg-slate-50 px-3 py-2.5 text-sm text-slate-600 flex justify-between">
            <span>Saldo pendiente</span>
            <span className="font-semibold text-blue-900">{formatCOP(saldo)}</span>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Monto a abonar</label>
            <input
              type="number"
              value={monto}
              onChange={(e) => setMonto(Number(e.target.value))}
              max={saldo}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
            />
            <button
              onClick={() => setMonto(saldo)}
              className="text-xs font-medium text-blue-900 hover:underline mt-1.5"
            >
              Usar el total del saldo
            </button>
          </div>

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

          {monto > 0 && monto < saldo && (
            <div className="rounded-lg bg-blue-50 px-3 py-2 text-sm text-blue-800">
              Quedará un saldo pendiente de <span className="font-semibold">{formatCOP(saldo - monto)}</span>
            </div>
          )}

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
            {guardando ? 'Guardando...' : 'Registrar abono'}
          </button>
        </div>
      </div>
    </div>
  );
}
