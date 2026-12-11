// Archivo: lib/tema-uac.ts
// Sistema de diseño centralizado FCSa — Universidad Andina del Cusco

export interface TemaPasoExpediente {
  numero: number;
  etiqueta: string;
  colorNombre: string;
  colorSolido: string;
  claseBoton: string;
  clasePunto: string;
  claseBadge: string;
  claseNumero: string;
  claseBarra: string;
}

/**
 * Paleta oficial de los 7 pasos del expediente basada en los 7 colores del arcoíris
 * (tonalidades sólidas, profesionales y equilibradas para uso institucional).
 * 1. Rojo · 2. Naranja · 3. Amarillo · 4. Verde · 5. Celeste · 6. Azul · 7. Violeta
 */
export const PASOS_EXPEDIENTE_TEMA: Record<number, TemaPasoExpediente> = {
  1: {
    numero: 1,
    etiqueta: 'Nombramiento de Asesor',
    colorNombre: 'Rojo',
    colorSolido: '#C83E3B',
    claseBoton:
      'bg-[#FCE4E4] text-[#8F2422] border border-[#F3C1BF] hover:bg-[#F8D0CF]',
    clasePunto: 'bg-[#C83E3B]',
    claseBadge: 'bg-[#FDF2F2] text-[#9E2A28] border border-[#F2C2C0]',
    claseNumero: 'bg-[#C83E3B] text-white',
    claseBarra: 'bg-[#C83E3B]',
  },
  2: {
    numero: 2,
    etiqueta: 'Dictamen de Proyecto',
    colorNombre: 'Naranja',
    colorSolido: '#D96B27',
    claseBoton:
      'bg-[#FDE9D9] text-[#9A4412] border border-[#F5CBA9] hover:bg-[#FBD9BE]',
    clasePunto: 'bg-[#D96B27]',
    claseBadge: 'bg-[#FEF5EE] text-[#A44B14] border border-[#F5D0B5]',
    claseNumero: 'bg-[#D96B27] text-white',
    claseBarra: 'bg-[#D96B27]',
  },
  3: {
    numero: 3,
    etiqueta: 'Inscripción de Proyecto',
    colorNombre: 'Amarillo',
    colorSolido: '#C49100',
    claseBoton:
      'bg-[#FCF3C7] text-[#7A5900] border border-[#EED784] hover:bg-[#F9E9A2]',
    clasePunto: 'bg-[#C49100]',
    claseBadge: 'bg-[#FEFBE8] text-[#856200] border border-[#F0DC8A]',
    claseNumero: 'bg-[#C49100] text-white',
    claseBarra: 'bg-[#C49100]',
  },
  4: {
    numero: 4,
    etiqueta: 'Tercer Dictaminante',
    colorNombre: 'Verde',
    colorSolido: '#2E8B57',
    claseBoton:
      'bg-[#DCF3E6] text-[#1A5A37] border border-[#B0DFC4] hover:bg-[#C6EAD6]',
    clasePunto: 'bg-[#2E8B57]',
    claseBadge: 'bg-[#EEF9F3] text-[#1E633D] border border-[#B7E4CA]',
    claseNumero: 'bg-[#2E8B57] text-white',
    claseBarra: 'bg-[#2E8B57]',
  },
  5: {
    numero: 5,
    etiqueta: 'Apto para Título',
    colorNombre: 'Celeste',
    colorSolido: '#00BCE4',
    claseBoton:
      'bg-[#D8F4FD] text-[#095E76] border border-[#A3E2F7] hover:bg-[#BEEBFA]',
    clasePunto: 'bg-[#00BCE4]',
    claseBadge: 'bg-[#ECFAFE] text-[#0B6680] border border-[#AEE7F7]',
    claseNumero: 'bg-[#00BCE4] text-white',
    claseBarra: 'bg-[#00BCE4]',
  },
  6: {
    numero: 6,
    etiqueta: 'Fecha de Sustentación',
    colorNombre: 'Azul',
    colorSolido: '#1D4F91',
    claseBoton:
      'bg-[#DCE8F8] text-[#123C6A] border border-[#B3CDEE] hover:bg-[#C5DAF4]',
    clasePunto: 'bg-[#1D4F91]',
    claseBadge: 'bg-[#EEF4FB] text-[#123C6A] border border-[#BDD4F0]',
    claseNumero: 'bg-[#123C6A] text-white',
    claseBarra: 'bg-[#1D4F91]',
  },
  7: {
    numero: 7,
    etiqueta: 'Título Profesional',
    colorNombre: 'Violeta',
    colorSolido: '#6D42B8',
    claseBoton:
      'bg-[#EAE0FA] text-[#4A2788] border border-[#CEBAF3] hover:bg-[#DACBF6]',
    clasePunto: 'bg-[#6D42B8]',
    claseBadge: 'bg-[#F4EFFC] text-[#4E2A8E] border border-[#D5C3F3]',
    claseNumero: 'bg-[#6D42B8] text-white',
    claseBarra: 'bg-[#6D42B8]',
  },
};

