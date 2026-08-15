import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabaseClient';
import type { ConceptoCobro, Grado } from '../types';

/**
 * Carga los catálogos que casi no cambian (grados, conceptos de cobro)
 * una sola vez y los comparte entre todas las secciones del admin.
 */
export function useCatalogos() {
  const [grados, setGrados] = useState<Grado[]>([]);
  const [conceptos, setConceptos] = useState<ConceptoCobro[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let activo = true;

    async function cargar() {
      setCargando(true);
      const [gradosRes, conceptosRes] = await Promise.all([
        supabase.from('grados').select('*').order('orden'),
        supabase.from('conceptos_cobro').select('*').eq('activo', true).order('nombre'),
      ]);

      if (!activo) return;

      if (gradosRes.error || conceptosRes.error) {
        setError(gradosRes.error?.message ?? conceptosRes.error?.message ?? 'Error desconocido');
      } else {
        setGrados(gradosRes.data ?? []);
        setConceptos(conceptosRes.data ?? []);
      }
      setCargando(false);
    }

    cargar();
    return () => {
      activo = false;
    };
  }, []);

  return { grados, conceptos, cargando, error };
}
