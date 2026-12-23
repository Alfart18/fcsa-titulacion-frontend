// Archivo: app/dashboard/auditoria/page.tsx
'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import {
  ShieldAlert,
  Search,
  RefreshCw,
  Eye,
  CheckCircle2,
  AlertTriangle,
  FileCode2,
  Lock,
  X,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  apiFetch,
  ApiError,
  obtenerUsuarioSesion,
  RolUsuario,
  UsuarioSesion,
} from '@/lib/api';
import { useSidebar } from '../sidebar-context';
import { FranjaTahuantinsuyo } from '@/components/uac-ui';

interface UsuarioAuditoriaResumen {
  id?: string;
  nombresCompletos: string;
  correo?: string;
  rol: string;
}

interface EventoAuditoria {
  id: string;
  usuarioId: string;
  inicialesUsuario: string;
  accion: string;
  entidad: string;
  entidadId: string | null;
  expedienteId: string | null;
  resolucionId: string | null;
  detalle: Record<string, unknown> | null;
  fechaHora: string;
  usuario?: UsuarioAuditoriaResumen;
}

interface MetaPaginacionAuditoria {
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}

interface ListaAuditoriaPaginadaResponse {
  data: EventoAuditoria[];
  meta: MetaPaginacionAuditoria;
}

type OrigenAuditoria = 'identidad' | 'titulacion';

const ROLES_AUDITORIA_GLOBAL: RolUsuario[] = [
  'ADMIN',
  'DECANO',
  'SECRETARIA_ACADEMICA',
];

const LIMITE_PAGINA_TITULACION = 20;

