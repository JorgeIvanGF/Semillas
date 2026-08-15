import { useEffect, useState } from 'react';
import { X, Search, CheckCircle2, Copy, KeyRound, Camera } from 'lucide-react';
import { supabase } from '../../lib/supabaseClient';
import { crearClienteAuxiliar } from '../../lib/supabaseAuxClient';
import { generarPasswordTemporal } from '../../lib/passwords';
import type { ConceptoCobro, Grado, Jornada, Perfil, TipoSangre } from '../../types';

interface NuevoEstudianteModalProps {
  grados: Grado[];
  conceptos: ConceptoCobro[];
  onClose: () => void;
  onGuardado: () => void;
}

type EstadoBusqueda = 'sin_buscar' | 'buscando' | 'encontrado' | 'no_encontrado';
type TipoAcudiente = 'padre' | 'madre' | 'otro';

const TIPOS_SANGRE: TipoSangre[] = ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];
const JORNADAS: Jornada[] = ['Mañana', 'Tarde', 'Completa'];

const inputClass =
  'w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-900 focus:ring-1 focus:ring-blue-900 outline-none';
const labelClass = 'block text-xs font-medium text-slate-600 mb-1.5';
const seccionTituloClass = 'text-[11px] font-semibold uppercase tracking-wide text-slate-400 mb-2';

const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function emailValido(email: string): boolean {
  return REGEX_EMAIL.test(email.trim());
}

