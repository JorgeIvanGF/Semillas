import {
  LayoutDashboard,
  Users,
  Wallet,
  Package,
  ClipboardCheck,
  Megaphone,
  CalendarDays,
  Sprout,
  LogOut,
  Settings,
  FileText,
  BarChart3,
} from 'lucide-react';

export type SeccionAdmin = 'dashboard' | 'estudiantes' | 'cartera' | 'materiales' | 'precios' | 'ficha_cartera' | 'consolidado';

interface NavItem {
  id: SeccionAdmin | string;
  label: string;
  icon: typeof LayoutDashboard;
  disponible: boolean;
}

const ITEMS_ACTIVOS: NavItem[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, disponible: true },
  { id: 'estudiantes', label: 'Estudiantes', icon: Users, disponible: true },
  { id: 'cartera', label: 'Cartera & Pagos', icon: Wallet, disponible: true },
  { id: 'materiales', label: 'Materiales', icon: Package, disponible: true },
  { id: 'precios', label: 'Precios', icon: Settings, disponible: true },
  { id: 'ficha_cartera', label: 'Ficha de Cartera', icon: FileText, disponible: true },
  { id: 'consolidado', label: 'Consolidado Ingresos', icon: BarChart3, disponible: true },
];

// --- Escalabilidad futura ---------------------------------------------
// Módulos ya contemplados en la navegación pero pendientes de desarrollo.
// Basta con mover el item a ITEMS_ACTIVOS y crear su vista cuando se
// implementen.
const ITEMS_FUTUROS: NavItem[] = [
  { id: 'asistencia', label: 'Control de Asistencia', icon: ClipboardCheck, disponible: false },
  { id: 'circulares', label: 'Circulares', icon: Megaphone, disponible: false },
  { id: 'agenda', label: 'Agenda Escolar', icon: CalendarDays, disponible: false },
];

interface AdminSidebarProps {
  seccionActiva: SeccionAdmin;
  onCambiarSeccion: (s: SeccionAdmin) => void;
  onCerrarSesion: () => void;
  nombreUsuario: string;
}

export default function AdminSidebar({
  seccionActiva,
  onCambiarSeccion,
  onCerrarSesion,
  nombreUsuario,
}: AdminSidebarProps) {
  return (
    <aside className="w-64 shrink-0 bg-blue-900 text-white flex flex-col min-h-screen">
      <div className="flex items-center gap-2.5 px-5 py-5 border-b border-white/10">
        <div className="h-9 w-9 rounded-lg bg-yellow-500 flex items-center justify-center">
          <Sprout size={18} className="text-blue-900" strokeWidth={2.4} />
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">Semillas del Saber</p>
          <p className="text-[11px] text-blue-200 leading-none mt-1">Panel Administrativo</p>
        </div>
      </div>

      <nav className="flex-1 px-3 py-5 space-y-1">
        {ITEMS_ACTIVOS.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => onCambiarSeccion(id as SeccionAdmin)}
            className={`w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors
              ${
                seccionActiva === id
                  ? 'bg-yellow-500 text-blue-900 font-semibold'
                  : 'text-blue-100 hover:bg-white/10'
              }`}
          >
            <Icon size={17} />
            {label}
          </button>
        ))}

        <p className="px-3 pt-6 pb-2 text-[11px] font-semibold uppercase tracking-wider text-blue-300">
          Próximamente
        </p>
        {ITEMS_FUTUROS.map(({ id, label, icon: Icon }) => (
          <div
            key={id}
            title="Módulo en desarrollo"
            className="w-full flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-blue-300/60 cursor-not-allowed"
          >
            <Icon size={17} />
            {label}
          </div>
        ))}
      </nav>

      <div className="border-t border-white/10 px-4 py-4">
        <p className="text-xs text-blue-200 truncate mb-2">{nombreUsuario}</p>
        <button
          onClick={onCerrarSesion}
          className="flex items-center gap-2 text-sm text-blue-100 hover:text-white transition-colors"
        >
          <LogOut size={15} />
          Cerrar sesión
        </button>
      </div>
    </aside>
  );
}
