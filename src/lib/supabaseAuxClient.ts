import { createClient } from '@supabase/supabase-js';

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL as string;
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string;

/**
 * Crea una instancia de Supabase que NO persiste sesión (no toca localStorage).
 *
 * ¿Para qué? `supabase.auth.signUp()` inicia sesión automáticamente como el
 * usuario recién creado. Si usáramos el cliente normal (`supabaseClient.ts`),
 * eso reemplazaría la sesión del admin que está logueado en el navegador.
 *
 * Al usar un cliente aparte con `persistSession: false`, el signUp del nuevo
 * acudiente ocurre "en el aire": crea la cuenta en auth.users (y su profile,
 * vía trigger) pero nunca escribe esa sesión en el almacenamiento del
 * navegador, así que el admin sigue logueado con su propia sesión intacta.
 *
 * Se crea una instancia nueva cada vez que se llama, para evitar cualquier
 * estado de sesión residual entre usos.
 */
export function crearClienteAuxiliar() {
  return createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
      // Llave distinta a la del cliente principal: evita el warning de
      // "Multiple GoTrueClient instances" en consola (inofensivo, pero
      // se puede evitar del todo así).
      storageKey: 'sb-semillas-aux-auth-token',
    },
  });
}