export default function AuditoriaGlobalPage() {
  const { sidebarAbierto, toggleSidebar } = useSidebar();

  const [usuarioSesion, setUsuarioSesion] = useState<UsuarioSesion | null>(null);
  const [origen, setOrigen] = useState<OrigenAuditoria>('identidad');
  const [eventos, setEventos] = useState<EventoAuditoria[]>([]);
  const [metaPaginacion, setMetaPaginacion] =
    useState<MetaPaginacionAuditoria | null>(null);
  const [cargando, setCargando] = useState(true);

  // Filtros en cliente (Identidad)
  const [busqueda, setBusqueda] = useState('');
  const [accionFiltro, setAccionFiltro] = useState('');
  const [operadorFiltro, setOperadorFiltro] = useState('');

  // Filtros de servidor (Titulación - paginado, solo ADMIN)
  const [entidadServidor, setEntidadServidor] = useState('');
  const [accionServidor, setAccionServidor] = useState('');
  const [fechaDesde, setFechaDesde] = useState('');
  const [fechaHasta, setFechaHasta] = useState('');
  const [pagina, setPagina] = useState(1);

  // Modal de Inspección Forense JSONB
  const [eventoSeleccionado, setEventoSeleccionado] =
    useState<EventoAuditoria | null>(null);

  const cargarAuditoriaIdentidad = useCallback(async () => {
    setCargando(true);
    try {
      const data = await apiFetch<EventoAuditoria[]>('/admin/auditoria', {
        servicio: 'identidad',
      });
      setEventos(Array.isArray(data) ? data : []);
      setMetaPaginacion(null);
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.message);
      } else {
        toast.error('No se pudo cargar la bitácora de identidad.');
      }
    } finally {
      setCargando(false);
    }
  }, []);

  const cargarAuditoriaTitulacion = useCallback(
    async (paginaObjetivo: number) => {
      setCargando(true);
      try {
        const params = new URLSearchParams();
        params.set('page', String(paginaObjetivo));
        params.set('limit', String(LIMITE_PAGINA_TITULACION));
        if (entidadServidor.trim()) params.set('entidad', entidadServidor.trim());
        if (accionServidor.trim()) params.set('accion', accionServidor.trim());
        if (fechaDesde) params.set('fechaDesde', fechaDesde);
        if (fechaHasta) params.set('fechaHasta', fechaHasta);

        const respuesta = await apiFetch<ListaAuditoriaPaginadaResponse>(
          `/auditoria?${params.toString()}`,
          { servicio: 'titulacion' },
        );
        setEventos(Array.isArray(respuesta.data) ? respuesta.data : []);
        setMetaPaginacion(respuesta.meta ?? null);
      } catch (err) {
        if (err instanceof ApiError) {
          toast.error(err.message);
        } else {
          toast.error('No se pudo cargar la bitácora de titulación.');
        }
      } finally {
        setCargando(false);
      }
    },
    [accionServidor, entidadServidor, fechaDesde, fechaHasta],
  );

  useEffect(() => {
    const sesion = obtenerUsuarioSesion();
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUsuarioSesion(sesion);
    if (sesion && ROLES_AUDITORIA_GLOBAL.includes(sesion.rol)) {
      if (sesion.rol === 'SECRETARIA_ACADEMICA') {
        setOrigen('titulacion');
        cargarAuditoriaTitulacion(1);
      } else {
        cargarAuditoriaIdentidad();
      }
    } else {
      setCargando(false);
    }
  }, [cargarAuditoriaIdentidad, cargarAuditoriaTitulacion]);

  const cambiarOrigen = (nuevoOrigen: OrigenAuditoria) => {
    if (nuevoOrigen === origen) return;
    setOrigen(nuevoOrigen);
    setBusqueda('');
    setAccionFiltro('');
    setOperadorFiltro('');
    if (nuevoOrigen === 'identidad') {
      cargarAuditoriaIdentidad();
    } else {
      setPagina(1);
      cargarAuditoriaTitulacion(1);
    }
  };

  const handleRefrescar = () => {
    if (origen === 'identidad') {
      cargarAuditoriaIdentidad();
    } else {
      cargarAuditoriaTitulacion(pagina);
    }
  };

  const handleAplicarFiltrosTitulacion = (e: React.FormEvent) => {
    e.preventDefault();
    setPagina(1);
    cargarAuditoriaTitulacion(1);
  };

  const handleCambiarPagina = (nuevaPagina: number) => {
    setPagina(nuevaPagina);
    cargarAuditoriaTitulacion(nuevaPagina);
  };

  if (usuarioSesion && !ROLES_AUDITORIA_GLOBAL.includes(usuarioSesion.rol)) {
    return (
      <div className="space-y-6 pb-12 w-full">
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
          <span className="font-medium text-gray-800">Auditoría Global</span>
        </nav>

        <div className="bg-white rounded-2xl border border-rose-200 shadow-sm p-10 text-center max-w-lg mx-auto my-12 space-y-3">
          <div className="w-12 h-12 rounded-xl bg-rose-50 flex items-center justify-center mx-auto">
            <Lock className="w-6 h-6 text-rose-600" />
          </div>
          <h2 className="text-base font-bold text-gray-900">
            Acceso Restringido por Matriz RBAC
          </h2>
          <p className="text-xs text-gray-600 leading-relaxed">
            El módulo de <b>Auditoría Global Inmutable</b> está reservado
            exclusivamente para los roles de <b>ADMIN</b>, <b>DECANO</b> y{' '}
            <b>SECRETARIA_ACADEMICA</b>.
          </p>
        </div>
      </div>
    );
  }

  const puedeVerAuditoriaCompleta =
    usuarioSesion?.rol === 'ADMIN' || usuarioSesion?.rol === 'DECANO';

  const accionesUnicas = Array.from(new Set(eventos.map((e) => e.accion)));
  const operadoresUnicos = Array.from(
    new Set(eventos.map((e) => e.inicialesUsuario)),
  );

  const eventosFiltrados = eventos.filter((ev) => {
    if (accionFiltro && ev.accion !== accionFiltro) return false;
    if (operadorFiltro && ev.inicialesUsuario !== operadorFiltro) return false;
    if (!busqueda.trim()) return true;

    const q = busqueda.toLowerCase();
    const jsonStr = JSON.stringify(ev.detalle ?? {}).toLowerCase();
    return (
      ev.accion.toLowerCase().includes(q) ||
      ev.entidad.toLowerCase().includes(q) ||
      ev.inicialesUsuario.toLowerCase().includes(q) ||
      (ev.usuario?.nombresCompletos?.toLowerCase().includes(q) ?? false) ||
      jsonStr.includes(q)
    );
  });

  const totalRechazosFirma = eventos.filter(
    (e) => e.accion === 'RECHAZO_VALIDACION_FIRMA_PDF',
  ).length;
  const totalDse = eventos.filter((e) => e.accion === 'DEJAR_SIN_EFECTO').length;
  const totalFirmasValidas = eventos.filter(
    (e) => e.accion === 'VALIDACION_FIRMA_PDF',
  ).length;

  const badgeColorPorAccion = (accion: string) => {
    if (accion.includes('RECHAZO') || accion.includes('DEJAR_SIN_EFECTO')) {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (accion.includes('VALIDACION_FIRMA') || accion.includes('CREAR')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (
      accion.includes('CAMBIO') ||
      accion.includes('REGENERAR') ||
      accion.includes('ACTUALIZAR')
    ) {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return 'bg-[#EAF3FB] text-[#123C6A] border-[#C2DDF2]';
  };

  return (
    <div className="space-y-6 pb-12 w-full">
      {/* 1. Header con Breadcrumbs y Toggle de Sidebar */}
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
          <span className="font-medium text-gray-800">Auditoría Global</span>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#123C6A] tracking-tight">
              Auditoría
            </h1>
            <p className="text-sm sm:text-base text-gray-500 mt-1 max-w-3xl">
              Historial de accesos, emisiones y validaciones de firma.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {puedeVerAuditoriaCompleta && (
              <div className="inline-flex rounded-2xl border border-gray-200 bg-white p-1.5 text-xs shadow-sm">
                <button
                  type="button"
                  onClick={() => cambiarOrigen('identidad')}
                  className={`px-3.5 py-1.5 rounded-xl font-semibold transition-colors ${
                    origen === 'identidad'
                      ? 'bg-[#2880C5] text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Accesos y usuarios
                </button>
                <button
                  type="button"
                  onClick={() => cambiarOrigen('titulacion')}
                  className={`px-3.5 py-1.5 rounded-xl font-semibold transition-colors ${
                    origen === 'titulacion'
                      ? 'bg-[#2880C5] text-white shadow-xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  Trámites y firmas
                </button>
              </div>
            )}

            <button
              type="button"
              onClick={handleRefrescar}
              disabled={cargando}
              className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 py-2.5 text-xs font-semibold text-gray-700 shadow-sm hover:bg-gray-50 transition-colors disabled:opacity-60"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? 'animate-spin' : ''}`}
              />
              <span>Actualizar</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Resumen compacto (Estilo tarjetas pastel de Inicio) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#F4F9FD] border border-[#C2DDF2] rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-gray-600">
              {metaPaginacion ? 'Total registros' : 'Registros cargados'}
            </p>
            <p className="text-2xl font-bold text-[#123C6A] mt-1 tabular-nums">
              {metaPaginacion ? metaPaginacion.total : eventos.length}
            </p>
          </div>
          <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center shadow-sm shrink-0">
            <ShieldAlert className="w-5 h-5 text-[#123C6A]" />
          </div>
        </div>

        <div className="bg-emerald-50/50 border border-emerald-100 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-gray-600">Firmas validadas</p>
            <p className="text-2xl font-bold text-emerald-700 mt-1 tabular-nums">
              {totalFirmasValidas}
            </p>
          </div>
          <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center shadow-sm shrink-0">
            <CheckCircle2 className="w-5 h-5 text-emerald-600" />
          </div>
        </div>

        <div className="bg-rose-50/50 border border-rose-100 rounded-2xl p-5 flex items-center justify-between gap-4">
          <div>
            <p className="text-xs font-medium text-gray-600">Rechazos y DSE</p>
            <p className="text-xl font-bold text-rose-700 mt-1 tabular-nums">
              {totalRechazosFirma} rechazos · {totalDse} DSE
            </p>
          </div>
          <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center shadow-sm shrink-0">
            <AlertTriangle className="w-5 h-5 text-rose-600" />
          </div>
        </div>
      </div>

      {/* 3. Barra de Filtros */}
      {origen === 'identidad' ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-6 relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Buscar por entidad, acción, detalle u operador..."
              className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
            />
          </div>

          <div className="md:col-span-4">
            <select
              value={accionFiltro}
              onChange={(e) => setAccionFiltro(e.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
            >
              <option value="">Todas las acciones ({accionesUnicas.length})</option>
              {accionesUnicas.map((acc) => (
                <option key={acc} value={acc}>
                  {acc}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={operadorFiltro}
              onChange={(e) => setOperadorFiltro(e.target.value)}
              className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-xs font-mono focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
            >
              <option value="">Operador: Todos</option>
              {operadoresUnicos.map((op) => (
                <option key={op} value={op}>
                  /{op}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : (
        <form
          onSubmit={handleAplicarFiltrosTitulacion}
          className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
        >
          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Entidad
            </label>
            <input
              type="text"
              value={entidadServidor}
              onChange={(e) => setEntidadServidor(e.target.value)}
              placeholder="Ej. resoluciones, libros"
              maxLength={60}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
            />
          </div>

          <div className="md:col-span-3">
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Acción
            </label>
            <input
              type="text"
              value={accionServidor}
              onChange={(e) => setAccionServidor(e.target.value)}
              placeholder="Ej. EMITIR_RESOLUCION"
              maxLength={50}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Desde
            </label>
            <input
              type="date"
              value={fechaDesde}
              onChange={(e) => setFechaDesde(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-gray-600 mb-1">
              Hasta
            </label>
            <input
              type="date"
              value={fechaHasta}
              onChange={(e) => setFechaHasta(e.target.value)}
              className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-xs focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
            />
          </div>

          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={cargando}
              className="w-full rounded-xl bg-[#2880C5] text-white px-3 py-2.5 text-xs font-semibold hover:bg-[#1E73BE] shadow-sm transition-colors disabled:opacity-60"
            >
              Consultar
            </button>
          </div>
        </form>
      )}

      {/* 4. Tabla de Eventos de Auditoría */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
                <th className="py-3 px-3">Fecha</th>
                <th className="py-3 px-3">Usuario</th>
                <th className="py-3 px-3">Acción</th>
                <th className="py-3 px-3">Módulo</th>
                <th className="py-3 px-3">Detalle</th>
                <th className="py-3 px-3 text-right">Ver</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {eventosFiltrados.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-gray-400 italic"
                  >
                    {cargando
                      ? 'Cargando bitácora de auditoría...'
                      : 'No se encontraron registros con los filtros aplicados.'}
                  </td>
                </tr>
              ) : (
                eventosFiltrados.map((ev) => (
                  <tr
                    key={ev.id}
                    className="hover:bg-gray-50/80 transition-colors"
                  >
                    <td className="py-3 px-3 font-mono text-[11px] text-gray-600 whitespace-nowrap">
                      {new Date(ev.fechaHora).toLocaleString('es-PE')}
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-col gap-0.5">
                        <span className="inline-block w-fit px-2 py-0.5 rounded-md bg-[#EAF3FB] border border-[#C2DDF2] font-mono text-xs font-semibold text-[#123C6A]">
                          /{ev.inicialesUsuario}
                        </span>
                        {ev.usuario?.nombresCompletos && (
                          <span className="text-[11px] text-gray-500 truncate max-w-[140px]">
                            {ev.usuario.nombresCompletos}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`inline-block px-2 py-0.5 rounded-md border text-[10px] font-bold font-mono ${badgeColorPorAccion(
                          ev.accion,
                        )}`}
                      >
                        {ev.accion}
                      </span>
                    </td>
                    <td className="py-3 px-3 font-mono text-[11px] text-gray-600">
                      {ev.entidad}
                    </td>
                    <td className="py-3 px-2.5 max-w-[130px] xl:max-w-xs truncate font-mono text-[11px] text-gray-600">
                      {JSON.stringify(ev.detalle ?? {})}
                    </td>
                    <td className="py-3 px-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => setEventoSeleccionado(ev)}
                        className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-[#C2DDF2] bg-[#EAF3FB] text-[#123C6A] text-xs font-semibold hover:bg-[#D9E9F7] transition-colors"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        <span>Detalle</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación para Titulación */}
        {metaPaginacion && metaPaginacion.totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-xs text-gray-600 bg-gray-50/50">
            <span>
              Página <b>{metaPaginacion.page}</b> de{' '}
              <b>{metaPaginacion.totalPages}</b> ({metaPaginacion.total} registros)
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={pagina <= 1 || cargando}
                onClick={() => handleCambiarPagina(pagina - 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold hover:bg-gray-50 disabled:opacity-50"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                disabled={pagina >= metaPaginacion.totalPages || cargando}
                onClick={() => handleCambiarPagina(pagina + 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-gray-200 bg-white font-semibold hover:bg-gray-50 disabled:opacity-50"
              >
                <span>Siguiente</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* 5. Modal de Detalle del Evento */}
      {eventoSeleccionado && (
        <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full shadow-2xl border border-gray-200 overflow-hidden">
            <FranjaTahuantinsuyo />
            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-[#EAF3FB] flex items-center justify-center">
                  <FileCode2 className="w-5 h-5 text-[#123C6A]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123C6A]">
                    Detalle de auditoría — #{eventoSeleccionado.id}
                  </h3>
                  <p className="text-xs text-gray-500">
                    Acción: {eventoSeleccionado.accion} · Operador: /
                    {eventoSeleccionado.inicialesUsuario}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEventoSeleccionado(null)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 bg-gray-50 p-4 rounded-xl border border-gray-100">
                <div>
                  <span className="text-[11px] font-semibold text-gray-500 block">
                    Fecha y hora
                  </span>
                  <span className="font-mono font-semibold text-gray-800">
                    {new Date(eventoSeleccionado.fechaHora).toLocaleString('es-PE')}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-gray-500 block">
                    Módulo / Entidad
                  </span>
                  <span className="font-mono font-semibold text-gray-800">
                    {eventoSeleccionado.entidad}
                  </span>
                </div>
                <div>
                  <span className="text-[11px] font-semibold text-gray-500 block">
                    Operador responsable
                  </span>
                  <span className="font-mono font-semibold text-[#123C6A]">
                    /{eventoSeleccionado.inicialesUsuario}
                  </span>
                  {eventoSeleccionado.usuario && (
                    <span className="block text-[11px] text-gray-500 mt-0.5">
                      {eventoSeleccionado.usuario.nombresCompletos} (
                      {eventoSeleccionado.usuario.rol})
                    </span>
                  )}
                </div>
              </div>

              <div>
                <span className="text-xs font-semibold text-gray-600 block mb-1.5">
                  Datos registrados
                </span>
                <pre className="bg-slate-900 text-emerald-300 p-4 rounded-xl overflow-x-auto font-mono text-[11px] leading-relaxed max-h-80">
                  {JSON.stringify(eventoSeleccionado.detalle ?? {}, null, 2)}
                </pre>
              </div>

              <div className="flex justify-end pt-2 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setEventoSeleccionado(null)}
                  className="px-4 py-2.5 rounded-xl bg-[#2880C5] text-white font-semibold hover:bg-[#1E73BE] transition-colors"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
