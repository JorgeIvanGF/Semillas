import type { Cargo, EstadoVisual } from '../types';

/**
 * "En mora" nunca se guarda en la base de datos -- se calcula aquí,
 * comparando la fecha de vencimiento contra hoy. Así siempre es exacto,
 * sin depender de ningún proceso programado (cron) que actualice
 * estados por el paso del tiempo.
 */
export function estadoVisual(cargo: Pick<Cargo, 'estado' | 'fecha_vencimiento'>): EstadoVisual {
  if (cargo.estado === 'pagado') return 'al_dia';

  const hoy = new Date().toISOString().slice(0, 10);
  const venceHoyOAntes = cargo.fecha_vencimiento <= hoy;

  if (venceHoyOAntes) return 'en_mora';
  if (cargo.estado === 'parcial') return 'parcial';
  return 'pendiente';
}

export function saldoDe(cargo: Cargo): number {
  if (typeof cargo.saldo === 'number') return cargo.saldo;
  return cargo.monto - (cargo.monto_abonado ?? 0);
}
