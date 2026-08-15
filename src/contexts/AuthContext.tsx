import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../lib/supabaseClient';
import type { Perfil } from '../types';

interface AuthContextValue {
  session: Session | null;
  profile: Perfil | null;
  /** true mientras se verifica si ya existe una sesión guardada en el navegador */
  cargando: boolean;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [profile, setProfile] = useState<Perfil | null>(null);
  const [cargando, setCargando] = useState(true);

  async function cargarPerfil(userId: string) {
    const { data } = await supabase.from('profiles').select('*').eq('id', userId).maybeSingle();
    setProfile(data ?? null);
  }

  useEffect(() => {
    // 1. Al montar la app, revisa si el navegador ya tiene una sesión
    //    guardada (localStorage) de una visita anterior.
    supabase.auth.getSession().then(async ({ data }) => {
      setSession(data.session);
      if (data.session) await cargarPerfil(data.session.user.id);
      setCargando(false);
    });

    // 2. A partir de ahora, reacciona a cualquier cambio futuro: login,
    //    logout, o refresco automático del token. Esto es lo que hace que
    //    la UI cambie sola apenas alguien inicia o cierra sesión, sin
    //    necesidad de recargar la página.
    const { data: listener } = supabase.auth.onAuthStateChange(async (_event, newSession) => {
      setSession(newSession);
      if (newSession) {
        await cargarPerfil(newSession.user.id);
      } else {
        setProfile(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  const signOut = async () => {
    await supabase.auth.signOut();
    // onAuthStateChange se encarga de limpiar session/profile automáticamente
  };

  return (
    <AuthContext.Provider value={{ session, profile, cargando, signOut }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>');
  return ctx;
}