export default function NuevoEstudianteModal({ grados, conceptos, onClose, onGuardado }: NuevoEstudianteModalProps) {
  // --- Datos personales ---
  const [nombres, setNombres] = useState('');
  const [apellidos, setApellidos] = useState('');
  const [fechaNacimiento, setFechaNacimiento] = useState('');
  const [lugarNacimiento, setLugarNacimiento] = useState('');
  const [gradoId, setGradoId] = useState(grados[0]?.id ?? '');
  const [jornada, setJornada] = useState<Jornada>('Mañana');
  const [foto, setFoto] = useState<File | null>(null);
  const [fotoPreview, setFotoPreview] = useState<string | null>(null);

  // --- Salud ---
  const [eps, setEps] = useState('');
  const [tipoSangre, setTipoSangre] = useState<TipoSangre | ''>('');
  const [alergias, setAlergias] = useState('');
  const [diagnostico, setDiagnostico] = useState('');
  const [conQuienConvive, setConQuienConvive] = useState('');

  // --- Familia ---
  const [padreNombre, setPadreNombre] = useState('');
  const [padreTelefono, setPadreTelefono] = useState('');
  const [padreEmail, setPadreEmail] = useState('');
  const [padreDireccion, setPadreDireccion] = useState('');

  const [madreNombre, setMadreNombre] = useState('');
  const [madreTelefono, setMadreTelefono] = useState('');
  const [madreEmail, setMadreEmail] = useState('');
  const [madreDireccion, setMadreDireccion] = useState('');

  // --- Acudiente ---
  const [tipoAcudiente, setTipoAcudiente] = useState<TipoAcudiente>('padre');
  const [otroNombre, setOtroNombre] = useState('');
  const [otroTelefono, setOtroTelefono] = useState('');
  const [otroEmail, setOtroEmail] = useState('');
  const [otroDireccion, setOtroDireccion] = useState('');
  const [otroRelacion, setOtroRelacion] = useState('');
  const [passwordTemporal, setPasswordTemporal] = useState(generarPasswordTemporal());

  const [estadoBusqueda, setEstadoBusqueda] = useState<EstadoBusqueda>('sin_buscar');
  const [acudienteExistente, setAcudienteExistente] = useState<Perfil | null>(null);

  const [guardando, setGuardando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [resultado, setResultado] = useState<{ email: string; password: string } | null>(null);

  // Datos efectivos del acudiente, según de dónde vengan (padre / madre / otro)
  const acudienteEmail = tipoAcudiente === 'padre' ? padreEmail : tipoAcudiente === 'madre' ? madreEmail : otroEmail;
  const acudienteNombre =
    tipoAcudiente === 'padre' ? padreNombre : tipoAcudiente === 'madre' ? madreNombre : otroNombre;
  const acudienteTelefono =
    tipoAcudiente === 'padre' ? padreTelefono : tipoAcudiente === 'madre' ? madreTelefono : otroTelefono;
  const acudienteDireccion =
    tipoAcudiente === 'padre' ? padreDireccion : tipoAcudiente === 'madre' ? madreDireccion : otroDireccion;
  const relacionAcudiente = tipoAcudiente === 'padre' ? 'Padre' : tipoAcudiente === 'madre' ? 'Madre' : otroRelacion;

  // Si cambia el email efectivo del acudiente, hay que volver a verificar
  useEffect(() => {
    setEstadoBusqueda('sin_buscar');
    setAcudienteExistente(null);
  }, [acudienteEmail]);

  const buscarAcudiente = async () => {
    if (!acudienteEmail.trim()) return;
    if (!emailValido(acudienteEmail)) {
      setErrorMsg(`El email no parece válido: "${acudienteEmail.trim()}". Revisa el formato (nombre@dominio.com).`);
      return;
    }
    setEstadoBusqueda('buscando');
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('email', acudienteEmail.trim().toLowerCase())
      .eq('role', 'padre')
      .maybeSingle();

    if (error) {
      setErrorMsg(error.message);
      setEstadoBusqueda('sin_buscar');
      return;
    }

    if (data) {
      setAcudienteExistente(data);
      setEstadoBusqueda('encontrado');
    } else {
      setEstadoBusqueda('no_encontrado');
    }
  };

  const handleGuardar = async () => {
    setErrorMsg(null);

    if (!nombres.trim() || !apellidos.trim() || !gradoId) {
      setErrorMsg('Completa nombres, apellidos y grado del estudiante.');
      return;
    }
    if (!acudienteEmail.trim()) {
      setErrorMsg('Falta el email del acudiente (revisa la sección Acudiente).');
      return;
    }
    if (!emailValido(acudienteEmail)) {
      setErrorMsg(
        `El email del acudiente no parece válido: "${acudienteEmail.trim()}". Revisa que tenga el formato nombre@dominio.com, sin espacios.`
      );
      return;
    }
    if (padreEmail.trim() && !emailValido(padreEmail)) {
      setErrorMsg(`El email del padre no parece válido: "${padreEmail.trim()}".`);
      return;
    }
    if (madreEmail.trim() && !emailValido(madreEmail)) {
      setErrorMsg(`El email de la madre no parece válido: "${madreEmail.trim()}".`);
      return;
    }
    if (tipoAcudiente === 'otro' && (!otroNombre.trim() || !otroRelacion.trim())) {
      setErrorMsg('Completa el nombre y la relación del acudiente.');
      return;
    }
    if (estadoBusqueda === 'sin_buscar' || estadoBusqueda === 'buscando') {
      setErrorMsg('Verifica primero si el acudiente ya existe (botón "Verificar").');
      return;
    }

    setGuardando(true);
    try {
      let acudienteId: string;

      if (estadoBusqueda === 'encontrado' && acudienteExistente) {
        // Hermano/a, o el mismo acudiente ya registrado: solo se vincula.
        acudienteId = acudienteExistente.id;
      } else {
        // Acudiente nuevo: cliente auxiliar para no romper la sesión del admin.
        const aux = crearClienteAuxiliar();
        const { data: signUpData, error: signUpError } = await aux.auth.signUp({
          email: acudienteEmail.trim().toLowerCase(),
          password: passwordTemporal,
          options: {
            data: { role: 'padre', nombre_completo: acudienteNombre.trim() },
          },
        });

        if (signUpError) {
          setErrorMsg(`No se pudo crear la cuenta del acudiente: ${signUpError.message}`);
          setGuardando(false);
          return;
        }
        if (!signUpData.user) {
          setErrorMsg('No se pudo crear la cuenta del acudiente (respuesta vacía).');
          setGuardando(false);
          return;
        }

        acudienteId = signUpData.user.id;

        // Completa teléfono/dirección del profile (el trigger ya creó nombre+rol)
        await supabase
          .from('profiles')
          .update({
            telefono: acudienteTelefono.trim() || null,
            direccion: acudienteDireccion.trim() || null,
          })
          .eq('id', acudienteId);
      }

      const { data: nuevoEstudiante, error: estudianteError } = await supabase
        .from('estudiantes')
        .insert({
          nombres: nombres.trim(),
          apellidos: apellidos.trim(),
          fecha_nacimiento: fechaNacimiento || null,
          lugar_nacimiento: lugarNacimiento.trim() || null,
          grado_id: gradoId,
          jornada,
          acudiente_id: acudienteId,
          activo: true,

          eps: eps.trim() || null,
          tipo_sangre: tipoSangre || null,
          alergias: alergias.trim() || null,
          diagnostico: diagnostico.trim() || null,
          con_quien_convive: conQuienConvive.trim() || null,

          padre_nombre: padreNombre.trim() || null,
          padre_telefono: padreTelefono.trim() || null,
          padre_email: padreEmail.trim() || null,
          padre_direccion: padreDireccion.trim() || null,
          madre_nombre: madreNombre.trim() || null,
          madre_telefono: madreTelefono.trim() || null,
          madre_email: madreEmail.trim() || null,
          madre_direccion: madreDireccion.trim() || null,
          relacion_acudiente: relacionAcudiente.trim() || null,
        })
        .select()
        .single();

      if (estudianteError || !nuevoEstudiante) {
        setErrorMsg(`El acudiente se creó, pero el estudiante falló: ${estudianteError?.message ?? 'error desconocido'}`);
        setGuardando(false);
        return;
      }

      // Jornada Completa incluye el Restaurante Escolar automáticamente.
      if (jornada === 'Completa') {
        const restaurante = conceptos.find((c) => c.nombre === 'Restaurante Escolar');
        if (restaurante) {
          await supabase.from('servicios_estudiante').insert({
            estudiante_id: nuevoEstudiante.id,
            concepto_id: restaurante.id,
            activo: true,
          });
        }
      }

      // Sube la foto (si se seleccionó una) usando el id ya asignado al
      // estudiante como ruta, y guarda la URL pública en el registro.
      if (foto) {
        const extension = foto.name.split('.').pop() ?? 'jpg';
        const ruta = `${nuevoEstudiante.id}/foto.${extension}`;
        const { error: subidaError } = await supabase.storage
          .from('estudiantes-fotos')
          .upload(ruta, foto, { upsert: true });

        if (subidaError) {
          setErrorMsg(`El estudiante se creó, pero la foto no se pudo subir: ${subidaError.message}`);
        } else {
          const { data: publicUrlData } = supabase.storage.from('estudiantes-fotos').getPublicUrl(ruta);
          await supabase
            .from('estudiantes')
            .update({ foto_url: publicUrlData.publicUrl })
            .eq('id', nuevoEstudiante.id);
        }
      }

      if (estadoBusqueda === 'no_encontrado') {
        setResultado({ email: acudienteEmail.trim(), password: passwordTemporal });
      } else {
        onGuardado();
        onClose();
      }
    } finally {
      setGuardando(false);
    }
  };

  const copiarCredenciales = () => {
    if (!resultado) return;
    navigator.clipboard.writeText(
      `Colegio Semillas del Saber\nUsuario: ${resultado.email}\nContraseña temporal: ${resultado.password}\n\nIngresa en el Portal de Padres y te recomendamos cambiar tu contraseña.`
    );
  };

  // --- Pantalla final: credenciales para compartir con el acudiente nuevo ---
  if (resultado) {
    return (
      <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
        <div className="w-full max-w-md rounded-2xl bg-white shadow-xl">
          <div className="px-6 py-5 text-center border-b border-slate-100">
            <div className="mx-auto h-11 w-11 rounded-full bg-emerald-50 flex items-center justify-center mb-3">
              <CheckCircle2 size={22} className="text-emerald-600" />
            </div>
            <h3 className="font-semibold text-blue-900">Estudiante y acudiente creados</h3>
            <p className="text-xs text-slate-500 mt-1">
              Comparte estas credenciales con el acudiente de forma segura
            </p>
          </div>

          <div className="px-6 py-5">
            <div className="rounded-xl bg-slate-50 px-4 py-3 space-y-2 mb-4">
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Usuario</span>
                <span className="font-medium text-blue-900">{resultado.email}</span>
              </div>
              <div className="flex items-center justify-between text-sm">
                <span className="text-slate-500">Contraseña temporal</span>
                <span className="font-mono font-medium text-blue-900">{resultado.password}</span>
              </div>
            </div>
            <button
              onClick={copiarCredenciales}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-slate-300 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
            >
              <Copy size={14} />
              Copiar credenciales
            </button>
          </div>

          <div className="px-6 py-4 border-t border-slate-100">
            <button
              onClick={() => {
                onGuardado();
                onClose();
              }}
              className="w-full rounded-lg bg-blue-900 py-2.5 text-sm font-medium text-white hover:bg-blue-800"
            >
              Listo
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
      <div className="w-full max-w-2xl rounded-2xl bg-white shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-100 sticky top-0 bg-white z-10">
          <h3 className="font-semibold text-blue-900">Nuevo estudiante</h3>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-600">
            <X size={20} />
          </button>
        </div>

        <div className="px-6 py-5 space-y-7">
          {/* Datos personales */}
          <div>
            <p className={seccionTituloClass}>Datos personales</p>

            <div className="flex items-center gap-4 mb-4">
              <div className="h-16 w-16 rounded-full bg-slate-100 flex items-center justify-center overflow-hidden shrink-0">
                {fotoPreview ? (
                  <img src={fotoPreview} alt="Vista previa" className="h-full w-full object-cover" />
                ) : (
                  <Camera size={20} className="text-slate-300" />
                )}
              </div>
              <div>
                <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50 cursor-pointer">
                  <Camera size={13} />
                  {foto ? 'Cambiar foto' : 'Subir foto'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const archivo = e.target.files?.[0] ?? null;
                      setFoto(archivo);
                      setFotoPreview(archivo ? URL.createObjectURL(archivo) : null);
                    }}
                  />
                </label>
                <p className="text-[11px] text-slate-400 mt-1">Opcional</p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className={labelClass}>Nombre(s)</label>
                <input value={nombres} onChange={(e) => setNombres(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Apellidos</label>
                <input value={apellidos} onChange={(e) => setApellidos(e.target.value)} className={inputClass} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className={labelClass}>Fecha de nacimiento</label>
                <input
                  type="date"
                  value={fechaNacimiento}
                  onChange={(e) => setFechaNacimiento(e.target.value)}
                  className={inputClass}
                />
              </div>
              <div>
                <label className={labelClass}>Lugar de nacimiento</label>
                <input
                  value={lugarNacimiento}
                  onChange={(e) => setLugarNacimiento(e.target.value)}
                  placeholder="Ciudad, país"
                  className={inputClass}
                />
              </div>
            </div>
            <div>
              <label className={labelClass}>Grado</label>
              <select value={gradoId} onChange={(e) => setGradoId(e.target.value)} className={inputClass}>
                {grados.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div className="mt-3">
              <label className={labelClass}>Jornada</label>
              <div className="flex gap-2">
                {JORNADAS.map((j) => (
                  <button
                    key={j}
                    onClick={() => setJornada(j)}
                    className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium transition-colors ${
                      jornada === j
                        ? 'border-blue-900 bg-blue-900 text-white'
                        : 'border-slate-200 text-slate-600 hover:border-slate-300'
                    }`}
                  >
                    {j}
                  </button>
                ))}
              </div>
              {jornada === 'Completa' && (
                <p className="text-[11px] text-yellow-700 bg-yellow-50 rounded-lg px-3 py-1.5 mt-2">
                  La Jornada Completa incluye el Restaurante Escolar automáticamente.
                </p>
              )}
            </div>
          </div>

          {/* Salud */}
          <div>
            <p className={seccionTituloClass}>Salud</p>
            <div className="grid grid-cols-2 gap-3 mb-3">
              <div>
                <label className={labelClass}>EPS</label>
                <input value={eps} onChange={(e) => setEps(e.target.value)} className={inputClass} />
              </div>
              <div>
                <label className={labelClass}>Tipo de sangre</label>
                <select
                  value={tipoSangre}
                  onChange={(e) => setTipoSangre(e.target.value as TipoSangre | '')}
                  className={inputClass}
                >
                  <option value="">Sin definir</option>
                  {TIPOS_SANGRE.map((t) => (
                    <option key={t} value={t}>
                      {t}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="mb-3">
              <label className={labelClass}>Alergias</label>
              <input
                value={alergias}
                onChange={(e) => setAlergias(e.target.value)}
                placeholder="Ninguna, o especifica"
                className={inputClass}
              />
            </div>
            <div className="mb-3">
              <label className={labelClass}>¿Presenta alguna enfermedad o diagnóstico?</label>
              <textarea
                value={diagnostico}
                onChange={(e) => setDiagnostico(e.target.value)}
                rows={2}
                className={inputClass}
              />
            </div>
            <div>
              <label className={labelClass}>¿Con quién convive?</label>
              <input
                value={conQuienConvive}
                onChange={(e) => setConQuienConvive(e.target.value)}
                placeholder="Ej: Ambos padres, solo madre, abuelos..."
                className={inputClass}
              />
            </div>
          </div>

          {/* Familia */}
          <div>
            <p className={seccionTituloClass}>Datos del padre</p>
            <div className="grid grid-cols-2 gap-3 mb-2">
              <input
                value={padreNombre}
                onChange={(e) => setPadreNombre(e.target.value)}
                placeholder="Nombres y apellidos"
                className={inputClass}
              />
              <input
                value={padreTelefono}
                onChange={(e) => setPadreTelefono(e.target.value)}
                placeholder="Teléfono"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="email"
                value={padreEmail}
                onChange={(e) => setPadreEmail(e.target.value)}
                placeholder="Email"
                className={inputClass}
              />
              <input
                value={padreDireccion}
                onChange={(e) => setPadreDireccion(e.target.value)}
                placeholder="Dirección de residencia"
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <p className={seccionTituloClass}>Datos de la madre</p>
            <div className="grid grid-cols-2 gap-3 mb-2">
              <input
                value={madreNombre}
                onChange={(e) => setMadreNombre(e.target.value)}
                placeholder="Nombres y apellidos"
                className={inputClass}
              />
              <input
                value={madreTelefono}
                onChange={(e) => setMadreTelefono(e.target.value)}
                placeholder="Teléfono"
                className={inputClass}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <input
                type="email"
                value={madreEmail}
                onChange={(e) => setMadreEmail(e.target.value)}
                placeholder="Email"
                className={inputClass}
              />
              <input
                value={madreDireccion}
                onChange={(e) => setMadreDireccion(e.target.value)}
                placeholder="Dirección de residencia"
                className={inputClass}
              />
            </div>
          </div>

          {/* Acudiente */}
          <div>
            <p className={seccionTituloClass}>Acudiente (accede al Portal de Padres)</p>

            <div className="flex gap-2 mb-4">
              {(['padre', 'madre', 'otro'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTipoAcudiente(t)}
                  className={`flex-1 rounded-lg border px-3 py-2 text-sm font-medium capitalize transition-colors ${
                    tipoAcudiente === t
                      ? 'border-blue-900 bg-blue-900 text-white'
                      : 'border-slate-200 text-slate-600 hover:border-slate-300'
                  }`}
                >
                  {t === 'otro' ? 'Otro acudiente' : t}
                </button>
              ))}
            </div>

            {tipoAcudiente === 'otro' && (
              <div className="space-y-3 mb-4">
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Nombres y apellidos</label>
                    <input value={otroNombre} onChange={(e) => setOtroNombre(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Relación con el estudiante</label>
                    <input
                      value={otroRelacion}
                      onChange={(e) => setOtroRelacion(e.target.value)}
                      placeholder="Ej: Abuela, tío..."
                      className={inputClass}
                    />
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className={labelClass}>Teléfono</label>
                    <input value={otroTelefono} onChange={(e) => setOtroTelefono(e.target.value)} className={inputClass} />
                  </div>
                  <div>
                    <label className={labelClass}>Dirección de residencia</label>
                    <input value={otroDireccion} onChange={(e) => setOtroDireccion(e.target.value)} className={inputClass} />
                  </div>
                </div>
                <div>
                  <label className={labelClass}>Email (será su usuario de acceso)</label>
                  <input
                    type="email"
                    value={otroEmail}
                    onChange={(e) => setOtroEmail(e.target.value)}
                    className={inputClass}
                  />
                </div>
              </div>
            )}

            {tipoAcudiente !== 'otro' && (
              <p className="text-xs text-slate-500 mb-3">
                Se usarán los datos de{' '}
                <strong>{tipoAcudiente === 'padre' ? 'el padre' : 'la madre'}</strong> capturados arriba
                (email: <strong>{acudienteEmail || '— falta completar arriba —'}</strong>).
              </p>
            )}

            <div className="flex gap-2 mb-3">
              <button
                onClick={buscarAcudiente}
                disabled={!acudienteEmail.trim() || estadoBusqueda === 'buscando'}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-2 text-xs font-medium text-slate-600 hover:bg-slate-50 disabled:opacity-50"
              >
                <Search size={13} />
                Verificar si ya existe
              </button>
            </div>

            {estadoBusqueda === 'buscando' && <p className="text-xs text-slate-400 mb-3">Buscando...</p>}

            {estadoBusqueda === 'encontrado' && acudienteExistente && (
              <div className="rounded-lg bg-emerald-50 px-3 py-2.5 text-sm text-emerald-800 mb-3 flex items-start gap-2">
                <CheckCircle2 size={16} className="shrink-0 mt-0.5" />
                <span>
                  Ya existe una cuenta para <strong>{acudienteExistente.nombre_completo}</strong>. Este
                  estudiante quedará vinculado a esa cuenta (caso de hermanos).
                </span>
              </div>
            )}

            {estadoBusqueda === 'no_encontrado' && (
              <div className="rounded-lg bg-slate-50 px-3 py-2.5 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <KeyRound size={14} className="text-slate-400" />
                  <span className="text-xs text-slate-500">Se creará cuenta nueva. Contraseña temporal:</span>
                  <span className="font-mono text-sm text-blue-900">{passwordTemporal}</span>
                </div>
                <button
                  onClick={() => setPasswordTemporal(generarPasswordTemporal())}
                  className="text-xs font-medium text-blue-900 hover:underline"
                >
                  Regenerar
                </button>
              </div>
            )}
          </div>

          {errorMsg && <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{errorMsg}</div>}
        </div>

        <div className="flex gap-3 px-6 py-4 border-t border-slate-100 sticky bottom-0 bg-white">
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
            {guardando ? 'Guardando...' : 'Registrar estudiante'}
          </button>
        </div>
      </div>
    </div>
  );
}