export interface TemaAccionExpediente {
  etiqueta: string;
  claseBoton: string;
  clasePunto: string;
  claseBadge: string;
}

export function obtenerTemaAccionExpediente(
  pasoActual: number,
  estado: 'EN_PROCESO' | 'FINALIZADO' | 'ANULADO',
): TemaAccionExpediente {
  if (estado === 'FINALIZADO') {
    return {
      etiqueta: 'Ver Expediente',
      claseBoton:
        'bg-[#DCF3E6] text-[#165C3B] border border-[#AEDEC3] hover:bg-[#C5EBD6]',
      clasePunto: 'bg-emerald-600',
      claseBadge: 'bg-emerald-50 text-emerald-800 border border-emerald-200',
    };
  }
  if (estado === 'ANULADO') {
    return {
      etiqueta: 'Ver Anulado',
      claseBoton:
        'bg-[#FCE4E4] text-[#9A2230] border border-[#F3BFC5] hover:bg-[#F8CFD4]',
      clasePunto: 'bg-rose-500',
      claseBadge: 'bg-rose-50 text-rose-700 border border-rose-200',
    };
  }
  const paso = PASOS_EXPEDIENTE_TEMA[pasoActual];
  if (paso) {
    return {
      etiqueta: paso.etiqueta,
      claseBoton: paso.claseBoton,
      clasePunto: paso.clasePunto,
      claseBadge: paso.claseBadge,
    };
  }
  return {
    etiqueta: `Paso ${pasoActual}`,
    claseBoton:
      'bg-slate-100 text-[#123C6A] border border-slate-200 hover:bg-slate-200/80',
    clasePunto: 'bg-slate-500',
    claseBadge: 'bg-gray-100 text-gray-700 border border-gray-200',
  };
}

const PREFIJO_GRADO_REGEX =
  /^((?:Dr\.|Dra\.|Mg\.|Mgt\.|Mtro\.|Mtra\.|Lic\.|Med\.|C\.D\.|Obs\.|Ing\.|Blgo\.|Ps\.|Q\.F\.)\s+)(.+)$/i;

/**
 * Presentación visual en MAYÚSCULAS para nombres de estudiantes y datos de identificación
 * sin alterar los datos almacenados en la base de datos.
 */
export function formatearMayusculasVisual(
  valor: string | null | undefined,
): string {
  if (!valor) return '';
  return valor.trim().toLocaleUpperCase('es-PE');
}

/**
 * Presentación visual para docentes: mantiene el grado académico estándar (Dr., Dra., Mg., etc.)
 * y muestra los nombres y apellidos en MAYÚSCULAS sin modificar el dato original.
 */
export function formatearNombreDocenteVisual(
  nombre: string | null | undefined,
): string {
  if (!nombre) return '';
  const limpio = nombre.trim();
  const match = limpio.match(PREFIJO_GRADO_REGEX);
  if (match) {
    return `${match[1]}${match[2].toLocaleUpperCase('es-PE')}`;
  }
  return limpio.toLocaleUpperCase('es-PE');
}

// Clases reutilizables del sistema UAC (estilo unificado con el Login institucional)
export const UI_CLASES = {
  tituloPagina: 'text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight',
  subtituloPagina: 'text-sm sm:text-base text-gray-500 mt-1 max-w-3xl',
  botonPrimario:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-[#2880C5] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1E73BE] disabled:opacity-50 transition-colors',
  botonNavy:
    'inline-flex items-center justify-center gap-2 rounded-xl bg-[#0B2B5A] px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#082043] disabled:opacity-50 transition-colors',
  botonSecundario:
    'inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-700 shadow-xs hover:bg-gray-50 disabled:opacity-50 transition-colors',
  input:
    'w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors',
} as const;
