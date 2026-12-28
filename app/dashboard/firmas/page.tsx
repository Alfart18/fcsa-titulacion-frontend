// Archivo: app/dashboard/firmas/page.tsx
'use client';

import React, { useEffect, useState, useRef, DragEvent, ChangeEvent } from 'react';
import Link from 'next/link';
import {
  FolderArchive,
  UploadCloud,
  FileText,
  CheckCircle2,
  XCircle,
  Trash2,
  RefreshCw,
  ShieldCheck,
  AlertTriangle,
  Download,
  Eye,
  Loader2,
  ExternalLink,
  Search,
  ChevronRight,
  PanelLeft,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  abrirPdfAutenticado,
  apiFetch,
  ApiError,
  descargarZipPendientesApi,
  MicroservicioDestino,
  obtenerUsuarioSesion,
  UsuarioSesion,
} from '@/lib/api';
import { useSidebar } from '../sidebar-context';
import { mostrarEsperaGlobal } from '@/components/uac-ui';
import { formatearMayusculasVisual } from '@/lib/tema-uac';

const ETIQUETA_TIPO_RESOLUCION: Record<string, string> = {
  ASESOR: 'Nombramiento de Asesor',
  DICTAMEN: 'Dictamen de Proyecto',
  INSCRIPCION: 'Inscripción de Proyecto',
  TERCER_DICT: 'Tercer Dictaminante',
  APTO: 'Apto para Título',
  FECHA_HORA: 'Fecha de Sustentación',
  TITULO: 'Título Profesional',
  COASESOR: 'Coasesor',
  CAMBIO_ASESOR: 'Cambio de Asesor',
  CAMBIO_TITULO: 'Cambio de Título',
  CAMBIO_DICTAMINANTE: 'Cambio de Dictaminante',
  DESISTIMIENTO: 'Desistimiento',
  DSE: 'Dejar Sin Efecto',
};

interface ResolucionPendienteItem {
  id: string;
  numeroCompleto: string;
  serie: 'ORD' | 'CF';
  tipo: string;
  fechaEmision: string;
  creadoEn?: string;
  anioNumeracion?: number;
  numeroCorrelativo?: number;
  nombreDecanoSnapshot: string;
  inicialesOperador?: string;
  usuarioEmisorId?: string;
  usuarioEmisor?: {
    id: string;
    nombresCompletos: string;
    correo?: string;
    iniciales: string;
  } | null;
  idTramiteControl: string;
  versionPdf: number;
  hashVersionGenerado: string;
  tesista?: {
    id: string;
    persona: {
      nombreCompleto: string;
      codigoUniversitario?: string | null;
    };
  } | null;
  expediente: {
    id: string;
    codigoExpediente: string;
    escuelaProfesional: {
      nombre: string;
    };
    tesistas?: Array<{
      id: string;
      estado: string;
      persona: {
        nombreCompleto: string;
        codigoUniversitario?: string | null;
      };
    }>;
  } | null;
}

function obtenerEstudiantesResolucion(item: ResolucionPendienteItem): string[] {
  if (item.tesista?.persona?.nombreCompleto) {
    return [item.tesista.persona.nombreCompleto];
  }
  const lista = item.expediente?.tesistas ?? [];
  const activos = lista.filter((t) => t.estado !== 'DESISTIDO');
  const fuente = activos.length > 0 ? activos : lista;
  return fuente
    .map((t) => t.persona?.nombreCompleto)
    .filter((n): n is string => Boolean(n && n.trim()));
}

interface ResultadoArchivoLote {
  nombreArchivo: string;
  origenZip?: string;
  sha256Archivo: string;
  exito: boolean;
  resolucionId?: string;
  numeroCompleto?: string;
  idTramiteDetectado?: string;
  metodoIdentificacion?:
    | 'NIVEL_1_METADATOS'
    | 'NIVEL_2_PIE_PAGINA_STREAM'
    | 'NIVEL_3_NUMERO_RESOLUCION';
  firmanteCertificado?: string;
  expedienteCerradoComoTitulado?: boolean;
  codigoError?: string;
  mensajeError?: string;
}

interface RespuestaValidacionLote {
  totalRecibidos: number;
  exitosos: number;
  fallidos: number;
  procesados: ResultadoArchivoLote[];
  errores: ResultadoArchivoLote[];
}

const POR_PAGINA = 7;

