// Archivo: app/dashboard/page.tsx
'use client';

import React, { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { useRouter } from 'next/navigation';
import {
  FolderPlus,
  FileSignature,
  GraduationCap,
  Users,
  FileText,
  Code,
  Database,
  Palette,
  Server,
  Mail,
  Phone,
  MapPin,
  ChevronRight,
  Lock,
  PanelLeft,
  Plus,
  ArrowRight,
  Brain,
  Stethoscope,
  HeartPulse,
  Baby,
  Microscope,
  BookOpen,
  Search,
  X,
  Loader2,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, ApiError, obtenerUsuarioSesion } from '@/lib/api';
import { useSidebar } from './sidebar-context';
import { FranjaTahuantinsuyo, mostrarEsperaGlobal } from '@/components/uac-ui';

interface AutoridadFacultad {
  id: string;
  nombresCompletos: string;
  gradoTitulo: string;
  correo: string;
  iniciales: string;
}

interface ConfiguracionInicioResponse {
  institucional?: {
    facultad?: string;
    universidad?: string;
    ciudad?: string;
    reglamentoMarco?: string;
  };
  decanoFirmante: AutoridadFacultad | null;
  secretariaAcademica?: AutoridadFacultad | null;
}

function IconoHombre({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="7.5" r="3.5" />
      <path d="M5 20a7 7 0 0 1 14 0" />
      <path d="M12 13.5v4" />
      <path d="m10.5 14 1.5 1.5 1.5-1.5" />
    </svg>
  );
}

function IconoMujer({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="12" cy="7.5" r="3.2" />
      <path d="M8.8 7.5c-.6 1.8-.9 3.6-.5 5.2" />
      <path d="M15.2 7.5c.6 1.8.9 3.6.5 5.2" />
      <path d="M5.5 20a6.5 6.5 0 0 1 13 0" />
    </svg>
  );
}

function IconoDiente({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M7.5 3.5c-2.2 0-4 1.9-4 4.5 0 2.1.7 3.7 1.3 5.7.6 2 1.2 4.8 2.4 6.3.7.8 1.8.6 2.2-.4l1.4-3.6c.4-1 2-1 2.4 0l1.4 3.6c.4 1 1.5 1.2 2.2.4 1.2-1.5 1.8-4.3 2.4-6.3.6-2 1.3-3.6 1.3-5.7 0-2.6-1.8-4.5-4-4.5-1.5 0-2.6.7-3.5 1.2-.6.3-1.4.3-2 0-.9-.5-2-1.2-3.5-1.2Z" />
    </svg>
  );
}

interface EscuelaCardItem {
  nombre: string;
  titulo: string;
  icono: React.ComponentType<{ className?: string }>;
}

const ESCUELAS_FCSA: EscuelaCardItem[] = [
  {
    nombre: 'Medicina Humana',
    titulo: 'Médico Cirujano',
    icono: Stethoscope,
  },
  {
    nombre: 'Enfermería',
    titulo: 'Lic. en Enfermería',
    icono: HeartPulse,
  },
  {
    nombre: 'Psicología',
    titulo: 'Psicólogo',
    icono: Brain,
  },
  {
    nombre: 'Estomatología',
    titulo: 'Cirujano Dentista',
    icono: IconoDiente,
  },
  {
    nombre: 'Obstetricia',
    titulo: 'Obstetra',
    icono: Baby,
  },
  {
    nombre: 'Tecnología Médica',
    titulo: 'Lic. en Tecnología Médica',
    icono: Microscope,
  },
];

const REGEX_CODIGO_UNIVERSITARIO = /^[0-9]{9}[a-zA-Z]$/;

interface ExpedienteValidadoResumen {
  id: string;
  codigoExpediente: string;
  pasoActual: number;
  estado: string;
  escuelaProfesional: { nombre: string };
  tesistas: Array<{
    estado: string;
    persona: { nombreCompleto: string; codigoUniversitario: string | null };
  }>;
}

interface ResultadoValidacionInicio {
  tipo: 'EXISTENTE' | 'NUEVO';
  codigo: string;
  nombreEstudiante?: string;
  expediente?: ExpedienteValidadoResumen;
}

function formatearAutoridad(autoridad: AutoridadFacultad | null | undefined): string {
  if (!autoridad) return 'No asignado';
  const grado = autoridad.gradoTitulo?.trim();
  const nombre = autoridad.nombresCompletos?.trim();
  if (grado && nombre && !nombre.toLowerCase().startsWith(grado.toLowerCase())) {
    return `${grado} ${nombre}`;
  }
  return nombre || 'No asignado';
}

export default function DashboardPage() {
  const router = useRouter();
  const { sidebarAbierto, toggleSidebar } = useSidebar();

  const [pendientesFirma, setPendientesFirma] = useState<number | null>(null);
  const [listasParaEnviar, setListasParaEnviar] = useState<number | null>(null);
  const [rolSesion, setRolSesion] = useState<string | null>(null);
  const [decanoActual, setDecanoActual] = useState<AutoridadFacultad | null>(null);
  const [secretariaActual, setSecretariaActual] = useState<AutoridadFacultad | null>(null);
  const [reglamentoMarco, setReglamentoMarco] = useState<string>('');
  const [cargandoConfig, setCargandoConfig] = useState(true);

  // Modal de validación rápida de código universitario desde Inicio
  const [modalCodigoAbierto, setModalCodigoAbierto] = useState(false);
  const [codigoInput, setCodigoInput] = useState('');
  const [validandoCodigo, setValidandoCodigo] = useState(false);
  const [resultadoValidacion, setResultadoValidacion] =
    useState<ResultadoValidacionInicio | null>(null);

  const abrirModalGestionarExpediente = () => {
    setCodigoInput('');
    setResultadoValidacion(null);
    setModalCodigoAbierto(true);
  };

  const handleValidarCodigoInicio = async (e: FormEvent) => {
    e.preventDefault();
    setResultadoValidacion(null);

    const cod = codigoInput.trim().toUpperCase();
    if (!REGEX_CODIGO_UNIVERSITARIO.test(cod)) {
      toast.error(
        'El código universitario debe tener 9 dígitos seguidos de 1 letra (ej. 019100452A).',
      );
      return;
    }

    setValidandoCodigo(true);
    try {
      const codLower = cod.toLowerCase();
      const expResp = await apiFetch<{ data: ExpedienteValidadoResumen[] }>(
        `/expedientes?q=${encodeURIComponent(codLower)}&estado=EN_PROCESO&limit=10`,
        { servicio: 'titulacion' },
      );

      for (const exp of expResp.data || []) {
        const match = exp.tesistas.find(
          (t) =>
            t.persona.codigoUniversitario?.trim().toLowerCase() === codLower &&
            (t.estado === 'ACTIVO' || t.estado === 'APTO'),
        );
        if (match) {
          setResultadoValidacion({
            tipo: 'EXISTENTE',
            codigo: cod,
            nombreEstudiante: match.persona.nombreCompleto,
            expediente: exp,
          });
          return;
        }
      }

      // No tiene expediente activo: consultar si el estudiante ya figura en el padrón
      let nombreEncontrado: string | undefined;
      try {
        const perResp = await apiFetch<{
          data: Array<{ nombreCompleto: string; codigoUniversitario: string | null }>;
        }>(`/personas?tipo=estudiante&q=${encodeURIComponent(codLower)}&limit=5`, {
          servicio: 'titulacion',
        });
        const persona = (perResp.data || []).find(
          (p) => p.codigoUniversitario?.trim().toLowerCase() === codLower,
        );
        if (persona) {
          nombreEncontrado = persona.nombreCompleto;
        }
      } catch {
        // Opcional: si no está en padrón igual puede crear expediente nuevo
      }

      setResultadoValidacion({
        tipo: 'NUEVO',
        codigo: cod,
        nombreEstudiante: nombreEncontrado,
      });
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.message);
      } else {
        toast.error('No se pudo consultar el estado del código universitario.');
      }
    } finally {
      setValidandoCodigo(false);
    }
  };

  const puedeCrearExpediente = (() => {
    const u = obtenerUsuarioSesion();
    return (
      u?.rol === 'SECRETARIA_ACADEMICA' ||
      u?.rol === 'ADMINISTRATIVO'
    );
  })();

  useEffect(() => {
    let activo = true;
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), 8000);
    const sesion = obtenerUsuarioSesion();
    const rolActual = sesion?.rol ?? null;
    setTimeout(() => {
      if (activo) setRolSesion(rolActual);
    }, 0);

    // Consultas independientes para que cada bloque muestre su dato apenas responda
    if (rolActual === 'SECRETARIA_ADMINISTRATIVA') {
      void apiFetch<Array<{ id: string }>>('/firmas/pendientes', {
        servicio: 'firmas',
        signal: controlador.signal,
      })
        .then((lista) => {
          if (!activo) return;
          setPendientesFirma(Array.isArray(lista) ? lista.length : 0);
        })
        .catch(() => {
          if (!activo) return;
          setPendientesFirma(0);
        });
    } else {
      const queryEnvios = rolActual === 'ADMINISTRATIVO' ? '?soloMias=true' : '';
      void apiFetch<{ data?: Array<{ id: string; enviada?: boolean }> }>(
        `/firmas/envios/firmadas${queryEnvios}`,
        {
          servicio: 'firmas',
          signal: controlador.signal,
        },
      )
        .then((resp) => {
          if (!activo) return;
          const lista = Array.isArray(resp?.data) ? resp.data : [];
          const pendientesEnvio = lista.filter((item) => !item.enviada).length;
          setListasParaEnviar(pendientesEnvio);
        })
        .catch(() => {
          if (!activo) return;
          setListasParaEnviar(0);
        });
    }

    void apiFetch<ConfiguracionInicioResponse>('/configuracion', {
      servicio: 'titulacion',
      signal: controlador.signal,
    })
      .then((config) => {
        if (!activo) return;
        setDecanoActual(config?.decanoFirmante ?? null);
        setSecretariaActual(config?.secretariaAcademica ?? null);
        setReglamentoMarco(config?.institucional?.reglamentoMarco ?? '');
      })
      .catch(() => {
        // Mantiene fallback limpio si titulacion-service no responde
      })
      .finally(() => {
        if (activo) setCargandoConfig(false);
      });

    return () => {
      activo = false;
      clearTimeout(temporizador);
      controlador.abort();
    };
  }, []);

  return (
    <div className="space-y-6 pb-12 w-full">
      {/* 1. Header con Breadcrumbs */}
      <div className="flex flex-col gap-4">
        <nav className="flex items-center text-sm text-gray-500">
          <button
            type="button"
            className="hidden lg:flex p-1.5 mr-3 rounded-md text-gray-500 hover:bg-gray-200 transition-colors"
            title={sidebarAbierto ? 'Ocultar menú' : 'Mostrar menú'}
            onClick={toggleSidebar}
          >
            <PanelLeft className="w-4 h-4" />
          </button>

          <Link href="/dashboard" className="hover:text-gray-900 transition-colors">
            Inicio
          </Link>
          <ChevronRight className="w-4 h-4 mx-1 text-gray-400" />
          <span className="font-medium text-gray-800">Resumen General</span>
        </nav>

        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#123C6A] tracking-tight">
            Resumen General
          </h1>
          <p className="text-sm sm:text-base text-gray-500 mt-1 max-w-3xl">
            Gestión de resoluciones de titulación — Facultad de Ciencias de la Salud.
          </p>
        </div>
      </div>

      {/* Alerta acumulativa por lote: Resoluciones firmadas listas para enviar */}
      {rolSesion !== 'SECRETARIA_ADMINISTRATIVA' &&
        listasParaEnviar !== null &&
        listasParaEnviar > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/75 px-5 py-3.5 shadow-xs">
            <div className="flex items-center gap-3 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white border border-emerald-200 flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-5 h-5 text-emerald-600" />
              </div>
              <div className="min-w-0">
                <p className="text-sm font-bold text-emerald-900">
                  Resoluciones firmadas listas para enviar ({listasParaEnviar})
                </p>
                <p className="text-xs text-emerald-800/85">
                  {listasParaEnviar === 1
                    ? 'Hay 1 resolución firmada pendiente de envío o descarga ERP.'
                    : `Hay ${listasParaEnviar} resoluciones firmadas pendientes de envío o descarga ERP.`}
                </p>
              </div>
            </div>
            <Link
              href="/dashboard/envios"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#2880C5] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1E73BE] transition-colors shrink-0"
            >
              <span>Ir a Envíos</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        )}

      {/* 2. Accesos Principales */}
      {rolSesion === 'SECRETARIA_ADMINISTRATIVA' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-2xl w-full">
          {/* 1. Pendientes de Firma — Esmeralda Suave */}
          <Link
            href="/dashboard/firmas"
            className="group flex flex-col items-center justify-between p-5 bg-emerald-50/60 border border-emerald-200/75 rounded-2xl hover:shadow-md hover:border-emerald-300 transition-all text-center"
          >
            <div className="flex flex-col items-center">
              <div className="relative w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                <FileSignature className="w-6 h-6 text-emerald-600" />
                {pendientesFirma !== null && (
                  <span className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shadow-xs tabular-nums">
                    {pendientesFirma}
                  </span>
                )}
              </div>
              <h3 className="text-sm font-bold text-gray-900">
                {pendientesFirma === null
                  ? 'Pendientes de Firma'
                  : `${pendientesFirma} ${pendientesFirma === 1 ? 'Pendiente' : 'Pendientes'} de Firma`}
              </h3>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
              <span>Descargar y validar firmas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {/* 2. Libro de Numeración — Azul Suave */}
          <Link
            href="/dashboard/libros"
            className="group flex flex-col items-center justify-between p-5 bg-blue-50/55 border border-blue-200/70 rounded-2xl hover:shadow-md hover:border-blue-300 transition-all text-center"
          >
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                <BookOpen className="w-6 h-6 text-[#1E73BE]" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">
                Libro de Numeración
              </h3>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1E73BE] group-hover:translate-x-0.5 transition-transform">
              <span>Ver números y reservar externo</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      ) : (
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 w-full">
        {/* 1. Gestionar Expedientes — Abre validación rápida de código sin salir de Inicio */}
        <button
          type="button"
          onClick={abrirModalGestionarExpediente}
          className="group flex flex-col items-center justify-between p-5 bg-blue-50/55 border border-blue-200/70 rounded-2xl hover:shadow-md hover:border-blue-300 transition-all text-center w-full"
        >
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
              <FolderPlus className="w-6 h-6 text-[#1E73BE]" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">
              Gestionar Expedientes
            </h3>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#1E73BE] group-hover:translate-x-0.5 transition-transform">
            <Plus className="w-3.5 h-3.5" />
            <span>Nuevo o continuar</span>
          </span>
        </button>

        {/* 2. Pendientes de Envío — Esmeralda Suave */}
        <Link
          href="/dashboard/envios"
          className="group flex flex-col items-center justify-between p-5 bg-emerald-50/60 border border-emerald-200/75 rounded-2xl hover:shadow-md hover:border-emerald-300 transition-all text-center"
        >
          <div className="flex flex-col items-center">
            <div className="relative w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
              <FileSignature className="w-6 h-6 text-emerald-600" />
              {listasParaEnviar !== null && (
                <span className="absolute -top-2 -right-2 min-w-[22px] h-[22px] px-1.5 rounded-full bg-emerald-600 text-white text-[11px] font-bold flex items-center justify-center shadow-xs tabular-nums">
                  {listasParaEnviar}
                </span>
              )}
            </div>
            <h3 className="text-sm font-bold text-gray-900">
              {listasParaEnviar === null
                ? 'Listas para Enviar'
                : `${listasParaEnviar} ${listasParaEnviar === 1 ? 'Lista' : 'Listas'} para Enviar`}
            </h3>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 group-hover:translate-x-0.5 transition-transform">
            <span>Ir a envíos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        {/* 3. Gestionar Docentes — Cian Fresco Suave */}
        <Link
          href="/dashboard/docentes"
          className="group flex flex-col items-center justify-between p-5 bg-cyan-50/65 border border-cyan-200/80 rounded-2xl hover:shadow-md hover:border-cyan-300 transition-all text-center"
        >
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
              <GraduationCap className="w-6 h-6 text-cyan-700" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">
              Gestionar Docentes
            </h3>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-cyan-700 group-hover:translate-x-0.5 transition-transform">
            <span>Ir a docentes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        {/* 4. Gestionar Estudiantes — Rosa Coral Suave (Original) */}
        <Link
          href="/dashboard/estudiantes"
          className="group flex flex-col items-center justify-between p-5 bg-rose-50/55 border border-rose-200/70 rounded-2xl hover:shadow-md hover:border-rose-300 transition-all text-center"
        >
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
              <Users className="w-6 h-6 text-rose-500" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">
              Gestionar Estudiantes
            </h3>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-rose-600 group-hover:translate-x-0.5 transition-transform">
            <span>Ir a estudiantes</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>

        {/* 5. Gestionar Plantillas — Violeta Lavanda Suave (Original) */}
        <Link
          href="/dashboard/plantillas"
          className="group flex flex-col items-center justify-between p-5 bg-violet-50/55 border border-violet-200/70 rounded-2xl hover:shadow-md hover:border-violet-300 transition-all text-center"
        >
          <div className="flex flex-col items-center">
            <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
              <FileText className="w-6 h-6 text-violet-600" />
            </div>
            <h3 className="text-sm font-bold text-gray-900">
              Gestionar Plantillas
            </h3>
          </div>
          <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-violet-700 group-hover:translate-x-0.5 transition-transform">
            <span>Ver plantillas</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </span>
        </Link>
      </div>
      )}

      {/* 3. Grid Inferior: Izquierda (Facultad) | Derecha (Tecnologías + Contacto + Licenciamiento) */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 w-full items-stretch">
        {/* COLUMNA IZQUIERDA: Facultad de Ciencias de la Salud */}
        <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-6">
          <div className="space-y-6">
            {/* Cabecera con Logo real de la Facultad */}
            <div className="flex items-center gap-3.5 pb-4 border-b border-gray-100">
              <div className="relative w-12 h-12 rounded-xl bg-gray-50 border border-gray-100 p-1.5 shrink-0">
                <Image
                  src="/logo-fcsa.png"
                  alt="Logo Facultad de Ciencias de la Salud"
                  fill
                  sizes="48px"
                  className="object-contain p-1"
                />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#123C6A]">
                  Facultad de Ciencias de la Salud
                </h3>
                <p className="text-xs text-gray-500">
                  Universidad Andina del Cusco — Autoridades y Escuelas Profesionales
                </p>
              </div>
            </div>

            {/* Autoridades Vigentes */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                Autoridades Vigentes
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                  <div className="flex items-center gap-2 text-gray-700 font-semibold text-xs mb-1.5">
                    <IconoHombre className="w-4 h-4 text-[#123C6A] shrink-0" />
                    <span>Decano Actual</span>
                  </div>
                  <p className="text-sm font-bold text-gray-900 leading-snug">
                    {cargandoConfig ? 'Cargando...' : formatearAutoridad(decanoActual)}
                  </p>
                </div>

                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                  <div className="flex items-center gap-2 text-gray-700 font-semibold text-xs mb-1.5">
                    <IconoMujer className="w-4 h-4 text-[#123C6A] shrink-0" />
                    <span>Secretaría Académica</span>
                  </div>
                  <p className="text-sm font-bold text-gray-900 leading-snug">
                    {cargandoConfig
                      ? 'Cargando...'
                      : formatearAutoridad(secretariaActual)}
                  </p>
                </div>
              </div>
            </div>

            {/* Escuelas Profesionales (6) */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                Escuelas Profesionales ({ESCUELAS_FCSA.length})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {ESCUELAS_FCSA.map((esc) => {
                  const Icono = esc.icono;
                  return (
                    <div
                      key={esc.nombre}
                      className="bg-gray-50 rounded-xl p-4 border border-gray-100"
                    >
                      <div className="flex items-center gap-2 text-gray-800 font-semibold text-sm mb-1">
                        <Icono className="w-4 h-4 text-[#123C6A] shrink-0" />
                        <span>{esc.nombre}</span>
                      </div>
                      <p className="text-xs text-gray-500">{esc.titulo}</p>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Marco Normativo e Institucional */}
            <div>
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wide mb-3">
                Marco Normativo e Institucional
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                  <div className="flex items-center gap-2 text-gray-700 font-semibold text-xs mb-1.5">
                    <BookOpen className="w-4 h-4 text-[#123C6A] shrink-0" />
                    <span>Reglamento Marco</span>
                  </div>
                  <p className="text-sm font-semibold text-gray-900 leading-snug">
                    {cargandoConfig
                      ? 'Cargando...'
                      : reglamentoMarco || 'Resolución N.º 513-CU-2024-UAC'}
                  </p>
                </div>

                <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                  <div className="flex items-center gap-2 text-gray-700 font-semibold text-xs mb-1.5">
                    <MapPin className="w-4 h-4 text-[#123C6A] shrink-0" />
                    <span>Sede</span>
                  </div>
                  <p className="text-sm font-semibold text-gray-900 leading-snug">
                    Universidad Andina del Cusco
                  </p>
                  <p className="text-xs text-gray-500 mt-0.5">Cusco, Perú</p>
                </div>
              </div>
            </div>
          </div>

          <div className="pt-4 border-t border-gray-100 flex items-center justify-between text-xs text-gray-500">
            <span>Facultad de Ciencias de la Salud</span>
            <span className="font-semibold text-[#123C6A]">FCSa — UAC</span>
          </div>
        </div>

        {/* COLUMNA DERECHA: 1. Tecnologías -> 2. Contacto del Desarrollador -> 3. Propiedad y Licenciamiento */}
        <div className="space-y-6 flex flex-col justify-between">
          {/* 1. Tecnologías */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-5">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
                <Code className="w-5 h-5 text-[#123C6A]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">Tecnologías</h3>
                <p className="text-xs text-gray-500">Stack tecnológico del sistema</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700 font-semibold text-sm mb-1">
                  <Server className="w-4 h-4 text-[#123C6A]" /> Backend
                </div>
                <p className="text-xs text-gray-500">NestJS (Microservicios)</p>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700 font-semibold text-sm mb-1">
                  <Code className="w-4 h-4 text-[#123C6A]" /> Frontend
                </div>
                <p className="text-xs text-gray-500">Next.js 16 + TypeScript</p>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700 font-semibold text-sm mb-1">
                  <Database className="w-4 h-4 text-[#123C6A]" /> Base de Datos
                </div>
                <p className="text-xs text-gray-500">PostgreSQL + Prisma ORM</p>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700 font-semibold text-sm mb-1">
                  <Palette className="w-4 h-4 text-[#123C6A]" /> Estilo
                </div>
                <p className="text-xs text-gray-500">TailwindCSS</p>
              </div>
            </div>
          </div>

          {/* 2. Contacto del Desarrollador */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center">
                <Mail className="w-5 h-5 text-[#123C6A]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Contacto del Desarrollador
                </h3>
                <p className="text-xs text-gray-500">Datos de contacto y soporte</p>
              </div>
            </div>

            <div className="mb-4">
              <p className="text-sm font-bold text-gray-900">Arnold Alfaro Torres</p>
              <p className="text-xs text-gray-500">
                Desarrollo de software e innovación tecnológica
              </p>
            </div>

            <div className="space-y-2.5 text-sm text-gray-600">
              <div className="flex items-center gap-2.5">
                <MapPin className="w-4 h-4 text-[#123C6A]/70 shrink-0" />
                <span>Cusco, Perú</span>
              </div>
              <a
                href="tel:+51951199730"
                className="flex items-center gap-2.5 hover:text-[#123C6A] transition-colors"
              >
                <Phone className="w-4 h-4 text-[#123C6A]/70 shrink-0" />
                <span>+51 951 199 730</span>
              </a>
              <a
                href="mailto:alfarotorresarnold@gmail.com"
                className="flex items-center gap-2.5 hover:text-[#123C6A] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#123C6A]/70 shrink-0" />
                <span>alfarotorresarnold@gmail.com</span>
              </a>
            </div>
          </div>

          {/* 3. Propiedad y Licenciamiento */}
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-4">
              <div className="w-10 h-10 bg-indigo-50 rounded-xl flex items-center justify-center">
                <Lock className="w-5 h-5 text-indigo-600" />
              </div>
              <div>
                <h3 className="text-base font-bold text-gray-900">
                  Propiedad y Licenciamiento
                </h3>
                <p className="text-xs text-gray-500">Condiciones legales del sistema</p>
              </div>
            </div>
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 text-xs sm:text-sm text-gray-600 space-y-1.5">
              <p className="font-semibold text-gray-800">Licencia de Uso Académico</p>
              <p>
                Este sistema es desarrollado como proyecto de tesis para optar al título profesional en la Universidad Andina del Cusco.
              </p>
              <p>
                Todos los derechos reservados. No está permitido distribuir o modificar el código sin autorización del autor y la institución.
              </p>
            </div>
          </div>
        </div>
      </div>

      <div className="text-center pt-4 pb-2">
        <p className="text-xs text-gray-400">
          © {new Date().getFullYear()} - Todos los derechos reservados.
        </p>
      </div>

      {/* Modal rápido: Validar Código Universitario (estilo Resumen General + Celeste UAC) */}
      {modalCodigoAbierto && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4"
          onClick={() => setModalCodigoAbierto(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full shadow-xl border border-gray-200 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Franja sutil de los 7 colores UAC */}
            <FranjaTahuantinsuyo />

            {/* Cabecera limpia estilo Resumen General */}
            <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-50 border border-blue-100 rounded-xl flex items-center justify-center shrink-0">
                  <FolderPlus className="w-5 h-5 text-[#123C6A]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123C6A]">
                    Gestionar Expediente
                  </h3>
                  <p className="text-xs text-gray-500">
                    Consulta el estado del trámite por código universitario
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalCodigoAbierto(false)}
                className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-1.5 rounded-xl transition-colors"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-5">
              {!resultadoValidacion ? (
                <form onSubmit={handleValidarCodigoInicio} className="space-y-5">
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-2">
                    <label className="block text-xs font-semibold text-gray-700">
                      Código Universitario
                    </label>
                    <div className="relative">
                      <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        type="text"
                        autoFocus
                        value={codigoInput}
                        onChange={(e) => setCodigoInput(e.target.value.toUpperCase())}
                        placeholder="Ej. 019200997J"
                        maxLength={10}
                        className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-4 py-2.5 text-sm font-mono uppercase tracking-wider text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                      />
                    </div>
                    <p className="text-[11px] text-gray-500">
                      9 dígitos seguidos de la letra final.
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
                    <Link
                      href="/dashboard/expedientes"
                      onClick={() => setModalCodigoAbierto(false)}
                      className="text-xs font-medium text-gray-500 hover:text-[#123C6A] transition-colors whitespace-nowrap"
                    >
                      Ver listado completo →
                    </Link>

                    <div className="flex items-center gap-3">
                      <button
                        type="button"
                        onClick={() => setModalCodigoAbierto(false)}
                        className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={validandoCodigo}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2880C5] text-white text-xs font-semibold shadow-sm hover:bg-[#1E73BE] disabled:opacity-60 transition-colors whitespace-nowrap"
                      >
                        {validandoCodigo ? (
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Search className="w-3.5 h-3.5" />
                        )}
                        <span>{validandoCodigo ? 'Consultando...' : 'Consultar estado'}</span>
                      </button>
                    </div>
                  </div>
                </form>
              ) : resultadoValidacion.tipo === 'EXISTENTE' &&
                resultadoValidacion.expediente ? (
                <div className="space-y-5">
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-gray-500">
                        Expediente en curso
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-[#EAF3FB] border border-[#C2DDF2] text-[#0B2B5A] font-mono text-xs font-bold">
                        {resultadoValidacion.expediente.codigoExpediente}
                      </span>
                    </div>
                    <div>
                      <p className="text-sm font-bold text-gray-900">
                        {resultadoValidacion.nombreEstudiante}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5">
                        {resultadoValidacion.codigo} ·{' '}
                        {resultadoValidacion.expediente.escuelaProfesional.nombre.replace(
                          'Escuela Profesional de ',
                          '',
                        )}
                      </p>
                    </div>
                    <div className="pt-2 border-t border-gray-200/70 flex items-center justify-between text-xs">
                      <span className="text-gray-500">Etapa actual</span>
                      <span className="font-semibold text-[#123C6A]">
                        Paso {resultadoValidacion.expediente.pasoActual} de 7
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResultadoValidacion(null);
                        setCodigoInput('');
                      }}
                      className="px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      Otro código
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const expId = resultadoValidacion.expediente?.id;
                        const codExp = resultadoValidacion.expediente?.codigoExpediente;
                        setModalCodigoAbierto(false);
                        if (expId) {
                          mostrarEsperaGlobal(
                            `Abriendo ${codExp || 'expediente'}...`,
                            'Cargando ficha y resoluciones del trámite.',
                          );
                          router.push(`/dashboard/expedientes/${expId}`);
                        }
                      }}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2880C5] text-white text-xs font-semibold shadow-sm hover:bg-[#1E73BE] transition-colors"
                    >
                      <span>Continuar expediente</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-5">
                  <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-2">
                    <div className="flex items-center gap-2 text-emerald-700 text-xs font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0" />
                      <span>Disponible para apertura</span>
                    </div>
                    {resultadoValidacion.nombreEstudiante ? (
                      <div>
                        <p className="text-sm font-bold text-gray-900">
                          {resultadoValidacion.nombreEstudiante}
                        </p>
                        <p className="text-xs text-gray-500 mt-0.5">
                          Código <span className="font-mono">{resultadoValidacion.codigo}</span> · Datos listos en el padrón
                        </p>
                      </div>
                    ) : (
                      <p className="text-xs text-gray-600">
                        El código{' '}
                        <span className="font-mono font-bold text-[#123C6A]">
                          {resultadoValidacion.codigo}
                        </span>{' '}
                        no tiene expediente activo.
                      </p>
                    )}
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setResultadoValidacion(null);
                        setCodigoInput('');
                      }}
                      className="px-3.5 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                    >
                      Otro código
                    </button>

                    {puedeCrearExpediente ? (
                      <button
                        type="button"
                        onClick={() => {
                          const cod = resultadoValidacion.codigo;
                          setModalCodigoAbierto(false);
                          mostrarEsperaGlobal(
                            'Preparando formulario...',
                            'Abriendo registro de nuevo expediente.',
                          );
                          router.push(
                            `/dashboard/expedientes?crearCodigo=${encodeURIComponent(cod)}`,
                          );
                        }}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2880C5] text-white text-xs font-semibold shadow-sm hover:bg-[#1E73BE] transition-colors"
                      >
                        <Plus className="w-3.5 h-3.5" />
                        <span>Crear expediente</span>
                      </button>
                    ) : (
                      <span className="text-[11px] text-gray-500">
                        Solo Secretaría Académica, Administrativo o Admin pueden crear expedientes.
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
