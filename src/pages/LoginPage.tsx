import { useState, type FormEvent } from 'react';
import { Sprout, ArrowLeft } from 'lucide-react';
import { supabase } from '../lib/supabaseClient';

interface LoginPageProps {
  tipo: 'admin' | 'padre';
  onVolver: () => void;
  /** Mensaje que viene de App.tsx cuando el rol real no coincide con esta puerta de entrada */
  errorExterno?: string | null;
  /** Se llama justo al enviar el formulario, para que App.tsx limpie un error previo */
  onIntento?: () => void;
}

export default function LoginPage({ tipo, onVolver, errorExterno, onIntento }: LoginPageProps) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [cargando, setCargando] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);

  const titulo = tipo === 'admin' ? 'Acceso Administración' : 'Acceso Padres';
  const error = errorExterno ?? errorLocal;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setErrorLocal(null);
    onIntento?.();
    setCargando(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setCargando(false);

    if (error) {
      setErrorLocal('Correo o contraseña incorrectos.');
      return;
    }

    // No navegamos manualmente. App.tsx observa el cambio de sesión y,
    // si el rol real no coincide con esta puerta de entrada, cierra la
    // sesión y muestra un mensaje aquí mismo (prop errorExterno).
  };

  return (
    <div className="min-h-screen bg-white flex items-center justify-center px-6">
      <div className="w-full max-w-sm">
        <button
          onClick={onVolver}
          className="flex items-center gap-1.5 text-sm text-slate-500 hover:text-blue-900 mb-8"
        >
          <ArrowLeft size={15} />
          Volver
        </button>

        <div className="flex items-center gap-2.5 mb-8">
          <div className="h-10 w-10 rounded-xl bg-blue-900 flex items-center justify-center">
            <Sprout size={20} className="text-yellow-400" strokeWidth={2.2} />
          </div>
          <div>
            <p className="text-sm font-semibold text-blue-900 leading-none">Semillas del Saber</p>
            <p className="text-[11px] text-slate-500 leading-none mt-1">{titulo}</p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Correo electrónico</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-600 mb-1.5">Contraseña</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2.5 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none"
            />
          </div>

          {error && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</div>}

          <button
            type="submit"
            disabled={cargando}
            className="w-full rounded-lg bg-blue-900 py-2.5 text-sm font-medium text-white hover:bg-blue-800 disabled:opacity-60"
          >
            {cargando ? 'Ingresando...' : 'Ingresar'}
          </button>
        </form>
      </div>
    </div>
  );
}
