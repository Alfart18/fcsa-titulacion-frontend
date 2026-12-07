// Archivo: components/uac-ui.tsx
'use client';

import React, { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { Loader2 } from 'lucide-react';

const EVENTO_ESPERA = 'fcsa:espera';

interface DetalleEventoEspera {
  visible: boolean;
  titulo?: string;
  subtitulo?: string;
}

/**
 * Muestra un overlay bloqueante global mientras se abre un PDF, descarga un ZIP
 * o se carga una vista pesada, evitando clics repetidos del usuario.
 */
export function mostrarEsperaGlobal(
  titulo = 'Procesando solicitud...',
  subtitulo = 'Por favor espera un momento.',
): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<DetalleEventoEspera>(EVENTO_ESPERA, {
      detail: { visible: true, titulo, subtitulo },
    }),
  );
}

export function ocultarEsperaGlobal(): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent<DetalleEventoEspera>(EVENTO_ESPERA, {
      detail: { visible: false },
    }),
  );
}

/** Franja institucional sólida de 7 colores del arcoíris / Tahuantinsuyo (UAC) */
export function FranjaTahuantinsuyo({
  altura = 'h-[3px]',
}: {
  altura?: string;
}) {
  return (
    <div className={`grid grid-cols-7 ${altura} w-full shrink-0`} aria-hidden="true">
      <span className="bg-[#C83E3B]" />
      <span className="bg-[#D96B27]" />
      <span className="bg-[#C49100]" />
      <span className="bg-[#2E8B57]" />
      <span className="bg-[#00BCE4]" />
      <span className="bg-[#123C6A]" />
      <span className="bg-[#6D42B8]" />
    </div>
  );
}

/** Tarjeta limpia de carga inicial para pantallas completas (ej. detalle de expediente) */
export function EstadoCargaPagina({
  titulo = 'Cargando información...',
  subtitulo = 'Por favor espera un momento.',
}: {
  titulo?: string;
  subtitulo?: string;
}) {
  return (
    <div className="min-h-[55vh] flex items-center justify-center p-6">
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm max-w-sm w-full overflow-hidden">
        <FranjaTahuantinsuyo />
        <div className="p-8 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF9FF] border border-[#BAE8FA] flex items-center justify-center mx-auto">
            <Loader2 className="w-6 h-6 text-[#00BCE4] animate-spin" />
          </div>
          <p className="text-sm font-bold text-[#123C6A]">{titulo}</p>
          <p className="text-xs text-gray-500">{subtitulo}</p>
        </div>
      </div>
    </div>
  );
}

/** Overlay bloqueante montado en el layout del dashboard */
export function OverlayEsperaGlobal() {
  const pathname = usePathname();
  const [estado, setEstado] = useState<DetalleEventoEspera>({ visible: false });

  useEffect(() => {
    const manejarEvento = (event: Event) => {
      const custom = event as CustomEvent<DetalleEventoEspera>;
      if (custom.detail) {
        setEstado(custom.detail);
      }
    };

    window.addEventListener(EVENTO_ESPERA, manejarEvento);
    return () => window.removeEventListener(EVENTO_ESPERA, manejarEvento);
  }, []);

  // Ocultar automáticamente cuando termina una navegación de ruta
  useEffect(() => {
    const timer = setTimeout(() => {
      setEstado((prev) => (prev.visible ? { visible: false } : prev));
    }, 0);
    return () => clearTimeout(timer);
  }, [pathname]);

  if (!estado.visible) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-slate-900/35 backdrop-blur-[2px] flex items-center justify-center p-4"
      role="status"
      aria-live="polite"
      aria-busy="true"
    >
      <div className="bg-white rounded-2xl border border-gray-200 shadow-xl max-w-sm w-full overflow-hidden">
        <FranjaTahuantinsuyo />
        <div className="p-7 text-center space-y-3">
          <div className="w-12 h-12 rounded-2xl bg-[#EBF9FF] border border-[#BAE8FA] flex items-center justify-center mx-auto">
            <Loader2 className="w-6 h-6 text-[#00BCE4] animate-spin" />
          </div>
          <p className="text-sm font-bold text-[#123C6A]">
            {estado.titulo || 'Procesando...'}
          </p>
          <p className="text-xs text-gray-500">
            {estado.subtitulo || 'Por favor espera un momento.'}
          </p>
        </div>
      </div>
    </div>
  );
}
