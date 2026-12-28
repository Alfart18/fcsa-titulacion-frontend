// Archivo: lib/docentes-utils.ts

export const CONDICIONES_DOCENTE = [
  'Ordinario',
  'Contratado',
  'Jefe de práctica',
] as const;

export type CondicionDocente = (typeof CONDICIONES_DOCENTE)[number];

export interface OpcionGradoUnificado {
  clave: string;
  etiqueta: string;
  prefijoGrado: string;
  gradoAcademico: string;
  grupo: 'Posgrado' | 'Título profesional';
}

export const OPCIONES_GRADO_UNIFICADO: readonly OpcionGradoUnificado[] = [
  {
    clave: 'Dr.|Doctorado',
    etiqueta: 'Doctor (Dr.)',
    prefijoGrado: 'Dr.',
    gradoAcademico: 'Doctorado',
    grupo: 'Posgrado',
  },
  {
    clave: 'Dra.|Doctorado',
    etiqueta: 'Doctora (Dra.)',
    prefijoGrado: 'Dra.',
    gradoAcademico: 'Doctorado',
    grupo: 'Posgrado',
  },
  {
    clave: 'Mg.|Maestría',
    etiqueta: 'Magíster (Mg.)',
    prefijoGrado: 'Mg.',
    gradoAcademico: 'Maestría',
    grupo: 'Posgrado',
  },
  {
    clave: 'Mtro.|Maestría',
    etiqueta: 'Maestro (Mtro.)',
    prefijoGrado: 'Mtro.',
    gradoAcademico: 'Maestría',
    grupo: 'Posgrado',
  },
  {
    clave: 'Mtra.|Maestría',
    etiqueta: 'Maestra (Mtra.)',
    prefijoGrado: 'Mtra.',
    gradoAcademico: 'Maestría',
    grupo: 'Posgrado',
  },
  {
    clave: 'M.C.|Médico Cirujano',
    etiqueta: 'Médico Cirujano (M.C.)',
    prefijoGrado: 'M.C.',
    gradoAcademico: 'Médico Cirujano',
    grupo: 'Título profesional',
  },
  {
    clave: 'C.D.|Cirujano Dentista',
    etiqueta: 'Cirujano Dentista (C.D.)',
    prefijoGrado: 'C.D.',
    gradoAcademico: 'Cirujano Dentista',
    grupo: 'Título profesional',
  },
  {
    clave: 'Ps.|Psicólogo',
    etiqueta: 'Psicólogo (Ps.)',
    prefijoGrado: 'Ps.',
    gradoAcademico: 'Psicólogo',
    grupo: 'Título profesional',
  },
  {
    clave: 'Lic.|Lic. en Enfermería',
    etiqueta: 'Lic. en Enfermería (Lic.)',
    prefijoGrado: 'Lic.',
    gradoAcademico: 'Lic. en Enfermería',
    grupo: 'Título profesional',
  },
  {
    clave: 'Lic.|Lic. en Obstetricia',
    etiqueta: 'Lic. en Obstetricia (Lic.)',
    prefijoGrado: 'Lic.',
    gradoAcademico: 'Lic. en Obstetricia',
    grupo: 'Título profesional',
  },
  {
    clave: 'Lic.|Tecnólogo Médico',
    etiqueta: 'Tecnólogo Médico (Lic.)',
    prefijoGrado: 'Lic.',
    gradoAcademico: 'Tecnólogo Médico',
    grupo: 'Título profesional',
  },
  {
    clave: 'Blgo.|Biólogo',
    etiqueta: 'Biólogo (Blgo.)',
    prefijoGrado: 'Blgo.',
    gradoAcademico: 'Biólogo',
    grupo: 'Título profesional',
  },
];

export const PRIORIDAD_CONDICION: Record<string, number> = {
  Ordinario: 0,
  Contratado: 1,
  'Jefe de práctica': 2,
};

