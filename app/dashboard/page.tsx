// Archivo: app/dashboard/page.tsx
'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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
  Building2,
  Lock,
  PanelLeft,
  Award,
  UserCheck,
  Plus,
  ArrowRight,
  Brain,
  Stethoscope,
  HeartPulse,
  Smile,
  Baby,
  Microscope,
} from 'lucide-react';
import { apiFetch } from '@/lib/api';
import { useSidebar } from './sidebar-context';

interface AutoridadFacultad {
  id: string;
  nombresCompletos: string;
  gradoTitulo: string;
  correo: string;
  iniciales: string;
}

interface ConfiguracionInicioResponse {
  decanoFirmante: AutoridadFacultad | null;
  secretariaAcademica?: AutoridadFacultad | null;
}

interface EscuelaBadge {
  nombre: string;
  icono: React.ElementType;
  clases: string;
}

const ESCUELAS_FCSA: EscuelaBadge[] = [
  {
    nombre: 'Medicina Humana',
    icono: Stethoscope,
    clases: 'bg-blue-100/80 text-[#123C6A] border-blue-200',
  },
  {
    nombre: 'Enfermería',
    icono: HeartPulse,
    clases: 'bg-amber-100/80 text-amber-800 border-amber-200',
  },
  {
    nombre: 'Psicología',
    icono: Brain,
    clases: 'bg-emerald-100/80 text-emerald-800 border-emerald-200',
  },
  {
    nombre: 'Estomatología',
    icono: Smile,
    clases: 'bg-rose-100/80 text-rose-800 border-rose-200',
  },
  {
    nombre: 'Obstetricia',
    icono: Baby,
    clases: 'bg-fuchsia-100/80 text-fuchsia-800 border-fuchsia-200',
  },
  {
    nombre: 'Tecnología Médica',
    icono: Microscope,
    clases: 'bg-cyan-100/80 text-cyan-800 border-cyan-200',
  },
];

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
  const { sidebarAbierto, toggleSidebar } = useSidebar();

  const [pendientesFirma, setPendientesFirma] = useState<number | null>(null);
  const [decanoActual, setDecanoActual] = useState<AutoridadFacultad | null>(null);
  const [secretariaActual, setSecretariaActual] = useState<AutoridadFacultad | null>(null);
  const [cargandoDatos, setCargandoDatos] = useState(true);

  useEffect(() => {
    let activo = true;

    const cargarDatosInicio = async () => {
      const [firmasResp, configResp] = await Promise.allSettled([
        apiFetch<Array<{ id: string }>>('/firmas/pendientes', {
          servicio: 'firmas',
        }),
        apiFetch<ConfiguracionInicioResponse>('/configuracion', {
          servicio: 'titulacion',
        }),
      ]);

      if (!activo) return;

      if (firmasResp.status === 'fulfilled' && Array.isArray(firmasResp.value)) {
        setPendientesFirma(firmasResp.value.length);
      } else {
        setPendientesFirma(0);
      }

      if (configResp.status === 'fulfilled' && configResp.value) {
        setDecanoActual(configResp.value.decanoFirmante ?? null);
        setSecretariaActual(configResp.value.secretariaAcademica ?? null);
      }

      setCargandoDatos(false);
    };

    void cargarDatosInicio();
    return () => {
      activo = false;
    };
  }, []);

  const hayPendientesFirma = (pendientesFirma ?? 0) > 0;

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

        {/* Título alineado a la identidad UAC */}
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#123C6A] tracking-tight">
            Resumen General
          </h1>
          <p className="text-sm sm:text-base text-gray-500 mt-1 max-w-3xl">
            Gestión de resoluciones de titulación — Facultad de Ciencias de la Salud.
          </p>
        </div>
      </div>

      {/* 2. Accesos Principales (5 Tarjetas Estilo Inicio) */}
      <div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 w-full">
          {/* 1. Gestionar Expedientes */}
          <Link
            href="/dashboard/expedientes"
            className="group flex flex-col items-center justify-between p-5 bg-[#F0FBFF] border border-[#86E5FC] rounded-2xl hover:shadow-md hover:border-[#123C6A]/40 transition-all text-center"
          >
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                <FolderPlus className="w-6 h-6 text-[#123C6A]" />
              </div>
              <h3 className="text-sm font-bold text-[#123C6A]">
                Gestionar Expedientes
              </h3>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl bg-[#123C6A] text-white text-xs font-semibold shadow-xs group-hover:bg-[#0D2D50] transition-colors">
              <Plus className="w-3.5 h-3.5" />
              <span>Abrir módulo</span>
            </span>
          </Link>

          {/* 2. Resoluciones Pendientes de Firma (Dinámica) */}
          <Link
            href="/dashboard/firmas"
            className={`group flex flex-col items-center justify-between p-5 border rounded-2xl hover:shadow-md transition-all text-center ${
              hayPendientesFirma
                ? 'bg-amber-50/70 border-amber-200 hover:border-amber-300'
                : 'bg-emerald-50/60 border-emerald-200 hover:border-emerald-300'
            }`}
          >
            <div className="flex flex-col items-center">
              <div className="flex items-center gap-2.5 mb-2">
                <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center shadow-sm group-hover:scale-110 transition-transform">
                  <FileSignature
                    className={`w-5 h-5 ${
                      hayPendientesFirma ? 'text-amber-600' : 'text-emerald-600'
                    }`}
                  />
                </div>
                <span
                  className={`text-3xl font-extrabold tabular-nums ${
                    hayPendientesFirma ? 'text-amber-700' : 'text-emerald-700'
                  }`}
                >
                  {pendientesFirma === null ? '—' : pendientesFirma}
                </span>
              </div>
              <h3 className="text-sm font-bold text-gray-900">
                Pendientes de Firma
              </h3>
            </div>
            <span
              className={`mt-3 inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-xs font-semibold shadow-xs transition-colors ${
                hayPendientesFirma
                  ? 'bg-amber-600 text-white group-hover:bg-amber-700'
                  : 'bg-emerald-600 text-white group-hover:bg-emerald-700'
              }`}
            >
              <span>Validar firmas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {/* 3. Gestionar Docentes */}
          <Link
            href="/dashboard/docentes"
            className="group flex flex-col items-center justify-between p-5 bg-blue-50/50 border border-blue-100 rounded-2xl hover:shadow-md hover:border-blue-200 transition-all text-center"
          >
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                <GraduationCap className="w-6 h-6 text-[#1E73BE]" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">
                Gestionar Docentes
              </h3>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-[#123C6A] group-hover:translate-x-0.5 transition-transform">
              <span>Ir a docentes</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {/* 4. Gestionar Estudiantes */}
          <Link
            href="/dashboard/estudiantes"
            className="group flex flex-col items-center justify-between p-5 bg-teal-50/50 border border-teal-100 rounded-2xl hover:shadow-md hover:border-teal-200 transition-all text-center"
          >
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                <Users className="w-6 h-6 text-teal-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">
                Gestionar Estudiantes
              </h3>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 group-hover:translate-x-0.5 transition-transform">
              <span>Ir a estudiantes</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>

          {/* 5. Gestionar Plantillas */}
          <Link
            href="/dashboard/plantillas"
            className="group flex flex-col items-center justify-between p-5 bg-indigo-50/50 border border-indigo-100 rounded-2xl hover:shadow-md hover:border-indigo-200 transition-all text-center"
          >
            <div className="flex flex-col items-center">
              <div className="w-12 h-12 bg-white rounded-xl flex items-center justify-center shadow-sm mb-3 group-hover:scale-110 transition-transform">
                <FileText className="w-6 h-6 text-indigo-600" />
              </div>
              <h3 className="text-sm font-bold text-gray-900">
                Gestionar Plantillas
              </h3>
            </div>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-semibold text-indigo-700 group-hover:translate-x-0.5 transition-transform">
              <span>Ver plantillas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </span>
          </Link>
        </div>
      </div>

      {/* 3. Grid de Información Inferior */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 w-full">
        {/* Columna Izquierda: Tecnologías + Propiedad y Licenciamiento */}
        <div className="space-y-6">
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

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700 font-semibold mb-1">
                  <Server className="w-4 h-4 text-[#123C6A]" /> Backend
                </div>
                <p className="text-xs text-gray-500">NestJS (Microservicios)</p>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700 font-semibold mb-1">
                  <Code className="w-4 h-4 text-[#123C6A]" /> Frontend
                </div>
                <p className="text-xs text-gray-500">Next.js 16 + TypeScript</p>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700 font-semibold mb-1">
                  <Database className="w-4 h-4 text-[#123C6A]" /> Base de Datos
                </div>
                <p className="text-xs text-gray-500">PostgreSQL + Prisma ORM</p>
              </div>

              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
                <div className="flex items-center gap-2 text-gray-700 font-semibold mb-1">
                  <Palette className="w-4 h-4 text-[#123C6A]" /> Estilo
                </div>
                <p className="text-xs text-gray-500">TailwindCSS</p>
              </div>
            </div>
          </div>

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
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 text-sm text-gray-600 space-y-2">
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

        {/* Columna Derecha: Facultad de Ciencias de la Salud + Contacto */}
        <div className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#86E5FC]/30 rounded-xl flex items-center justify-center">
                <Building2 className="w-5 h-5 text-[#123C6A]" />
              </div>
              <div>
                <h3 className="text-base font-bold text-[#123C6A]">
                  Facultad de Ciencias de la Salud
                </h3>
                <p className="text-xs text-gray-500">
                  Autoridades vigentes y escuelas profesionales
                </p>
              </div>
            </div>

            {/* Autoridades Vigentes */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="bg-[#F0FBFF] border border-[#86E5FC]/70 rounded-xl p-3.5 flex items-start gap-3">
                <div className="w-9 h-9 bg-white rounded-lg flex items-center justify-center shadow-xs shrink-0 mt-0.5">
                  <Award className="w-4 h-4 text-[#123C6A]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-[#123C6A]/80 uppercase tracking-wide">
                    Decano Actual
                  </p>
                  <p className="text-sm font-bold text-gray-900 leading-snug mt-0.5">
                    {cargandoDatos ? 'Cargando...' : formatearAutoridad(decanoActual)}
                  </p>
                </div>
              </div>

              <div className="bg-gray-50 border border-gray-200/80 rounded-xl p-3.5 flex items-start gap-3">
                <div className="w-9 h-9 bg-white rounded-lg flex items-center justify-center shadow-xs shrink-0 mt-0.5">
                  <UserCheck className="w-4 h-4 text-[#1E73BE]" />
                </div>
                <div className="min-w-0">
                  <p className="text-[11px] font-semibold text-gray-500 uppercase tracking-wide">
                    Secretaría Académica
                  </p>
                  <p className="text-sm font-bold text-gray-900 leading-snug mt-0.5">
                    {cargandoDatos
                      ? 'Cargando...'
                      : formatearAutoridad(secretariaActual)}
                  </p>
                </div>
              </div>
            </div>

            {/* 6 Escuelas Profesionales con íconos temáticos */}
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
              <p className="text-xs font-semibold text-gray-700 mb-3 uppercase tracking-wide">
                Escuelas Profesionales ({ESCUELAS_FCSA.length})
              </p>
              <div className="flex flex-wrap gap-2">
                {ESCUELAS_FCSA.map((esc) => {
                  const Icono = esc.icono;
                  return (
                    <span
                      key={esc.nombre}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium border ${esc.clases}`}
                    >
                      <Icono className="w-3.5 h-3.5 shrink-0" />
                      <span>{esc.nombre}</span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="bg-white border border-gray-200 rounded-2xl p-6 shadow-sm">
            <div className="flex items-center gap-3 mb-5">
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

            <div className="mb-5">
              <p className="text-sm font-bold text-gray-900">Arnold Alfaro Torres</p>
              <p className="text-xs text-gray-500">
                Desarrollo de software e innovación tecnológica
              </p>
            </div>

            <div className="space-y-3 text-sm text-gray-600">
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
        </div>
      </div>

      <div className="text-center pt-4 pb-2">
        <p className="text-xs text-gray-400">
          © {new Date().getFullYear()} - Todos los derechos reservados.
        </p>
      </div>
    </div>
  );
}
