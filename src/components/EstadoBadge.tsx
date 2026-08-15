import { CheckCircle2, AlertTriangle, Clock, CircleDot } from 'lucide-react';
import type { EstadoVisual } from '../types';

const CONFIG: Record<EstadoVisual, { label: string; classes: string; Icon: typeof CheckCircle2 }> = {
  al_dia: {
    label: 'Al día',
    classes: 'bg-emerald-50 text-emerald-700 ring-emerald-600/20',
    Icon: CheckCircle2,
  },
  parcial: {
    label: 'Abono parcial',
    classes: 'bg-blue-50 text-blue-700 ring-blue-600/20',
    Icon: CircleDot,
  },
  en_mora: {
    label: 'En mora',
    classes: 'bg-red-50 text-red-700 ring-red-600/20',
    Icon: AlertTriangle,
  },
  pendiente: {
    label: 'Pendiente',
    classes: 'bg-yellow-50 text-yellow-800 ring-yellow-600/30',
    Icon: Clock,
  },
};

export function EstadoBadge({ estado }: { estado: EstadoVisual }) {
  const { label, classes, Icon } = CONFIG[estado];
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium ring-1 ring-inset ${classes}`}
    >
      <Icon size={13} strokeWidth={2.5} />
      {label}
    </span>
  );
}
