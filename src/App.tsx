import { useEffect, useState } from 'react';
import LandingPage from './pages/LandingPage';
import LoginPage from './pages/LoginPage';
import AdminDashboard from './pages/AdminDashboard';
import ParentPortal from './pages/ParentPortal';
import { useAuth } from './contexts/AuthContext';

type VistaPublica = 'landing' | 'login_admin' | 'login_padre';

// =====================================================================
// Enrutador. Además de decidir qué panel mostrar según el rol real en
// `profiles`, valida que ese rol coincida con la puerta de entrada que
// la persona usó (login_admin vs login_padre). Si alguien con cuenta de
// acudiente intenta entrar por Administración (o viceversa), se cierra
// la sesión de inmediato y se muestra un mensaje claro en el propio
// formulario, en vez de redirigirlo en silencio al panel correcto.
// =====================================================================

export default function App() {
  const { session, profile, cargando, signOut } = useAuth();
  const [vistaPublica, setVistaPublica] = useState<VistaPublica>('landing');
  const [errorAcceso, setErrorAcceso] = useState<string | null>(null);

  const tipoEsperado = vistaPublica === 'login_admin' ? 'admin' : vistaPublica === 'login_padre' ? 'padre' : null;
  const hayDiscrepancia = Boolean(tipoEsperado && profile && profile.role !== tipoEsperado);

  useEffect(() => {
    if (!hayDiscrepancia || !profile) return;
    signOut();
    setErrorAcceso(
      profile.role === 'admin'
        ? 'Esta cuenta es de Administración. Usa el acceso de Administración, no el de Padres.'
        : 'Esta cuenta es de un acudiente. Usa el acceso de Padres, no el de Administración.'
    );
  }, [hayDiscrepancia, profile, signOut]);

  if (cargando) {
    return (
      <div className="min-h-screen flex items-center justify-center text-sm text-slate-400">
        Cargando...
      </div>
    );
  }

  if (session && profile?.role === 'admin' && !hayDiscrepancia) return <AdminDashboard />;
  if (session && profile?.role === 'padre' && !hayDiscrepancia) return <ParentPortal />;

  // Sesión válida pero sin profile asociado (caso raro: el trigger de
  // creación de perfil no corrió, o el registro fue borrado a mano).
  if (session && !profile && !hayDiscrepancia) {
    return (
      <div className="min-h-screen flex items-center justify-center px-6 text-center">
        <p className="text-sm text-slate-600 max-w-sm">
          Tu cuenta no tiene un perfil asociado en el colegio. Contacta a administración
          para que revisen tu usuario.
        </p>
      </div>
    );
  }

  if (vistaPublica === 'login_admin') {
    return (
      <LoginPage
        tipo="admin"
        errorExterno={errorAcceso}
        onIntento={() => setErrorAcceso(null)}
        onVolver={() => {
          setErrorAcceso(null);
          setVistaPublica('landing');
        }}
      />
    );
  }
  if (vistaPublica === 'login_padre') {
    return (
      <LoginPage
        tipo="padre"
        errorExterno={errorAcceso}
        onIntento={() => setErrorAcceso(null)}
        onVolver={() => {
          setErrorAcceso(null);
          setVistaPublica('landing');
        }}
      />
    );
  }

  return (
    <LandingPage
      onSelectAdmin={() => {
        setErrorAcceso(null);
        setVistaPublica('login_admin');
      }}
      onSelectPadre={() => {
        setErrorAcceso(null);
        setVistaPublica('login_padre');
      }}
    />
  );
}
