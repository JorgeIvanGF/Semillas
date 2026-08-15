import { ShieldCheck, Users, Sprout, ArrowRight } from 'lucide-react';

interface LandingPageProps {
  onSelectAdmin: () => void;
  onSelectPadre: () => void;
}

export default function LandingPage({ onSelectAdmin, onSelectPadre }: LandingPageProps) {
  return (
    <div className="min-h-screen bg-white flex flex-col">
      {/* Encabezado */}
      <header className="border-b border-blue-900/10">
        <div className="mx-auto max-w-6xl px-6 py-5 flex items-center gap-3">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-900">
            <Sprout size={20} className="text-yellow-400" strokeWidth={2.2} />
          </div>
          <div>
            <p className="text-sm font-semibold tracking-tight text-blue-900 leading-none">
              Semillas del Saber
            </p>
            <p className="text-[11px] text-slate-500 leading-none mt-1">
              Gestión administrativa &amp; cartera
            </p>
          </div>
        </div>
      </header>

      {/* Hero */}
      <main className="flex-1">
        <section className="mx-auto max-w-6xl px-6 pt-16 pb-10 text-center">
          <span className="inline-block rounded-full bg-yellow-500/15 px-3 py-1 text-xs font-semibold text-yellow-700 mb-5">
            Año escolar 2026
          </span>
          <h1 className="text-4xl sm:text-5xl font-bold tracking-tight text-blue-900 text-balance">
            Un lugar donde cada semilla crece
          </h1>
          <p className="mt-4 text-slate-600 max-w-xl mx-auto">
            Ingresa según tu rol para consultar la información académica y financiera del colegio.
          </p>
        </section>

        {/* Tarjetas de acceso */}
        <section className="mx-auto max-w-4xl px-6 pb-20 grid gap-6 sm:grid-cols-2">
          <button
            onClick={onSelectAdmin}
            className="group text-left rounded-2xl border border-slate-200 p-7 bg-white shadow-sm
                       hover:border-blue-900 hover:shadow-md transition-all"
          >
            <div className="h-11 w-11 rounded-xl bg-blue-900 flex items-center justify-center mb-5">
              <ShieldCheck size={22} className="text-white" />
            </div>
            <h2 className="text-lg font-semibold text-blue-900">Acceso Administración</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Rectoría, coordinación y tesorería. Gestión de estudiantes, cobros y reportes.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-blue-900">
              Ingresar
              <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
            </span>
          </button>

          <button
            onClick={onSelectPadre}
            className="group text-left rounded-2xl border border-slate-200 p-7 bg-white shadow-sm
                       hover:border-yellow-500 hover:shadow-md transition-all"
          >
            <div className="h-11 w-11 rounded-xl bg-yellow-500 flex items-center justify-center mb-5">
              <Users size={22} className="text-blue-900" />
            </div>
            <h2 className="text-lg font-semibold text-blue-900">Acceso Padres</h2>
            <p className="mt-1.5 text-sm text-slate-500">
              Consulta el estado de cuenta, historial de pagos y materiales de tu hijo/a.
            </p>
            <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-yellow-700">
              Ingresar
              <ArrowRight size={15} className="group-hover:translate-x-0.5 transition-transform" />
            </span>
          </button>
        </section>
      </main>

      <footer className="border-t border-slate-100 py-5 text-center text-xs text-slate-400">
        © {new Date().getFullYear()} Semillas del Saber — Todos los derechos reservados
      </footer>
    </div>
  );
}
