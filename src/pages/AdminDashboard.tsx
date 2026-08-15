import { useState } from 'react';
import AdminSidebar, { type SeccionAdmin } from '../components/admin/AdminSidebar';
import ResumenSection from './admin/ResumenSection';
import EstudiantesSection from './admin/EstudiantesSection';
import CarteraSection from './admin/CarteraSection';
import MaterialesSection from './admin/MaterialesSection';
import PreciosSection from './admin/PreciosSection';
import FichaCarteraSection from './admin/FichaCarteraSection';
import ConsolidadoIngresosSection from './admin/ConsolidadoIngresosSection';
import { useCatalogos } from '../hooks/useCatalogos';
import { useAuth } from '../contexts/AuthContext';

export default function AdminDashboard() {
  const [seccionActiva, setSeccionActiva] = useState<SeccionAdmin>('dashboard');
  const { grados, conceptos, cargando, error } = useCatalogos();
  const { profile, signOut } = useAuth();

  return (
    <div className="flex min-h-screen bg-slate-50">
      <AdminSidebar
        seccionActiva={seccionActiva}
        onCambiarSeccion={setSeccionActiva}
        onCerrarSesion={signOut}
        nombreUsuario={profile?.nombre_completo ?? 'Administración'}
      />

      <main className="flex-1 px-8 py-8">
        {cargando ? (
          <p className="text-sm text-slate-400">Cargando catálogos...</p>
        ) : error ? (
          <div className="rounded-xl bg-red-50 text-red-700 px-4 py-3 text-sm">
            Error cargando datos base (grados / conceptos): {error}
          </div>
        ) : (
          <>
            {seccionActiva === 'dashboard' && <ResumenSection grados={grados} conceptos={conceptos} />}
            {seccionActiva === 'estudiantes' && <EstudiantesSection grados={grados} conceptos={conceptos} />}
            {seccionActiva === 'cartera' && <CarteraSection grados={grados} />}
            {seccionActiva === 'materiales' && <MaterialesSection grados={grados} />}
            {seccionActiva === 'precios' && <PreciosSection conceptos={conceptos} />}
            {seccionActiva === 'ficha_cartera' && <FichaCarteraSection grados={grados} />}
            {seccionActiva === 'consolidado' && <ConsolidadoIngresosSection />}
          </>
        )}
      </main>
    </div>
  );
}
