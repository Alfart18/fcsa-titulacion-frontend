// Archivo: lib/docentes-utils.ts

export const CONDICIONES_DOCENTE = [
  'Ordinario',
  'Contratado',
  'Jefe de práctica',
] as const;

export type CondicionDocente = (typeof CONDICIONES_DOCENTE)[number];

export const PREFIJOS_GRADO = [
  'Dr.',
  'Dra.',
  'Mg.',
  'Mtro.',
  'Mtra.',
  'M.C.',
  'C.D.',
  'Lic.',
  'Blgo.',
] as const;

export const GRADOS_ACADEMICOS_LEGIBLES = [
  'Doctorado',
  'Maestría',
  'Médico Cirujano',
  'Cirujano Dentista',
  'Lic. en Enfermería',
  'Lic. en Obstetricia',
  'Psicólogo',
  'Tecnólogo Médico',
  'Biólogo',
] as const;

export const PRIORIDAD_CONDICION: Record<string, number> = {
  Ordinario: 0,
  Contratado: 1,
  'Jefe de práctica': 2,
};

export function sugerirGradoPorPrefijo(
  prefijo: string,
  escuelaNombre?: string,
): string {
  switch (prefijo) {
    case 'Dr.':
    case 'Dra.':
      return 'Doctorado';
    case 'Mg.':
    case 'Mtro.':
    case 'Mtra.':
      return 'Maestría';
    case 'M.C.':
      return 'Médico Cirujano';
    case 'C.D.':
      return 'Cirujano Dentista';
    case 'Blgo.':
      return 'Biólogo';
    case 'Lic.': {
      const esc = (escuelaNombre || '')
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .toLowerCase();
      if (esc.includes('enfermer')) return 'Lic. en Enfermería';
      if (esc.includes('obstetric')) return 'Lic. en Obstetricia';
      if (esc.includes('psicolog')) return 'Psicólogo';
      if (esc.includes('tecnolog')) return 'Tecnólogo Médico';
      return 'Lic. en Enfermería';
    }
    default:
      return '';
  }
}

export function normalizarTextoBusqueda(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function coincideBusquedaTokens(
  textoObjetivo: string,
  consulta: string,
): boolean {
  const tokens = normalizarTextoBusqueda(consulta).split(' ').filter(Boolean);
  if (tokens.length === 0) return true;
  const objetivo = normalizarTextoBusqueda(textoObjetivo);
  return tokens.every((token) => objetivo.includes(token));
}

export function camposFaltantesDocente(doc: {
  prefijoGrado?: string | null;
  gradoAcademico?: string | null;
  correo?: string | null;
}): string[] {
  const faltantes: string[] = [];
  if (!doc.prefijoGrado?.trim()) faltantes.push('Prefijo de grado');
  if (!doc.gradoAcademico?.trim()) faltantes.push('Grado académico');
  if (!doc.correo?.trim()) faltantes.push('Correo institucional');
  return faltantes;
}

export function esDocenteDatosCompletos(doc: {
  prefijoGrado?: string | null;
  gradoAcademico?: string | null;
  correo?: string | null;
}): boolean {
  return camposFaltantesDocente(doc).length === 0;
}

export function formatearNombreConPrefijo(
  prefijoGrado: string | null | undefined,
  nombreCompleto: string,
): string {
  const prefijo = (prefijoGrado || '').trim();
  return prefijo ? `${prefijo} ${nombreCompleto}`.trim() : nombreCompleto.trim();
}

export function claseBadgeCondicion(condicion: string | null | undefined): string {
  if (condicion === 'Ordinario') {
    return 'bg-[#E0F2FE] text-[#0B4A7D] border border-[#BAE6FD]';
  }
  if (condicion === 'Contratado') {
    return 'bg-emerald-50 text-emerald-700 border border-emerald-200';
  }
  return 'bg-slate-100 text-slate-600 border border-slate-200';
}

export function esCorreoInstitucionalUac(correo: string): boolean {
  return /^[^\s@]+@uandina\.edu\.pe$/i.test(correo.trim());
}