export function normalizarTextoBusqueda(valor: string): string {
  return valor
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

export function prioridadGradoAcademico(
  gradoAcademico?: string | null,
  prefijoGrado?: string | null,
): number {
  const g = normalizarTextoBusqueda(gradoAcademico ?? '');
  const p = normalizarTextoBusqueda(prefijoGrado ?? '');
  if (g.includes('doctor') || p === 'dr.' || p === 'dra.' || p === 'dr' || p === 'dra') {
    return 0;
  }
  if (
    g.includes('maestr') ||
    g.includes('magist') ||
    p === 'mg.' ||
    p === 'mtro.' ||
    p === 'mtra.' ||
    p === 'mg' ||
    p === 'mtro' ||
    p === 'mtra'
  ) {
    return 1;
  }
  if (g.length > 0 || p.length > 0) {
    return 2;
  }
  return 3;
}

export function obtenerGradoBasicoPorEscuela(
  escuelaNombre?: string | null,
): OpcionGradoUnificado | null {
  const esc = normalizarTextoBusqueda(escuelaNombre ?? '');
  if (esc.includes('medicina')) {
    return OPCIONES_GRADO_UNIFICADO.find((o) => o.clave === 'M.C.|Médico Cirujano') ?? null;
  }
  if (esc.includes('estomatolog')) {
    return OPCIONES_GRADO_UNIFICADO.find((o) => o.clave === 'C.D.|Cirujano Dentista') ?? null;
  }
  if (esc.includes('psicolog')) {
    return OPCIONES_GRADO_UNIFICADO.find((o) => o.clave === 'Ps.|Psicólogo') ?? null;
  }
  if (esc.includes('enfermer')) {
    return OPCIONES_GRADO_UNIFICADO.find((o) => o.clave === 'Lic.|Lic. en Enfermería') ?? null;
  }
  if (esc.includes('obstetric')) {
    return OPCIONES_GRADO_UNIFICADO.find((o) => o.clave === 'Lic.|Lic. en Obstetricia') ?? null;
  }
  if (esc.includes('tecnolog')) {
    return OPCIONES_GRADO_UNIFICADO.find((o) => o.clave === 'Lic.|Tecnólogo Médico') ?? null;
  }
  return null;
}

export function obtenerClaveGradoUnificado(
  prefijoGrado?: string | null,
  gradoAcademico?: string | null,
): string {
  const p = (prefijoGrado || '').trim();
  const g = (gradoAcademico || '').trim();
  if (!p && !g) return '';

  // Normalizar Psicólogo que pudiera venir con Lic. -> Ps.
  if (normalizarTextoBusqueda(g).includes('psicolog')) {
    return 'Ps.|Psicólogo';
  }

  const exacta = OPCIONES_GRADO_UNIFICADO.find(
    (o) =>
      o.prefijoGrado.toLowerCase() === p.toLowerCase() &&
      normalizarTextoBusqueda(o.gradoAcademico) === normalizarTextoBusqueda(g),
  );
  if (exacta) return exacta.clave;

  const porPrefijo = p
    ? OPCIONES_GRADO_UNIFICADO.find(
        (o) => o.prefijoGrado.toLowerCase() === p.toLowerCase(),
      )
    : undefined;
  if (porPrefijo) return porPrefijo.clave;

  const porGrado = g
    ? OPCIONES_GRADO_UNIFICADO.find(
        (o) => normalizarTextoBusqueda(o.gradoAcademico) === normalizarTextoBusqueda(g),
      )
    : undefined;
  if (porGrado) return porGrado.clave;

  return `${p || g}|${g || p}`;
}

export function resolverGradoUnificado(
  clave: string,
): { prefijoGrado: string; gradoAcademico: string } | null {
  const limpia = (clave || '').trim();
  if (!limpia) return null;
  const encontrada = OPCIONES_GRADO_UNIFICADO.find((o) => o.clave === limpia);
  if (encontrada) {
    return {
      prefijoGrado: encontrada.prefijoGrado,
      gradoAcademico: encontrada.gradoAcademico,
    };
  }
  const [prefijo, grado] = limpia.split('|');
  if (!prefijo && !grado) return null;
  return {
    prefijoGrado: (prefijo || grado || '').trim(),
    gradoAcademico: (grado || prefijo || '').trim(),
  };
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
  if (!doc.prefijoGrado?.trim() || !doc.gradoAcademico?.trim()) {
    faltantes.push('Grado académico');
  }
  if (!doc.correo?.trim()) {
    faltantes.push('Correo institucional');
  }
  return faltantes;
}

export function esDocenteDatosCompletos(doc: {
  prefijoGrado?: string | null;
  gradoAcademico?: string | null;
  correo?: string | null;
}): boolean {
  return Boolean(
    doc.prefijoGrado?.trim() &&
      doc.gradoAcademico?.trim() &&
      doc.correo?.trim(),
  );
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

const PARTICULAS_APELLIDO = new Set([
  'de',
  'del',
  'la',
  'las',
  'los',
  'y',
  'san',
  'santa',
  'mc',
  'mac',
  'van',
  'von',
  'da',
  'dos',
  'di',
]);

/**
 * Divide un campo unificado "Apellidos" (paterno primero, materno después) en
 * { apellidoPaterno, apellidoMaterno }, respetando apellidos compuestos comunes
 * como "De la Torre Vargas", "Del Castillo Estrada" o "Núñez del Prado Zora".
 */
export function dividirApellidos(
  apellidosRaw: string,
): { apellidoPaterno: string; apellidoMaterno: string } | null {
  const palabras = apellidosRaw.trim().replace(/\s+/g, ' ').split(' ').filter(Boolean);
  if (palabras.length < 2) return null;
  if (palabras.length === 2) {
    return {
      apellidoPaterno: palabras[0],
      apellidoMaterno: palabras[1],
    };
  }

  let idx = 0;
  // Consumir partículas iniciales del apellido paterno (ej. "De la Torre ...")
  while (
    idx < palabras.length - 2 &&
    PARTICULAS_APELLIDO.has(normalizarTextoBusqueda(palabras[idx]))
  ) {
    idx++;
  }
  // Consumir núcleo del apellido paterno
  idx++;

  // Si inmediatamente después del núcleo vienen partículas seguidas de otra palabra
  // y aún queda al menos 1 palabra para el apellido materno (ej. "Núñez del Prado Zora")
  if (
    idx < palabras.length - 1 &&
    PARTICULAS_APELLIDO.has(normalizarTextoBusqueda(palabras[idx]))
  ) {
    let j = idx;
    while (
      j < palabras.length - 1 &&
      PARTICULAS_APELLIDO.has(normalizarTextoBusqueda(palabras[j]))
    ) {
      j++;
    }
    if (j < palabras.length - 1) {
      idx = j + 1;
    }
  }

  const apellidoPaterno = palabras.slice(0, idx).join(' ').trim();
  const apellidoMaterno = palabras.slice(idx).join(' ').trim();

  if (!apellidoPaterno || !apellidoMaterno) {
    return {
      apellidoPaterno: palabras[0],
      apellidoMaterno: palabras.slice(1).join(' '),
    };
  }
  return { apellidoPaterno, apellidoMaterno };
}