export default function FirmasLotesPage() {
  const { sidebarAbierto, toggleSidebar } = useSidebar();
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Estado de resoluciones pendientes (EMITIDO + VIGENTE)
  const [usuarioSesion, setUsuarioSesion] = useState<UsuarioSesion | null>(null);
  const [pendientes, setPendientes] = useState<ResolucionPendienteItem[]>([]);
  const [serieFiltro, setSerieFiltro] = useState<'' | 'ORD' | 'CF'>('');
  const [soloMias, setSoloMias] = useState(false);
  const [emisorFiltro, setEmisorFiltro] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [seleccionadosIds, setSeleccionadosIds] = useState<string[]>([]);
  const [paginaActual, setPaginaActual] = useState(1);
  const [cargandoPendientes, setCargandoPendientes] = useState(true);
  const [descargandoZip, setDescargandoZip] = useState(false);

  // Estado de la Bandeja Drag-and-Drop de archivos PDF
  const [archivosEnBandeja, setArchivosEnBandeja] = useState<File[]>([]);
  const [arrastrandoSobreZona, setArrastrandoSobreZona] = useState(false);
  const [validandoLote, setValidandoLote] = useState(false);
  const [resultadoLote, setResultadoLote] =
    useState<RespuestaValidacionLote | null>(null);

  const cargarPendientes = async () => {
    setCargandoPendientes(true);
    try {
      const query = serieFiltro ? `?serie=${serieFiltro}` : '';
      const data = await apiFetch<ResolucionPendienteItem[]>(
        `/firmas/pendientes${query}`,
        { servicio: 'firmas' },
      );
      setPendientes(data);
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudieron cargar las resoluciones pendientes de firma.');
    } finally {
      setCargandoPendientes(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const sesion = obtenerUsuarioSesion();
      setUsuarioSesion(sesion);
      if (sesion?.rol === 'ADMINISTRATIVO') {
        setSoloMias(true);
      }
    }, 0);

    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    cargarPendientes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serieFiltro]);

  const operadoresDisponibles = Array.from(
    new Map(
      pendientes
        .filter((p) => p.usuarioEmisor?.id || p.usuarioEmisorId)
        .map((p) => {
          const id = p.usuarioEmisor?.id || p.usuarioEmisorId || '';
          const nombre =
            p.usuarioEmisor?.nombresCompletos ||
            p.inicialesOperador ||
            'Operador';
          const iniciales =
            p.usuarioEmisor?.iniciales || p.inicialesOperador || '';
          return [id, { id, nombre, iniciales }] as const;
        }),
    ).values(),
  ).sort((a, b) => a.nombre.localeCompare(b.nombre));

  const esResolucionDelUsuario = (
    item: ResolucionPendienteItem,
    sesion: UsuarioSesion | null,
  ): boolean => {
    if (!sesion) return false;
    const emisorId = item.usuarioEmisor?.id || item.usuarioEmisorId;
    if (emisorId && emisorId === sesion.id) return true;
    const correoEmisor = item.usuarioEmisor?.correo?.trim().toLowerCase();
    const correoSesion = sesion.correo?.trim().toLowerCase();
    if (correoEmisor && correoSesion && correoEmisor === correoSesion) return true;
    const iniEmisor = (
      item.usuarioEmisor?.iniciales ||
      item.inicialesOperador ||
      ''
    )
      .trim()
      .toUpperCase();
    const iniSesion = (sesion.iniciales || '').trim().toUpperCase();
    return Boolean(iniEmisor && iniSesion && iniEmisor === iniSesion);
  };

  const cantidadMias = usuarioSesion
    ? pendientes.filter((p) => esResolucionDelUsuario(p, usuarioSesion)).length
    : 0;

  const pendientesFiltrados = [...pendientes]
    .filter((item) => {
      const emisorIdItem = item.usuarioEmisor?.id || item.usuarioEmisorId || '';
      if (soloMias && usuarioSesion) {
        if (!esResolucionDelUsuario(item, usuarioSesion)) return false;
      } else if (emisorFiltro) {
        if (emisorIdItem !== emisorFiltro) return false;
      }

      if (!busqueda.trim()) return true;
      const q = busqueda.toLowerCase();
      const tipoLegible = (ETIQUETA_TIPO_RESOLUCION[item.tipo] ?? item.tipo).toLowerCase();
      const emisorNombre = (
        item.usuarioEmisor?.nombresCompletos ||
        item.inicialesOperador ||
        ''
      ).toLowerCase();
      const emisorIniciales = (
        item.usuarioEmisor?.iniciales ||
        item.inicialesOperador ||
        ''
      ).toLowerCase();
      const estudiantesTexto = obtenerEstudiantesResolucion(item)
        .join(' ')
        .toLowerCase();
      return (
        item.numeroCompleto.toLowerCase().includes(q) ||
        item.tipo.toLowerCase().includes(q) ||
        tipoLegible.includes(q) ||
        estudiantesTexto.includes(q) ||
        emisorNombre.includes(q) ||
        emisorIniciales.includes(q) ||
        (item.expediente?.codigoExpediente.toLowerCase().includes(q) ?? false) ||
        (item.expediente?.escuelaProfesional?.nombre.toLowerCase().includes(q) ?? false)
      );
    })
    .sort((a, b) => {
      const fechaA = Date.parse(a.creadoEn || a.fechaEmision || '') || 0;
      const fechaB = Date.parse(b.creadoEn || b.fechaEmision || '') || 0;
      if (fechaB !== fechaA) return fechaB - fechaA;
      const anioDiff = (b.anioNumeracion ?? 0) - (a.anioNumeracion ?? 0);
      if (anioDiff !== 0) return anioDiff;
      return (b.numeroCorrelativo ?? 0) - (a.numeroCorrelativo ?? 0);
    });

  const idsVisiblesSet = new Set(pendientesFiltrados.map((p) => p.id));
  const seleccionadosVigentes = seleccionadosIds.filter((id) =>
    idsVisiblesSet.has(id),
  );
  const todosFiltradosSeleccionados =
    pendientesFiltrados.length > 0 &&
    pendientesFiltrados.every((p) => seleccionadosVigentes.includes(p.id));

  const toggleSeleccionFila = (id: string) => {
    setSeleccionadosIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSeleccionTodosFiltrados = () => {
    if (todosFiltradosSeleccionados) {
      setSeleccionadosIds((prev) => prev.filter((id) => !idsVisiblesSet.has(id)));
    } else {
      setSeleccionadosIds((prev) =>
        Array.from(new Set([...prev, ...pendientesFiltrados.map((p) => p.id)])),
      );
    }
  };

  const totalPaginas = Math.max(1, Math.ceil(pendientesFiltrados.length / POR_PAGINA));
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const inicioIndice = (paginaSegura - 1) * POR_PAGINA;
  const pendientesPagina = pendientesFiltrados.slice(
    inicioIndice,
    inicioIndice + POR_PAGINA,
  );

  // 1. Abrir o descargar PDF autenticado con manejo de errores
  const handleAbrirPdf = async (
    endpoint: string,
    servicio: MicroservicioDestino,
    descargar = false,
    nombreArchivo?: string,
  ) => {
    try {
      await abrirPdfAutenticado(endpoint, servicio, descargar, nombreArchivo);
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo obtener el documento PDF.');
    }
  };

  // 2. Descargar paquete ZIP masivo (seleccionadas, del personal filtrado o todas — sin límite de cantidad)
  const handleDescargarZipMasivo = async () => {
    setDescargandoZip(true);
    try {
      const haySeleccion = seleccionadosVigentes.length > 0;
      const hayBusquedaTexto = busqueda.trim().length > 0;

      await descargarZipPendientesApi({
        serie: serieFiltro || undefined,
        soloMias: !haySeleccion && soloMias ? true : undefined,
        usuarioEmisorId:
          !haySeleccion && !soloMias && emisorFiltro ? emisorFiltro : undefined,
        ids: haySeleccion
          ? seleccionadosVigentes
          : hayBusquedaTexto
            ? pendientesFiltrados.map((p) => p.id)
            : undefined,
      });

      const totalDescargado = haySeleccion
        ? seleccionadosVigentes.length
        : pendientesFiltrados.length;
      toast.success(
        `Paquete ZIP generado con ${totalDescargado} resolución(es) pendiente(s).`,
      );
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('Error al generar el paquete ZIP de pendientes.');
    } finally {
      setDescargandoZip(false);
    }
  };

  // 3. Gestión de archivos en la Bandeja Drag-and-Drop (PDFs hasta 10 MB o paquetes .ZIP hasta 150 MB, sin límite restrictivo de 25)
  const agregarArchivosABandeja = (nuevos: File[]) => {
    const MAX_PDF_BYTES = 10 * 1024 * 1024;
    const MAX_ZIP_BYTES = 150 * 1024 * 1024;
    const MAX_ARCHIVOS_LOTE = 500;
    const validos: File[] = [];
    for (const f of nuevos) {
      const esZip =
        f.name.toLowerCase().endsWith('.zip') ||
        f.type === 'application/zip' ||
        f.type === 'application/x-zip-compressed';
      const esPdf =
        f.name.toLowerCase().endsWith('.pdf') || f.type === 'application/pdf';

      if (!esPdf && !esZip) {
        toast.warning(`"${f.name}" no es un archivo .PDF ni .ZIP y fue omitido.`);
        continue;
      }
      if (esZip && f.size > MAX_ZIP_BYTES) {
        toast.warning(`El paquete "${f.name}" supera el límite de 150 MB y fue omitido.`);
        continue;
      }
      if (!esZip && f.size > MAX_PDF_BYTES) {
        toast.warning(`"${f.name}" supera el límite de 10 MB por PDF y fue omitido.`);
        continue;
      }
      validos.push(f);
    }
    setArchivosEnBandeja((prev) => {
      const mapa = new Map<string, File>();
      for (const f of prev) mapa.set(`${f.name}-${f.size}`, f);
      for (const f of validos) mapa.set(`${f.name}-${f.size}`, f);
      const lista = Array.from(mapa.values());
      if (lista.length > MAX_ARCHIVOS_LOTE) {
        toast.warning(`El límite máximo por envío es de ${MAX_ARCHIVOS_LOTE} archivos.`);
      }
      return lista.slice(0, MAX_ARCHIVOS_LOTE);
    });
  };

  const handleDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastrandoSobreZona(true);
  };

  const handleDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastrandoSobreZona(false);
  };

  const handleDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastrandoSobreZona(false);

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      const lista = Array.from(e.dataTransfer.files);
      agregarArchivosABandeja(lista);
    }
  };

  const handleFileInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const lista = Array.from(e.target.files);
      agregarArchivosABandeja(lista);
      e.target.value = '';
    }
  };

  const eliminarArchivoDeBandeja = (index: number) => {
    setArchivosEnBandeja((prev) => prev.filter((_, idx) => idx !== index));
  };

  const puedeSubirFirmados =
    usuarioSesion?.rol === 'DECANO' ||
    usuarioSesion?.rol === 'SECRETARIA_ACADEMICA' ||
    usuarioSesion?.rol === 'SECRETARIA_ADMINISTRATIVA';

  // 4. Enviar lote de PDFs al validador criptográfico (POST /api/firmas/validar-lote)
  const handleValidarLote = async () => {
    if (archivosEnBandeja.length === 0) {
      toast.error('Arrastre o seleccione al menos un archivo PDF o paquete .ZIP para validar.');
      return;
    }

    setValidandoLote(true);
    setResultadoLote(null);

    try {
      const formData = new FormData();
      for (const file of archivosEnBandeja) {
        formData.append('archivos', file);
      }

      const respuesta = await apiFetch<RespuestaValidacionLote>(
        '/firmas/validar-lote',
        {
          servicio: 'firmas',
          method: 'POST',
          body: formData,
        },
      );

      setResultadoLote(respuesta);

      if (respuesta.exitosos > 0 && respuesta.fallidos === 0) {
        toast.success(
          `Lote validado con éxito: ${respuesta.exitosos} resolución(es) pasaron a FIRMADO.`,
        );
        setArchivosEnBandeja([]);
      } else if (respuesta.exitosos > 0 && respuesta.fallidos > 0) {
        toast.warning(
          `Procesamiento parcial con aislamiento de fallos: ${respuesta.exitosos} exitosos y ${respuesta.fallidos} rechazados.`,
        );
        setArchivosEnBandeja([]);
      } else {
        toast.error(
          `Ningún archivo superó la validación criptográfica (${respuesta.fallidos} rechazados y auditados).`,
        );
      }

      await cargarPendientes();
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('Error al comunicarse con firmas-service (Puerto 4003).');
    } finally {
      setValidandoLote(false);
    }
  };

  const formatearTamano = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  };

  return (
    <div className="space-y-6 pb-12 w-full">
      {/* 1. Header con Breadcrumbs y Botón de Sidebar */}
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
          <span className="font-medium text-gray-800">Firmas</span>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#123C6A] tracking-tight">
              Firmas Digitales
            </h1>
            <p className="text-sm sm:text-base text-gray-500 mt-1 max-w-3xl">
              Descarga de resoluciones pendientes y recepción de documentos firmados.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <button
              type="button"
              onClick={cargarPendientes}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 h-10 text-[13px] font-semibold text-gray-700 shadow-xs hover:bg-gray-50 transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 text-gray-500 ${cargandoPendientes ? 'animate-spin' : ''}`}
              />
              <span>Actualizar</span>
            </button>

            <button
              type="button"
              onClick={handleDescargarZipMasivo}
              disabled={pendientesFiltrados.length === 0 || descargandoZip}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2880C5] px-4 h-10 text-[13px] font-semibold text-white shadow-sm hover:bg-[#1E73BE] disabled:opacity-50 transition-colors"
            >
              {descargandoZip ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <FolderArchive className="w-4 h-4" />
              )}
              <span>
                {seleccionadosVigentes.length > 0
                  ? `Descargar seleccionados (${seleccionadosVigentes.length})`
                  : soloMias
                    ? `Descargar mis ZIP (${pendientesFiltrados.length})`
                    : `Descargar ZIP (${pendientesFiltrados.length})`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* 2. GRILLA DE 2 COLUMNAS: PENDIENTES DE FIRMA | DRAG & DROP          */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* COLUMNA IZQUIERDA (8 Columnas en xl): Resoluciones en estado EMITIDO */}
        <div className="xl:col-span-8 bg-white rounded-2xl border border-gray-200 shadow-sm flex flex-col justify-between overflow-hidden">
          <div>
            {/* Cabecera de tarjeta y filtros */}
            <div className="p-5 border-b border-gray-100 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 bg-[#EAF3FB] rounded-xl flex items-center justify-center shrink-0">
                    <FileText className="w-4 h-4 text-[#123C6A]" />
                  </div>
                  <div>
                    <h2 className="text-base font-bold text-[#123C6A]">
                      Pendientes de firma
                    </h2>
                    <p className="text-xs text-gray-500">
                      Resoluciones emitidas listas para firmar en Tocapu
                    </p>
                  </div>
                </div>

                {usuarioSesion?.rol !== 'SECRETARIA_ADMINISTRATIVA' && (
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={() => {
                        setSoloMias(true);
                        setEmisorFiltro('');
                        setPaginaActual(1);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        soloMias
                          ? 'bg-[#2880C5] text-white shadow-xs'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Mis resoluciones ({cantidadMias})
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setSoloMias(false);
                        setPaginaActual(1);
                      }}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                        !soloMias
                          ? 'bg-[#2880C5] text-white shadow-xs'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                      }`}
                    >
                      Todas ({pendientes.length})
                    </button>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="relative flex-1 min-w-[200px]">
                  <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => {
                      setBusqueda(e.target.value);
                      setPaginaActual(1);
                    }}
                    placeholder="Buscar resolución, estudiante, escuela, tipo o personal..."
                    className="w-full h-10 rounded-xl border border-gray-300 bg-white pl-10 pr-3.5 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                  />
                </div>

                {!soloMias && (
                  <div className="w-full sm:w-48 shrink-0">
                    <select
                      value={emisorFiltro}
                      onChange={(e) => {
                        setEmisorFiltro(e.target.value);
                        setPaginaActual(1);
                      }}
                      aria-label="Filtrar por personal"
                      className="w-full h-10 rounded-xl border border-gray-300 bg-white px-3 text-xs font-medium text-gray-800 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                    >
                      <option value="">Todo el personal</option>
                      {operadoresDisponibles.map((op) => (
                        <option key={op.id} value={op.id}>
                          {formatearMayusculasVisual(op.nombre)}
                        </option>
                      ))}
                    </select>
                  </div>
                )}

                <div className="flex items-center gap-1 shrink-0">
                  {(['', 'ORD', 'CF'] as const).map((s) => (
                    <button
                      key={s || 'TODAS'}
                      type="button"
                      onClick={() => {
                        setSerieFiltro(s);
                        setPaginaActual(1);
                      }}
                      className={`px-3 h-10 rounded-xl text-xs font-semibold transition-colors ${
                        serieFiltro === s
                          ? 'bg-[#EAF3FB] text-[#123C6A] border border-[#2880C5]'
                          : 'bg-gray-100 text-gray-600 hover:bg-gray-200 border border-transparent'
                      }`}
                    >
                      {s === '' ? 'Todas' : s}
                    </button>
                  ))}
                </div>
              </div>

              {seleccionadosVigentes.length > 0 && (
                <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2 rounded-xl bg-[#EAF3FB] border border-[#C2DDF2] text-xs">
                  <span className="font-semibold text-[#123C6A]">
                    {seleccionadosVigentes.length} resolución(es) marcada(s) para descarga en ZIP
                  </span>
                  <button
                    type="button"
                    onClick={() => setSeleccionadosIds([])}
                    className="font-semibold text-[#1E73BE] hover:text-[#123C6A] transition-colors"
                  >
                    Limpiar selección
                  </button>
                </div>
              )}
            </div>

            {/* Tabla paginada de resoluciones pendientes (sin scroll interno) */}
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500">
                  <tr>
                    <th className="py-3 pl-4 pr-2 w-10">
                      <input
                        type="checkbox"
                        checked={todosFiltradosSeleccionados}
                        onChange={toggleSeleccionTodosFiltrados}
                        disabled={pendientesFiltrados.length === 0}
                        aria-label="Seleccionar todas las resoluciones visibles"
                        className="w-4 h-4 rounded border-gray-300 accent-[#2880C5] cursor-pointer"
                      />
                    </th>
                    <th className="py-3 px-3">Resolución</th>
                    <th className="py-3 px-3">Tipo</th>
                    <th className="py-3 px-3">Estudiante(s)</th>
                    <th className="py-3 pl-3 pr-4 text-right">Documento</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {pendientesPagina.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="py-12 text-center text-sm text-gray-500"
                      >
                        {cargandoPendientes
                          ? 'Consultando resoluciones pendientes de firma...'
                          : soloMias
                            ? 'No tienes resoluciones pendientes de firma en este momento.'
                            : 'No hay resoluciones pendientes de firma con los filtros seleccionados.'}
                      </td>
                    </tr>
                  ) : (
                    pendientesPagina.map((res) => {
                      const seleccionada = seleccionadosVigentes.includes(res.id);
                      const esMia = esResolucionDelUsuario(res, usuarioSesion);
                      const nombreEmisor =
                        res.usuarioEmisor?.nombresCompletos ||
                        res.inicialesOperador ||
                        '—';
                      const inicialesEmisor =
                        res.usuarioEmisor?.iniciales || res.inicialesOperador || '';
                      return (
                      <tr
                        key={res.id}
                        className={`transition-colors ${
                          seleccionada ? 'bg-[#F4F9FD]' : 'hover:bg-gray-50/80'
                        }`}
                      >
                        <td className="py-3 pl-4 pr-2 align-middle">
                          <input
                            type="checkbox"
                            checked={seleccionada}
                            onChange={() => toggleSeleccionFila(res.id)}
                            aria-label={`Seleccionar ${res.numeroCompleto}`}
                            className="w-4 h-4 rounded border-gray-300 accent-[#2880C5] cursor-pointer"
                          />
                        </td>
                        <td className="py-3 px-3 align-middle">
                          {res.expediente &&
                          usuarioSesion?.rol !== 'SECRETARIA_ADMINISTRATIVA' ? (
                            <Link
                              href={`/dashboard/expedientes/${res.expediente.id}`}
                              onClick={() =>
                                mostrarEsperaGlobal(
                                  `Abriendo ${formatearMayusculasVisual(res.expediente?.codigoExpediente) || 'expediente'}...`,
                                  'Cargando ficha y resoluciones del trámite.',
                                )
                              }
                              title={`Ir al expediente ${formatearMayusculasVisual(res.expediente.codigoExpediente)}`}
                              className="inline-flex items-center gap-1.5 font-mono text-[13px] font-bold text-[#123C6A] hover:text-[#1E73BE] transition-colors"
                            >
                              <span>{formatearMayusculasVisual(res.numeroCompleto)}</span>
                              <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                            </Link>
                          ) : (
                            <span className="font-mono text-[13px] font-bold text-[#123C6A] block">
                              {formatearMayusculasVisual(res.numeroCompleto)}
                            </span>
                          )}
                          <span className="block text-xs text-gray-500 mt-0.5">
                            {res.expediente
                              ? res.expediente.escuelaProfesional.nombre.replace(
                                  'Escuela Profesional de ',
                                  '',
                                )
                              : 'Sin expediente asociado'}
                          </span>
                        </td>

                        <td className="py-3 px-3 align-middle">
                          <span className="text-[13px] font-semibold text-gray-900 block leading-snug">
                            {ETIQUETA_TIPO_RESOLUCION[res.tipo] ?? res.tipo}
                          </span>
                          <span
                            className={`inline-block mt-1 text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                              res.serie === 'CF'
                                ? 'bg-violet-50 text-violet-700 border-violet-200'
                                : 'bg-[#EAF3FB] text-[#123C6A] border-[#C2DDF2]'
                            }`}
                          >
                            Serie {res.serie}
                          </span>
                        </td>

                        <td className="py-3 px-3 align-middle">
                          {(() => {
                            const estudiantes = obtenerEstudiantesResolucion(res);
                            return (
                              <>
                                {estudiantes.length > 0 ? (
                                  <div className="space-y-0.5">
                                    {estudiantes.map((est, idx) => (
                                      <span
                                        key={`${res.id}-est-${idx}`}
                                        className="text-xs font-semibold text-gray-900 block leading-snug"
                                      >
                                        {formatearMayusculasVisual(est)}
                                      </span>
                                    ))}
                                  </div>
                                ) : (
                                  <span className="text-xs text-gray-400 italic block">
                                    Sin tesista registrado
                                  </span>
                                )}
                                <div className="flex items-center gap-1.5 mt-1 flex-wrap">
                                  {inicialesEmisor && (
                                    <span
                                      className="font-mono text-[11px] text-gray-500"
                                      title={`Elaborado por: ${nombreEmisor}`}
                                    >
                                      /{formatearMayusculasVisual(inicialesEmisor)}
                                    </span>
                                  )}
                                  {esMia && (
                                    <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#EAF3FB] text-[#123C6A] border border-[#C2DDF2]">
                                      Tú
                                    </span>
                                  )}
                                </div>
                              </>
                            );
                          })()}
                        </td>

                        <td className="py-3 pl-3 pr-4 align-middle text-right whitespace-nowrap">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                handleAbrirPdf(
                                  `/documentos/${res.id}/pdf`,
                                  'documentos',
                                  false,
                                )
                              }
                              title="Visualizar PDF emitido sin firma"
                              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg border border-[#C2DDF2] bg-[#EAF3FB] text-[#123C6A] text-xs font-semibold hover:bg-[#D9E9F7] transition-colors"
                            >
                              <Eye className="w-3.5 h-3.5" />
                              <span>Ver</span>
                            </button>

                            <button
                              type="button"
                              onClick={() =>
                                handleAbrirPdf(
                                  `/documentos/${res.id}/pdf`,
                                  'documentos',
                                  true,
                                  `${res.numeroCompleto}_v${res.versionPdf}.pdf`,
                                )
                              }
                              title="Descargar PDF emitido para firmar en Tocapu"
                              className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg bg-[#2880C5] text-white text-xs font-semibold hover:bg-[#1E73BE] transition-colors"
                            >
                              <Download className="w-3.5 h-3.5" />
                              <span>Descargar</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>

          <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50/70 text-xs text-gray-600 flex flex-wrap justify-between items-center gap-3">
            <span>
              {pendientesFiltrados.length > 0 ? (
                <>
                  Mostrando{' '}
                  <b className="text-gray-900">
                    {inicioIndice + 1}–
                    {Math.min(inicioIndice + POR_PAGINA, pendientesFiltrados.length)}
                  </b>{' '}
                  de <b className="text-gray-900">{pendientesFiltrados.length}</b>{' '}
                  pendiente(s)
                </>
              ) : (
                <>
                  Total pendientes: <b className="text-gray-900">0</b>
                </>
              )}
            </span>

            {totalPaginas > 1 ? (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={paginaSegura <= 1}
                  onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  Anterior
                </button>
                {Array.from({ length: totalPaginas }, (_, idx) => idx + 1).map(
                  (num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setPaginaActual(num)}
                      className={`w-7 h-7 rounded-lg text-xs font-semibold transition-colors ${
                        num === paginaSegura
                          ? 'bg-[#2880C5] text-white shadow-xs'
                          : 'border border-gray-200 bg-white text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      {num}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  disabled={paginaSegura >= totalPaginas}
                  onClick={() =>
                    setPaginaActual((p) => Math.min(totalPaginas, p + 1))
                  }
                  className="px-2.5 py-1.5 rounded-lg border border-gray-200 bg-white text-gray-700 font-semibold hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  Siguiente
                </button>
              </div>
            ) : (
              <span>
                Firme en <b className="text-gray-800">Tocapu</b> y valide en el panel derecho
              </span>
            )}
          </div>
        </div>

        {/* COLUMNA DERECHA (4 Columnas en xl): Zona Drag-and-Drop de Subida en Lote */}
        <div className="xl:col-span-4 xl:sticky xl:top-6 bg-white rounded-2xl border border-gray-200 shadow-sm p-5 flex flex-col justify-between space-y-4">
          {!puedeSubirFirmados ? (
            <div className="space-y-3 py-6 text-center">
              <div className="w-11 h-11 bg-[#EAF3FB] rounded-xl flex items-center justify-center mx-auto">
                <ShieldCheck className="w-5 h-5 text-[#123C6A]" />
              </div>
              <h2 className="text-base font-bold text-[#123C6A]">
                Subida de firmados restringida
              </h2>
              <p className="text-xs text-gray-500 leading-relaxed">
                Puedes consultar y descargar tus resoluciones pendientes. La carga y validación de los PDFs firmados corresponde al <b>Decanato</b> o a <b>Secretaría Administrativa</b>.
              </p>
            </div>
          ) : (
            <>
          <div className="space-y-4">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 bg-emerald-50 rounded-xl flex items-center justify-center shrink-0">
                <UploadCloud className="w-4 h-4 text-emerald-600" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#123C6A]">
                  Subir documentos firmados
                </h2>
                <p className="text-xs text-gray-500">
                  Arrastra archivos PDF o un paquete .ZIP para validarlos
                </p>
              </div>
            </div>

            {/* Zona Interactiva Drag and Drop */}
            <div
              onDragOver={handleDragOver}
              onDragLeave={handleDragLeave}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-2xl p-6 text-center cursor-pointer transition-all ${
                arrastrandoSobreZona
                  ? 'border-[#2880C5] bg-[#EAF3FB]'
                  : 'border-[#C2DDF2] hover:border-[#2880C5] bg-[#F4F9FD]/60'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                multiple
                accept=".pdf,.zip,application/pdf,application/zip,application/x-zip-compressed"
                onChange={handleFileInputChange}
                className="hidden"
              />
              <div className="w-11 h-11 bg-white rounded-xl flex items-center justify-center shadow-sm mx-auto mb-2.5 border border-[#C2DDF2]">
                <UploadCloud className="w-5 h-5 text-[#2880C5]" />
              </div>
              <p className="text-sm font-bold text-gray-900">
                Suelta aquí los PDFs firmados o el .ZIP
              </p>
              <p className="text-xs text-gray-500 mt-1">
                o haz clic para seleccionar desde tu equipo
              </p>
            </div>

            {/* Lista de archivos actualmente en cola para validar */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-gray-700">
                  Archivos en bandeja ({archivosEnBandeja.length})
                </span>
                {archivosEnBandeja.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setArchivosEnBandeja([])}
                    className="text-rose-600 hover:underline font-semibold text-xs"
                  >
                    Vaciar bandeja
                  </button>
                )}
              </div>

              <div className="max-h-52 overflow-y-auto divide-y divide-gray-100 border border-gray-200 rounded-xl bg-gray-50/50">
                {archivosEnBandeja.length === 0 ? (
                  <div className="py-7 px-4 text-center text-xs text-gray-500">
                    Ningún archivo en cola. Arrastre sus PDFs firmados o un archivo .ZIP arriba para validarlos.
                  </div>
                ) : (
                  archivosEnBandeja.map((file, idx) => {
                    const esZip = file.name.toLowerCase().endsWith('.zip');
                    return (
                      <div
                        key={`${file.name}-${idx}`}
                        className="p-2.5 px-3.5 flex items-center justify-between gap-2 text-xs bg-white hover:bg-gray-50 transition-colors"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          {esZip ? (
                            <FolderArchive className="w-4 h-4 text-amber-600 shrink-0" />
                          ) : (
                            <FileText className="w-4 h-4 text-[#123C6A] shrink-0" />
                          )}
                          <div className="truncate">
                            <p className="font-semibold text-gray-800 truncate flex items-center gap-1.5">
                              <span className="truncate">{file.name}</span>
                              {esZip && (
                                <span className="shrink-0 text-[10px] font-mono px-1.5 py-0.5 rounded bg-amber-50 text-amber-700 border border-amber-200">
                                  ZIP
                                </span>
                              )}
                            </p>
                            <p className="text-[11px] text-gray-500 font-mono mt-0.5">
                              {formatearTamano(file.size)}
                              {esZip ? ' · Se descomprimirá automáticamente' : ''}
                            </p>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => eliminarArchivoDeBandeja(idx)}
                          className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                          title="Quitar archivo de la bandeja"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          </div>

          {/* Botón Principal de Validación de Lote */}
          <button
            type="button"
            disabled={archivosEnBandeja.length === 0 || validandoLote}
            onClick={handleValidarLote}
            className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#2880C5] h-10 px-4 text-[13px] font-semibold text-white shadow-sm hover:bg-[#1E73BE] disabled:opacity-50 transition-colors"
          >
            {validandoLote ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>Validando firmas...</span>
              </>
            ) : (
              <>
                <ShieldCheck className="w-4 h-4" />
                <span>
                  Validar firmados ({archivosEnBandeja.length})
                </span>
              </>
            )}
          </button>
            </>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* 3. RESULTADO DEL LOTE PROCESADO                                     */}
      {/* =================================================================== */}
      {resultadoLote && (
        <div className="bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-gray-100 pb-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-emerald-50 rounded-xl flex items-center justify-center shrink-0">
                <ShieldCheck className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-[#123C6A]">
                  Resultado de la validación
                </h3>
                <p className="text-sm text-gray-500">
                  Resumen por archivo procesado
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-[13px] font-semibold flex-wrap">
              <span className="px-3 py-1 rounded-full bg-gray-100 text-gray-700 border border-gray-200">
                Recibidos: {resultadoLote.totalRecibidos}
              </span>
              <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                Validados: {resultadoLote.exitosos}
              </span>
              <span className="px-3 py-1 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                Rechazados: {resultadoLote.fallidos}
              </span>
            </div>
          </div>

          {/* 1. Lista de Archivos Exitosos */}
          {resultadoLote.procesados.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h4 className="text-sm font-semibold text-emerald-700 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    Resoluciones validadas y firmadas ({resultadoLote.procesados.length})
                  </span>
                </h4>
                <span className="text-xs font-medium text-[#123C6A] bg-[#EAF3FB] border border-[#C2DDF2] px-3 py-1 rounded-full">
                  Disponibles automáticamente en Envíos para cada administrativo
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {resultadoLote.procesados.map((item, idx) => (
                  <div
                    key={`${item.nombreArchivo}-${idx}`}
                    className="p-4 rounded-xl bg-gray-50 border border-emerald-200/80 space-y-2 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono font-bold text-[#123C6A] text-[15px]">
                        {formatearMayusculasVisual(item.numeroCompleto)}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                        Firmado
                      </span>
                    </div>

                    <p className="text-[13px] text-gray-700">
                      <b>Archivo:</b> {item.nombreArchivo}
                      {item.origenZip ? ` · desde ${item.origenZip}` : ''}
                    </p>
                    <p className="text-[13px] text-gray-700">
                      <b>Firmante:</b>{' '}
                      {formatearMayusculasVisual(item.firmanteCertificado)}
                    </p>

                    <div className="pt-2 flex items-center justify-between gap-2">
                      {item.expedienteCerradoComoTitulado ? (
                        <span className="px-2.5 py-0.5 rounded-full bg-emerald-600 text-white text-xs font-semibold">
                          Expediente titulado
                        </span>
                      ) : (
                        <span className="text-[13px] text-emerald-700 font-medium">
                          Guardado en repositorio oficial
                        </span>
                      )}

                      {item.resolucionId && (
                        <button
                          type="button"
                          onClick={() =>
                            handleAbrirPdf(
                              `/firmas/${item.resolucionId}/pdf-firmado`,
                              'firmas',
                              false,
                            )
                          }
                          className="text-[13px] font-semibold text-[#1E73BE] hover:text-[#123C6A] transition-colors"
                        >
                          Ver PDF firmado →
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* 2. Lista de Archivos Rechazados */}
          {resultadoLote.errores.length > 0 && (
            <div className="space-y-3">
              <h4 className="text-sm font-semibold text-rose-700 flex items-center gap-1.5">
                <XCircle className="w-4 h-4" />
                <span>
                  Archivos rechazados ({resultadoLote.errores.length})
                </span>
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {resultadoLote.errores.map((errItem, idx) => (
                  <div
                    key={`${errItem.nombreArchivo}-${idx}`}
                    className="p-4 rounded-xl bg-rose-50/50 border border-rose-200 space-y-2 text-sm"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-rose-950 truncate">
                        {errItem.nombreArchivo}
                      </span>
                      <span className="text-xs font-mono font-semibold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 shrink-0">
                        {errItem.codigoError}
                      </span>
                    </div>
                    <p className="text-[13px] text-rose-800">
                      {errItem.mensajeError}
                    </p>
                    <div className="flex items-center justify-end text-xs text-rose-600/80 pt-1">
                      <span className="inline-flex items-center gap-1 font-medium">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        Registrado en auditoría
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
