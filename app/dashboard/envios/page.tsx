// Archivo: app/dashboard/envios/page.tsx
'use client';

import React, { useEffect, useState, useRef, ChangeEvent, DragEvent } from 'react';
import Link from 'next/link';
import {
  Send,
  Mail,
  MailCheck,
  RefreshCw,
  Search,
  ChevronRight,
  PanelLeft,
  Eye,
  ExternalLink,
  Paperclip,
  UploadCloud,
  Trash2,
  Plus,
  X,
  CheckCircle2,
  Clock,
  FileText,
  Wifi,
  Loader2,
  FlaskConical,
  History,
  Info,
  Download,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  abrirPdfAutenticado,
  apiFetch,
  ApiError,
  descargarZipFirmadasErpApi,
  enviarResolucionPorCorreoApi,
  obtenerUsuarioSesion,
  UsuarioSesion,
} from '@/lib/api';
import { useSidebar } from '../sidebar-context';
import { FranjaTahuantinsuyo, mostrarEsperaGlobal } from '@/components/uac-ui';
import {
  formatearMayusculasVisual,
  formatearNombreDocenteVisual,
} from '@/lib/tema-uac';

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

interface DestinatarioSugerido {
  rol: string;
  nombre: string;
  correo: string;
  seleccionadoPorDefecto: boolean;
}

interface ResolucionPreviaFirmadaItem {
  id: string;
  numeroCompleto: string;
  tipo: string;
  serie: 'ORD' | 'CF';
  fechaEmision: string;
  sugeridaPorDefecto: boolean;
}

interface RegistroEnvioResumen {
  id: string;
  fechaHora: string;
  enviadoPor: string;
  iniciales: string;
  remitente: string;
  destinatarios: string[];
  cc: string[];
  asunto: string;
  adjuntosNombres: string[];
  messageId?: string;
}

interface ResolucionEnvioItem {
  id: string;
  numeroCompleto: string;
  numeroCorrelativo?: number;
  anioNumeracion?: number;
  serie: 'ORD' | 'CF';
  tipo: string;
  fechaEmision: string;
  fechaConfirmacionFirma: string | null;
  creadoEn: string;
  inicialesOperador?: string;
  usuarioEmisorId?: string;
  usuarioEmisor?: {
    id: string;
    nombresCompletos: string;
    correo?: string;
    iniciales: string;
  } | null;
  tienePdfFirmado: boolean;
  nombreArchivoOficial?: string;
  expediente: {
    id: string;
    codigoExpediente: string;
    tituloActual: string;
    escuelaProfesional: {
      nombre: string;
      siglasDocumento?: string;
    };
    tesistas: Array<{
      id: string;
      orden: number;
      estado: string;
      apellidoPaterno?: string | null;
      apellidoMaterno?: string | null;
      nombreCompleto: string;
      codigoUniversitario?: string | null;
      correo?: string | null;
    }>;
  } | null;
  destinatariosSugeridos: DestinatarioSugerido[];
  resolucionesPreviasFirmadas: ResolucionPreviaFirmadaItem[];
  enviada: boolean;
  totalEnvios: number;
  ultimoEnvio: RegistroEnvioResumen | null;
  envios: RegistroEnvioResumen[];
}

interface RespuestaListadoEnvios {
  remitenteConfigurado: {
    configurado: boolean;
    correo: string;
    nombre: string;
  };
  data: ResolucionEnvioItem[];
}

interface RespuestaVerificarSmtp {
  ok: boolean;
  host: string;
  port: number;
  remitente: string;
  nombreRemitente: string;
}

const POR_PAGINA = 7;
const MAX_ADJUNTOS_EXTRA_BYTES = 18 * 1024 * 1024; // Deja margen para las resoluciones PDF dentro del tope de 20 MB
const REGEX_EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function formatearFechaHoraCorta(iso: string | null | undefined): string {
  if (!iso) return '—';
  const fecha = new Date(iso);
  if (Number.isNaN(fecha.getTime())) return '—';
  return fecha.toLocaleString('es-PE', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatearTamanoArchivo(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatearNumeroResolucionOficial(res: ResolucionEnvioItem): string {
  if (res.numeroCorrelativo && res.anioNumeracion) {
    const cf = res.serie === 'CF' ? '-CF' : '';
    return `N.º ${res.numeroCorrelativo}-${res.anioNumeracion}${cf}-FCSa-UAC`;
  }
  return res.numeroCompleto;
}

function construirAsuntoPorDefecto(res: ResolucionEnvioItem): string {
  const numOficial = formatearNumeroResolucionOficial(res);
  const tipoMayus = formatearMayusculasVisual(
    ETIQUETA_TIPO_RESOLUCION[res.tipo] ?? res.tipo,
  );
  const apellidosActivos =
    res.expediente?.tesistas
      .filter((t) => t.estado !== 'DESISTIDO')
      .map((t) => {
        const ap = `${t.apellidoPaterno || ''} ${t.apellidoMaterno || ''}`.trim();
        if (ap) return formatearMayusculasVisual(ap);
        const partes = t.nombreCompleto.trim().split(/\s+/);
        return formatearMayusculasVisual(partes.slice(-2).join(' '));
      })
      .filter(Boolean) ?? [];

  const sufijoApellidos =
    apellidosActivos.length > 0 ? ` - ${apellidosActivos.join(' y ')}` : '';

  return `REMITE RESOLUCIÓN ${numOficial} - ${tipoMayus}${sufijoApellidos}`;
}

function construirMensajePorDefecto(res: ResolucionEnvioItem): string {
  const numOficial = formatearNumeroResolucionOficial(res);
  const tipoLegible = ETIQUETA_TIPO_RESOLUCION[res.tipo] ?? res.tipo;
  const codigoExp = res.expediente?.codigoExpediente
    ? formatearMayusculasVisual(res.expediente.codigoExpediente)
    : '';

  const mencionExpediente = codigoExp
    ? `, correspondiente a su expediente ${codigoExp}`
    : '';

  const lineas: string[] = [
    'De mi mayor consideración:',
    '',
    `Previo un cordial saludo, por encargo del Sr. Decano de la Facultad de Ciencias de la Salud, remito adjunta la Resolución ${numOficial} (${tipoLegible}), debidamente firmada digitalmente${mencionExpediente}, para su conocimiento y fines pertinentes.`,
  ];

  if (res.tipo === 'DICTAMEN') {
    lineas.push('');
    lineas.push(
      'Se adjuntan los documentos correspondientes para su evaluación y emisión del dictamen en el plazo reglamentario.',
    );
  }

  lineas.push('');
  lineas.push('Atentamente,');

  return lineas.join('\n');
}

export default function EnviosResolucionesPage() {
  const { sidebarAbierto, toggleSidebar } = useSidebar();
  const extraInputRef = useRef<HTMLInputElement | null>(null);

  const [usuarioSesion, setUsuarioSesion] = useState<UsuarioSesion | null>(null);
  const [resoluciones, setResoluciones] = useState<ResolucionEnvioItem[]>([]);
  const [remitenteConfigurado, setRemitenteConfigurado] = useState<{
    configurado: boolean;
    correo: string;
    nombre: string;
  }>({ configurado: false, correo: '', nombre: 'Resoluciones FCSa - UAC' });

  const [cargando, setCargando] = useState(true);
  const [verificandoSmtp, setVerificandoSmtp] = useState(false);

  // Filtros
  const [tabEstado, setTabEstado] = useState<'POR_ENVIAR' | 'ENVIADAS'>(
    'POR_ENVIAR',
  );
  const [soloMias, setSoloMias] = useState(false);
  const [emisorFiltro, setEmisorFiltro] = useState('');
  const [serieFiltro, setSerieFiltro] = useState<'' | 'ORD' | 'CF'>('');
  const [filtroTipoErp, setFiltroTipoErp] = useState<
    'TODOS' | 'APTO_TITULO' | 'APTO' | 'TITULO'
  >('TODOS');
  const [seleccionadosErpIds, setSeleccionadosErpIds] = useState<string[]>([]);
  const [descargandoZipErp, setDescargandoZipErp] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [paginaActual, setPaginaActual] = useState(1);

  // Modal de envío
  const [resolucionActiva, setResolucionActiva] =
    useState<ResolucionEnvioItem | null>(null);
  const [destinatarios, setDestinatarios] = useState<string[]>([]);
  const [nuevoCorreo, setNuevoCorreo] = useState('');
  const [ccTexto, setCcTexto] = useState('');
  const [asunto, setAsunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [resolucionesPreviasIds, setResolucionesPreviasIds] = useState<
    string[]
  >([]);
  const [adjuntosExtra, setAdjuntosExtra] = useState<File[]>([]);
  const [arrastrandoExtra, setArrastrandoExtra] = useState(false);
  const [enviandoCorreo, setEnviandoCorreo] = useState(false);

  const puedeOperarEnvios =
    usuarioSesion?.rol === 'SECRETARIA_ACADEMICA' ||
    usuarioSesion?.rol === 'ADMINISTRATIVO';

  const cargarResoluciones = async () => {
    setCargando(true);
    try {
      const query = serieFiltro ? `?serie=${serieFiltro}` : '';
      const resp = await apiFetch<RespuestaListadoEnvios>(
        `/firmas/envios/firmadas${query}`,
        { servicio: 'firmas' },
      );
      setRemitenteConfigurado(resp.remitenteConfigurado);
      setResoluciones(resp.data ?? []);
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudieron cargar las resoluciones firmadas.');
    } finally {
      setCargando(false);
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
    const timer = setTimeout(() => {
      void cargarResoluciones();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [serieFiltro]);

  const handleVerificarSmtp = async () => {
    setVerificandoSmtp(true);
    try {
      const res = await apiFetch<RespuestaVerificarSmtp>(
        '/firmas/envios/verificar-smtp',
        { servicio: 'firmas' },
      );
      toast.success(
        `Conexión SMTP activa con ${res.remitente} (${res.host}:${res.port}).`,
      );
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo verificar la conexión SMTP.');
    } finally {
      setVerificandoSmtp(false);
    }
  };

  const handleAbrirPdfFirmado = async (resId: string) => {
    try {
      await abrirPdfAutenticado(
        `/firmas/${resId}/pdf-firmado`,
        'firmas',
        false,
      );
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo abrir el PDF firmado.');
    }
  };

  const operadoresDisponibles = Array.from(
    new Map(
      resoluciones
        .filter((r) => r.usuarioEmisor?.id || r.usuarioEmisorId)
        .map((r) => {
          const id = r.usuarioEmisor?.id || r.usuarioEmisorId || '';
          const nombre =
            r.usuarioEmisor?.nombresCompletos ||
            r.inicialesOperador ||
            'Operador';
          const iniciales =
            r.usuarioEmisor?.iniciales || r.inicialesOperador || '';
          return [id, { id, nombre, iniciales }] as const;
        }),
    ).values(),
  ).sort((a, b) => a.nombre.localeCompare(b.nombre));

  const esResolucionDelUsuario = (
    item: ResolucionEnvioItem,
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

  // Base filtrada por personal (para conteos coherentes entre pestañas)
  const resolucionesPorPersonal = resoluciones.filter((item) => {
    const emisorIdItem = item.usuarioEmisor?.id || item.usuarioEmisorId || '';
    if (soloMias && usuarioSesion) {
      return esResolucionDelUsuario(item, usuarioSesion);
    }
    if (emisorFiltro) {
      return emisorIdItem === emisorFiltro;
    }
    return true;
  });

  const cantidadMias = usuarioSesion
    ? resoluciones.filter((r) => esResolucionDelUsuario(r, usuarioSesion)).length
    : 0;

  const cantidadPorEnviar = resolucionesPorPersonal.filter(
    (r) => !r.enviada,
  ).length;
  const cantidadEnviadas = resolucionesPorPersonal.filter(
    (r) => r.enviada,
  ).length;

  const resolucionesFiltradas = resolucionesPorPersonal.filter((item) => {
    if (tabEstado === 'POR_ENVIAR' && item.enviada) return false;
    if (tabEstado === 'ENVIADAS' && !item.enviada) return false;
    if (filtroTipoErp === 'APTO_TITULO' && !['APTO', 'TITULO'].includes(item.tipo))
      return false;
    if (filtroTipoErp === 'APTO' && item.tipo !== 'APTO') return false;
    if (filtroTipoErp === 'TITULO' && item.tipo !== 'TITULO') return false;

    if (!busqueda.trim()) return true;
    const q = busqueda.toLowerCase();
    const tipoLegible = (
      ETIQUETA_TIPO_RESOLUCION[item.tipo] ?? item.tipo
    ).toLowerCase();
    const emisorNombre = (
      item.usuarioEmisor?.nombresCompletos ||
      item.inicialesOperador ||
      ''
    ).toLowerCase();
    const tesistasTexto = (
      item.expediente?.tesistas.map((t) => t.nombreCompleto).join(' ') || ''
    ).toLowerCase();

    return (
      item.numeroCompleto.toLowerCase().includes(q) ||
      item.tipo.toLowerCase().includes(q) ||
      tipoLegible.includes(q) ||
      emisorNombre.includes(q) ||
      tesistasTexto.includes(q) ||
      (item.expediente?.codigoExpediente.toLowerCase().includes(q) ?? false) ||
      (item.expediente?.escuelaProfesional?.nombre.toLowerCase().includes(q) ??
        false)
    );
  });

  const totalPaginas = Math.max(
    1,
    Math.ceil(resolucionesFiltradas.length / POR_PAGINA),
  );
  const paginaSegura = Math.min(paginaActual, totalPaginas);
  const inicioIndice = (paginaSegura - 1) * POR_PAGINA;
  const resolucionesPagina = resolucionesFiltradas.slice(
    inicioIndice,
    inicioIndice + POR_PAGINA,
  );

  const idsElegiblesErp = resolucionesFiltradas
    .filter((r) => r.tienePdfFirmado)
    .map((r) => r.id);

  const idsParaZipErp =
    seleccionadosErpIds.length > 0
      ? seleccionadosErpIds.filter((id) => idsElegiblesErp.includes(id))
      : filtroTipoErp === 'TODOS'
        ? resolucionesFiltradas
            .filter((r) => r.tienePdfFirmado && ['APTO', 'TITULO'].includes(r.tipo))
            .map((r) => r.id)
        : idsElegiblesErp;

  const todosPaginaSeleccionados =
    resolucionesPagina.some((r) => r.tienePdfFirmado) &&
    resolucionesPagina
      .filter((r) => r.tienePdfFirmado)
      .every((r) => seleccionadosErpIds.includes(r.id));

  const toggleSeleccionErp = (id: string) => {
    setSeleccionadosErpIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const toggleSeleccionarTodosFiltrados = () => {
    if (idsElegiblesErp.length === 0) return;
    const todosMarcados = idsElegiblesErp.every((id) =>
      seleccionadosErpIds.includes(id),
    );
    setSeleccionadosErpIds(todosMarcados ? [] : idsElegiblesErp);
  };

  const handleDescargarZipErp = async () => {
    if (descargandoZipErp) return;
    if (idsParaZipErp.length === 0) {
      toast.info(
        'No hay resoluciones APTO o TITULO firmadas con PDF disponible para empaquetar. Puedes seleccionar manualmente las filas que desees.',
      );
      return;
    }

    setDescargandoZipErp(true);
    try {
      const tiposParam =
        seleccionadosErpIds.length === 0
          ? filtroTipoErp === 'APTO'
            ? ['APTO']
            : filtroTipoErp === 'TITULO'
              ? ['TITULO']
              : ['APTO', 'TITULO']
          : undefined;

      await descargarZipFirmadasErpApi({
        serie: serieFiltro || undefined,
        soloMias,
        usuarioEmisorId: !soloMias && emisorFiltro ? emisorFiltro : undefined,
        tipos: tiposParam,
        ids: idsParaZipErp,
      });
      toast.success(
        `Paquete ZIP listo para ERP (${idsParaZipErp.length} resolución(es)).`,
      );
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo descargar el paquete ZIP para ERP.');
    } finally {
      setDescargandoZipErp(false);
    }
  };

  // Abrir modal de preparación de correo
  const abrirModalEnvio = (res: ResolucionEnvioItem) => {
    setResolucionActiva(res);
    const sugeridosDefecto = res.destinatariosSugeridos
      .filter((d) => d.seleccionadoPorDefecto)
      .map((d) => d.correo);
    setDestinatarios(sugeridosDefecto);
    setNuevoCorreo('');
    setCcTexto('');
    setAsunto(construirAsuntoPorDefecto(res));
    setMensaje(construirMensajePorDefecto(res));
    setResolucionesPreviasIds(
      res.resolucionesPreviasFirmadas
        .filter((prev) => prev.sugeridaPorDefecto)
        .map((prev) => prev.id),
    );
    setAdjuntosExtra([]);
    setArrastrandoExtra(false);
  };

  const cerrarModalEnvio = () => {
    if (enviandoCorreo) return;
    setResolucionActiva(null);
  };

  const toggleDestinatarioCorreo = (correo: string) => {
    const normalizado = correo.trim().toLowerCase();
    setDestinatarios((prev) =>
      prev.includes(normalizado)
        ? prev.filter((c) => c !== normalizado)
        : [...prev, normalizado],
    );
  };

  const agregarCorreoManual = () => {
    const candidatos = nuevoCorreo
      .split(/[,;\s]+/)
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    if (candidatos.length === 0) return;

    const invalidos = candidatos.filter((c) => !REGEX_EMAIL.test(c));
    if (invalidos.length > 0) {
      toast.error(`Correo inválido: ${invalidos.join(', ')}`);
      return;
    }

    setDestinatarios((prev) => Array.from(new Set([...prev, ...candidatos])));
    setNuevoCorreo('');
  };

  const usarSoloCorreoPrueba = () => {
    if (!remitenteConfigurado.correo) {
      toast.warning('No hay correo remitente configurado en el servidor.');
      return;
    }
    setDestinatarios([remitenteConfigurado.correo.toLowerCase()]);
    setCcTexto('');
    toast.info(
      `Destinatario fijado a ${remitenteConfigurado.correo} para prueba segura.`,
    );
  };

  const restaurarDestinatariosSugeridos = () => {
    if (!resolucionActiva) return;
    setDestinatarios(
      resolucionActiva.destinatariosSugeridos
        .filter((d) => d.seleccionadoPorDefecto)
        .map((d) => d.correo),
    );
  };

  const toggleResolucionPrevia = (id: string) => {
    setResolucionesPreviasIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const agregarArchivosExtra = (nuevos: File[]) => {
    setAdjuntosExtra((prev) => {
      const mapa = new Map<string, File>();
      for (const f of prev) mapa.set(`${f.name}-${f.size}`, f);
      for (const f of nuevos) {
        if (f.size === 0) continue;
        mapa.set(`${f.name}-${f.size}`, f);
      }
      const lista = Array.from(mapa.values());
      if (lista.length > 10) {
        toast.warning('El máximo permitido es de 10 archivos adicionales.');
      }
      return lista.slice(0, 10);
    });
  };

  const handleExtraInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      agregarArchivosExtra(Array.from(e.target.files));
      e.target.value = '';
    }
  };

  const handleExtraDragOver = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastrandoExtra(true);
  };

  const handleExtraDragLeave = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastrandoExtra(false);
  };

  const handleExtraDrop = (e: DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    e.stopPropagation();
    setArrastrandoExtra(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      agregarArchivosExtra(Array.from(e.dataTransfer.files));
    }
  };

  const eliminarAdjuntoExtra = (index: number) => {
    setAdjuntosExtra((prev) => prev.filter((_, idx) => idx !== index));
  };

  const bytesAdjuntosExtra = adjuntosExtra.reduce((acc, f) => acc + f.size, 0);
  const excedeTamanoExtra = bytesAdjuntosExtra > MAX_ADJUNTOS_EXTRA_BYTES;

  const handleEnviarCorreo = async () => {
    if (!resolucionActiva) return;

    // Si quedó un correo escrito sin presionar "Agregar", lo incorporamos
    let listaFinal = [...destinatarios];
    if (nuevoCorreo.trim()) {
      const extras = nuevoCorreo
        .split(/[,;\s]+/)
        .map((c) => c.trim().toLowerCase())
        .filter(Boolean);
      const invalidos = extras.filter((c) => !REGEX_EMAIL.test(c));
      if (invalidos.length > 0) {
        toast.error(`Correo inválido: ${invalidos.join(', ')}`);
        return;
      }
      listaFinal = Array.from(new Set([...listaFinal, ...extras]));
    }

    if (listaFinal.length === 0) {
      toast.error('Agrega al menos un destinatario antes de enviar.');
      return;
    }

    const ccLista = ccTexto
      .split(/[,;\s]+/)
      .map((c) => c.trim().toLowerCase())
      .filter(Boolean);
    const ccInvalidos = ccLista.filter((c) => !REGEX_EMAIL.test(c));
    if (ccInvalidos.length > 0) {
      toast.error(`Correo en CC inválido: ${ccInvalidos.join(', ')}`);
      return;
    }

    if (!asunto.trim()) {
      toast.error('El asunto del correo es obligatorio.');
      return;
    }
    if (!mensaje.trim()) {
      toast.error('El mensaje del correo es obligatorio.');
      return;
    }
    if (excedeTamanoExtra) {
      toast.error(
        'Los archivos adicionales superan el límite seguro de 18 MB.',
      );
      return;
    }

    setEnviandoCorreo(true);
    try {
      const formData = new FormData();
      formData.append('resolucionId', resolucionActiva.id);
      formData.append('destinatarios', JSON.stringify(listaFinal));
      if (ccLista.length > 0) {
        formData.append('cc', JSON.stringify(ccLista));
      }
      formData.append('asunto', asunto.trim());
      formData.append('mensaje', mensaje.trim());
      if (resolucionesPreviasIds.length > 0) {
        formData.append(
          'resolucionesAdicionalesIds',
          JSON.stringify(resolucionesPreviasIds),
        );
      }
      for (const file of adjuntosExtra) {
        formData.append('adjuntosExtra', file);
      }

      const resultado = await enviarResolucionPorCorreoApi(formData);
      toast.success(
        `Correo enviado correctamente a ${resultado.destinatarios.join(', ')} (${resultado.adjuntosNombres.length} adjunto(s)).`,
      );
      setResolucionActiva(null);
      await cargarResoluciones();
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo despachar el correo.');
    } finally {
      setEnviandoCorreo(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 w-full">
      {/* 1. Cabecera */}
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

          <Link
            href="/dashboard"
            className="hover:text-gray-900 transition-colors"
          >
            Inicio
          </Link>
          <ChevronRight className="w-4 h-4 mx-1 text-gray-400" />
          <span className="font-medium text-gray-800">Envíos</span>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#123C6A] tracking-tight">
              Envíos de Resoluciones
            </h1>
            <p className="text-sm sm:text-base text-gray-500 mt-1 max-w-3xl">
              Notificación por correo institucional de resoluciones firmadas, con
              anexos adicionales sin ocupar espacio en la aplicación.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {remitenteConfigurado.correo && (
              <div
                title={`Cuenta remitente activa: ${remitenteConfigurado.nombre}`}
                className="inline-flex items-center gap-2 rounded-xl border border-[#C2DDF2] bg-[#EAF3FB] px-3.5 h-10 text-xs font-semibold text-[#123C6A]"
              >
                <Mail className="w-3.5 h-3.5 text-[#1E73BE] shrink-0" />
                <span className="truncate max-w-[230px]">
                  {remitenteConfigurado.correo}
                </span>
              </div>
            )}

            <button
              type="button"
              onClick={handleVerificarSmtp}
              disabled={verificandoSmtp}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-gray-200 bg-white px-4 h-10 text-[13px] font-semibold text-gray-700 shadow-xs hover:bg-gray-50 disabled:opacity-50 transition-colors"
            >
              {verificandoSmtp ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-[#2880C5]" />
              ) : (
                <Wifi className="w-3.5 h-3.5 text-[#1E73BE]" />
              )}
              <span>Probar SMTP</span>
            </button>

            <button
              type="button"
              onClick={cargarResoluciones}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#2880C5] px-4 h-10 text-[13px] font-semibold text-white shadow-sm hover:bg-[#1E73BE] transition-colors"
            >
              <RefreshCw
                className={`w-3.5 h-3.5 ${cargando ? 'animate-spin' : ''}`}
              />
              <span>Actualizar</span>
            </button>
          </div>
        </div>
      </div>

      {/* 2. Tarjeta principal con filtros y tabla paginada */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        {/* Filtros superiores */}
        <div className="p-5 border-b border-gray-100 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Pestañas Por enviar / Enviadas */}
            <div className="inline-flex items-center p-1 rounded-xl bg-gray-100 gap-1">
              <button
                type="button"
                onClick={() => {
                  setTabEstado('POR_ENVIAR');
                  setPaginaActual(1);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  tabEstado === 'POR_ENVIAR'
                    ? 'bg-white text-[#123C6A] shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Clock className="w-3.5 h-3.5 text-[#1E73BE]" />
                <span>Por enviar</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                    tabEstado === 'POR_ENVIAR'
                      ? 'bg-[#EAF3FB] text-[#123C6A]'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {cantidadPorEnviar}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setTabEstado('ENVIADAS');
                  setPaginaActual(1);
                }}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                  tabEstado === 'ENVIADAS'
                    ? 'bg-white text-[#123C6A] shadow-xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <MailCheck className="w-3.5 h-3.5 text-emerald-600" />
                <span>Enviadas</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[11px] font-bold ${
                    tabEstado === 'ENVIADAS'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-gray-200 text-gray-600'
                  }`}
                >
                  {cantidadEnviadas}
                </span>
              </button>
            </div>

            {/* Filtro Mis resoluciones / Todas */}
            <div className="flex items-center gap-1.5 flex-wrap">
              <button
                type="button"
                onClick={() => {
                  setSoloMias(true);
                  setEmisorFiltro('');
                  setPaginaActual(1);
                }}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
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
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors ${
                  !soloMias
                    ? 'bg-[#2880C5] text-white shadow-xs'
                    : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                }`}
              >
                Todas ({resoluciones.length})
              </button>
            </div>
          </div>

          {/* Barra de búsqueda, personal y serie */}
          <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center">
            <div className="relative sm:col-span-6">
              <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={busqueda}
                onChange={(e) => {
                  setBusqueda(e.target.value);
                  setPaginaActual(1);
                }}
                placeholder="Buscar resolución, tesista, escuela, tipo o personal..."
                className="w-full h-10 rounded-xl border border-gray-300 bg-white pl-10 pr-3.5 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
              />
            </div>

            {!soloMias && (
              <div className="sm:col-span-3">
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

            <div
              className={`flex items-center gap-1 ${
                soloMias
                  ? 'sm:col-span-6 sm:justify-end'
                  : 'sm:col-span-3 sm:justify-end'
              }`}
            >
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

          {/* Barra ERP: filtro rápido APTO / TITULO y descarga en lote ZIP */}
          <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-gray-100">
            <div className="flex items-center gap-1.5 flex-wrap">
              <span className="text-[11px] font-semibold text-gray-500 mr-1">
                Tipo / ERP:
              </span>
              {(
                [
                  ['TODOS', 'Todos'],
                  ['APTO_TITULO', 'APTO y TITULO'],
                  ['APTO', 'Solo APTO'],
                  ['TITULO', 'Solo TITULO'],
                ] as const
              ).map(([clave, label]) => (
                <button
                  key={clave}
                  type="button"
                  onClick={() => {
                    setFiltroTipoErp(clave);
                    setSeleccionadosErpIds([]);
                    setPaginaActual(1);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                    filtroTipoErp === clave
                      ? 'bg-[#123C6A] text-white shadow-xs'
                      : 'bg-gray-100 text-gray-600 hover:bg-gray-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            {puedeOperarEnvios && (
            <div className="flex items-center gap-2 flex-wrap">
              {seleccionadosErpIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setSeleccionadosErpIds([])}
                  className="text-xs font-semibold text-gray-500 hover:text-gray-800 px-2 py-1"
                >
                  Limpiar selección ({seleccionadosErpIds.length})
                </button>
              )}
              <button
                type="button"
                onClick={() => void handleDescargarZipErp()}
                disabled={descargandoZipErp || idsParaZipErp.length === 0}
                title="Descargar en ZIP las resoluciones firmadas (por defecto APTO y TITULO o las seleccionadas) con nombres claros para subir al ERP"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2880C5] bg-[#EAF3FB] px-3.5 h-9 text-xs font-semibold text-[#123C6A] hover:bg-[#D9E9F7] disabled:opacity-45 disabled:cursor-not-allowed transition-colors"
              >
                {descargandoZipErp ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" />
                )}
                <span>
                  {seleccionadosErpIds.length > 0
                    ? `Descargar ZIP ERP (${idsParaZipErp.length} sel.)`
                    : `Descargar ZIP ERP (${idsParaZipErp.length})`}
                </span>
              </button>
            </div>
            )}
          </div>
        </div>

        {/* Tabla paginada (sin scroll interno) */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-500">
              <tr>
                <th className="py-3 pl-5 pr-2 w-10">
                  <input
                    type="checkbox"
                    aria-label="Seleccionar todas las resoluciones filtradas con PDF firmado"
                    checked={todosPaginaSeleccionados}
                    onChange={toggleSeleccionarTodosFiltrados}
                    disabled={idsElegiblesErp.length === 0}
                    className="h-4 w-4 rounded border-gray-300 text-[#2880C5] focus:ring-[#2880C5] disabled:opacity-40 cursor-pointer"
                  />
                </th>
                <th className="py-3 px-3">Resolución</th>
                <th className="py-3 px-3">Tipo y tesista(s)</th>
                <th className="py-3 px-3">Elaborado por</th>
                <th className="py-3 px-3">Estado</th>
                <th className="py-3 pl-3 pr-5 text-right">Acciones</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {resolucionesPagina.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-14 text-center text-sm text-gray-500"
                  >
                    {cargando
                      ? 'Consultando resoluciones firmadas...'
                      : tabEstado === 'POR_ENVIAR'
                        ? soloMias
                          ? 'No tienes resoluciones firmadas pendientes de envío.'
                          : 'No hay resoluciones firmadas pendientes de envío con los filtros actuales.'
                        : 'Aún no se registran envíos de correo con los filtros actuales.'}
                  </td>
                </tr>
              ) : (
                resolucionesPagina.map((res) => {
                  const esMia = esResolucionDelUsuario(res, usuarioSesion);
                  const nombreEmisor =
                    res.usuarioEmisor?.nombresCompletos ||
                    res.inicialesOperador ||
                    '—';
                  const inicialesEmisor =
                    res.usuarioEmisor?.iniciales || res.inicialesOperador || '';
                  const tesistasActivos =
                    res.expediente?.tesistas.filter(
                      (t) => t.estado !== 'DESISTIDO',
                    ) ?? [];

                  return (
                    <tr
                      key={res.id}
                      className="hover:bg-gray-50/80 transition-colors"
                    >
                      <td className="py-3.5 pl-5 pr-2 align-middle">
                        <input
                          type="checkbox"
                          aria-label={`Seleccionar ${res.numeroCompleto} para descarga ZIP ERP`}
                          checked={seleccionadosErpIds.includes(res.id)}
                          disabled={!res.tienePdfFirmado}
                          onChange={() => toggleSeleccionErp(res.id)}
                          className="h-4 w-4 rounded border-gray-300 text-[#2880C5] focus:ring-[#2880C5] disabled:opacity-30 cursor-pointer"
                        />
                      </td>
                      <td className="py-3.5 px-3 align-middle">
                        {res.expediente ? (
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
                            <span>
                              {formatearMayusculasVisual(res.numeroCompleto)}
                            </span>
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

                      <td className="py-3.5 px-3 align-middle">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-[13px] font-semibold text-gray-900">
                            {ETIQUETA_TIPO_RESOLUCION[res.tipo] ?? res.tipo}
                          </span>
                          <span
                            className={`text-[11px] font-mono font-semibold px-2 py-0.5 rounded-full border ${
                              res.serie === 'CF'
                                ? 'bg-violet-50 text-violet-700 border-violet-200'
                                : 'bg-[#EAF3FB] text-[#123C6A] border-[#C2DDF2]'
                            }`}
                          >
                            {res.serie}
                          </span>
                        </div>
                        {tesistasActivos.length > 0 && (
                          <div className="mt-1 space-y-0.5">
                            {tesistasActivos.map((t) => (
                              <span
                                key={t.id}
                                className="block text-xs font-medium text-gray-700"
                              >
                                {formatearMayusculasVisual(t.nombreCompleto)}
                              </span>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 px-3 align-middle">
                        <span className="text-xs font-semibold text-gray-900 block leading-snug">
                          {formatearMayusculasVisual(nombreEmisor)}
                        </span>
                        <div className="flex items-center gap-1.5 mt-1">
                          {inicialesEmisor && (
                            <span className="font-mono text-[11px] text-gray-500">
                              /{formatearMayusculasVisual(inicialesEmisor)}
                            </span>
                          )}
                          {esMia && (
                            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#EAF3FB] text-[#123C6A] border border-[#C2DDF2]">
                              Tú
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-middle">
                        {res.enviada ? (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>
                                Enviada
                                {res.totalEnvios > 1
                                  ? ` (${res.totalEnvios})`
                                  : ''}
                              </span>
                            </span>
                            {res.ultimoEnvio && (
                              <span className="block text-[11px] text-gray-500 mt-1">
                                {formatearFechaHoraCorta(
                                  res.ultimoEnvio.fechaHora,
                                )}
                              </span>
                            )}
                          </div>
                        ) : (
                          <div>
                            <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold bg-[#EAF3FB] text-[#123C6A] border border-[#C2DDF2]">
                              <Clock className="w-3.5 h-3.5 text-[#1E73BE]" />
                              <span>Lista para enviar</span>
                            </span>
                            <span className="block text-[11px] text-gray-500 mt-1">
                              Firmada{' '}
                              {formatearFechaHoraCorta(
                                res.fechaConfirmacionFirma || res.creadoEn,
                              )}
                            </span>
                          </div>
                        )}
                      </td>

                      <td className="py-3.5 pl-3 pr-5 align-middle text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => handleAbrirPdfFirmado(res.id)}
                            disabled={!res.tienePdfFirmado}
                            title={
                              res.tienePdfFirmado
                                ? 'Ver PDF firmado'
                                : 'Resolución histórica sin archivo PDF firmado adjunto'
                            }
                            className="inline-flex items-center justify-center gap-1.5 h-8 px-3 rounded-lg border border-[#C2DDF2] bg-[#EAF3FB] text-[#123C6A] text-xs font-semibold hover:bg-[#D9E9F7] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Ver PDF</span>
                          </button>

                          {puedeOperarEnvios && (
                          <button
                            type="button"
                            onClick={() => abrirModalEnvio(res)}
                            disabled={!res.tienePdfFirmado}
                            title={
                              res.tienePdfFirmado
                                ? res.enviada
                                  ? 'Reenviar notificación por correo'
                                  : 'Preparar envío por correo'
                                : 'No se puede enviar porque no cuenta con PDF firmado adjunto'
                            }
                            className="inline-flex items-center justify-center gap-1.5 h-8 px-3.5 rounded-lg bg-[#2880C5] text-white text-xs font-semibold hover:bg-[#1E73BE] disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                          >
                            <Send className="w-3.5 h-3.5" />
                            <span>
                              {res.enviada ? 'Reenviar' : 'Preparar envío'}
                            </span>
                          </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {resolucionesFiltradas.length > 0 && (
          <div className="px-5 py-3.5 border-t border-gray-100 bg-gray-50/50 flex flex-wrap items-center justify-between gap-3 text-xs text-gray-600">
            <span>
              Mostrando{' '}
              <strong className="text-gray-900">
                {inicioIndice + 1}–
                {Math.min(
                  inicioIndice + POR_PAGINA,
                  resolucionesFiltradas.length,
                )}
              </strong>{' '}
              de{' '}
              <strong className="text-gray-900">
                {resolucionesFiltradas.length}
              </strong>{' '}
              resolución(es)
            </span>

            {totalPaginas > 1 && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={paginaSegura <= 1}
                  onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                  className="px-3 h-8 rounded-lg border border-gray-200 bg-white font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  Anterior
                </button>
                <span className="px-2 font-semibold text-[#123C6A]">
                  Página {paginaSegura} de {totalPaginas}
                </span>
                <button
                  type="button"
                  disabled={paginaSegura >= totalPaginas}
                  onClick={() =>
                    setPaginaActual((p) => Math.min(totalPaginas, p + 1))
                  }
                  className="px-3 h-8 rounded-lg border border-gray-200 bg-white font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
                >
                  Siguiente
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* MODAL DE PREPARACIÓN Y ENVÍO DE CORREO                              */}
      {/* =================================================================== */}
      {resolucionActiva && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-envio-titulo"
        >
          <div className="bg-white rounded-2xl border border-gray-200 shadow-2xl w-full max-w-2xl overflow-hidden my-auto max-h-[92vh] flex flex-col">
            <FranjaTahuantinsuyo altura="h-1.5" />

            {/* Cabecera modal */}
            <div className="px-6 py-4 border-b border-gray-100 flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 flex-wrap">
                  <h2
                    id="modal-envio-titulo"
                    className="text-lg font-bold text-[#123C6A]"
                  >
                    Preparar envío de correo
                  </h2>
                  <span className="font-mono text-xs font-bold px-2.5 py-0.5 rounded-full bg-[#EAF3FB] text-[#123C6A] border border-[#C2DDF2]">
                    {formatearMayusculasVisual(resolucionActiva.numeroCompleto)}
                  </span>
                </div>
                <p className="text-xs text-gray-500 mt-1">
                  {ETIQUETA_TIPO_RESOLUCION[resolucionActiva.tipo] ??
                    resolucionActiva.tipo}
                  {resolucionActiva.expediente
                    ? ` · ${resolucionActiva.expediente.escuelaProfesional.nombre}`
                    : ''}
                </p>
                {resolucionActiva.expediente?.tituloActual && (
                  <p className="text-xs text-gray-700 mt-1 line-clamp-2">
                    <span className="font-semibold text-gray-500">Título:</span>{' '}
                    {resolucionActiva.expediente.tituloActual}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={cerrarModalEnvio}
                disabled={enviandoCorreo}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
                aria-label="Cerrar ventana"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Cuerpo scrollable */}
            <div className="px-6 py-5 space-y-5 overflow-y-auto flex-1">
              {/* Remitente */}
              <div className="flex flex-wrap items-center justify-between gap-2 px-3.5 py-2.5 rounded-xl bg-[#F4F9FD] border border-[#C2DDF2] text-xs">
                <div className="flex items-center gap-2 text-[#123C6A]">
                  <Mail className="w-4 h-4 text-[#1E73BE] shrink-0" />
                  <span>
                    <strong className="font-semibold">De:</strong>{' '}
                    {remitenteConfigurado.nombre}{' '}
                    <span className="font-mono">
                      &lt;{remitenteConfigurado.correo || 'Sin configurar'}&gt;
                    </span>
                  </span>
                </div>

                {remitenteConfigurado.correo && (
                  <button
                    type="button"
                    onClick={usarSoloCorreoPrueba}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-[#2880C5] text-[#123C6A] font-semibold hover:bg-[#EAF3FB] transition-colors"
                  >
                    <FlaskConical className="w-3.5 h-3.5 text-[#1E73BE]" />
                    <span>Solo mi correo de prueba</span>
                  </button>
                )}
              </div>

              {/* Destinatarios sugeridos */}
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-bold text-[#123C6A] uppercase tracking-wide">
                    Destinatarios (Para)
                  </label>
                  {resolucionActiva.destinatariosSugeridos.length > 0 && (
                    <button
                      type="button"
                      onClick={restaurarDestinatariosSugeridos}
                      className="text-xs font-semibold text-[#1E73BE] hover:text-[#123C6A] transition-colors"
                    >
                      Restaurar sugeridos
                    </button>
                  )}
                </div>

                {resolucionActiva.destinatariosSugeridos.length > 0 && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {resolucionActiva.destinatariosSugeridos.map((dest) => {
                      const activo = destinatarios.includes(
                        dest.correo.toLowerCase(),
                      );
                      const nombreMostrar = dest.rol.startsWith('Tesista')
                        ? formatearMayusculasVisual(dest.nombre)
                        : formatearNombreDocenteVisual(dest.nombre);

                      return (
                        <button
                          key={`${dest.rol}-${dest.correo}`}
                          type="button"
                          onClick={() => toggleDestinatarioCorreo(dest.correo)}
                          className={`text-left px-3 py-2 rounded-xl border transition-colors ${
                            activo
                              ? 'bg-[#EAF3FB] border-[#2880C5] text-[#123C6A]'
                              : 'bg-gray-50/70 border-gray-200 text-gray-600 hover:bg-gray-100'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] font-bold uppercase tracking-wide text-[#1E73BE]">
                              {dest.rol}
                            </span>
                            <span
                              className={`w-4 h-4 rounded-full flex items-center justify-center text-[10px] font-bold ${
                                activo
                                  ? 'bg-[#2880C5] text-white'
                                  : 'bg-gray-200 text-gray-500'
                              }`}
                            >
                              {activo ? '✓' : '+'}
                            </span>
                          </div>
                          <div className="text-xs font-semibold text-gray-900 truncate mt-0.5">
                            {nombreMostrar}
                          </div>
                          <div className="text-[11px] font-mono text-gray-500 truncate">
                            {dest.correo}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Pills de destinatarios activos */}
                {destinatarios.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {destinatarios.map((correo) => (
                      <span
                        key={correo}
                        className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-full bg-[#123C6A] text-white text-xs font-medium"
                      >
                        <span className="font-mono text-[11px]">{correo}</span>
                        <button
                          type="button"
                          onClick={() => toggleDestinatarioCorreo(correo)}
                          className="p-0.5 rounded-full hover:bg-white/20 transition-colors"
                          aria-label={`Quitar ${correo}`}
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    ))}
                  </div>
                )}

                {/* Agregar correo manual */}
                <div className="flex gap-2">
                  <input
                    type="email"
                    value={nuevoCorreo}
                    onChange={(e) => setNuevoCorreo(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        agregarCorreoManual();
                      }
                    }}
                    placeholder="Agregar otro correo destinatario (ej. docente@uandina.edu.pe)..."
                    className="flex-1 h-9 rounded-xl border border-gray-300 bg-white px-3 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                  />
                  <button
                    type="button"
                    onClick={agregarCorreoManual}
                    className="inline-flex items-center gap-1 h-9 px-3 rounded-xl border border-[#C2DDF2] bg-[#EAF3FB] text-[#123C6A] text-xs font-semibold hover:bg-[#D9E9F7] transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Agregar</span>
                  </button>
                </div>
              </div>

              {/* CC opcional */}
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1.5">
                  Con copia — CC{' '}
                  <span className="font-normal text-gray-400">
                    (opcional, separados por coma)
                  </span>
                </label>
                <input
                  type="text"
                  value={ccTexto}
                  onChange={(e) => setCcTexto(e.target.value)}
                  placeholder="ejemplo1@uandina.edu.pe, ejemplo2@uandina.edu.pe"
                  className="w-full h-9 rounded-xl border border-gray-300 bg-white px-3 text-xs text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                />
              </div>

              {/* Asunto y mensaje */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    Asunto
                  </label>
                  <input
                    type="text"
                    value={asunto}
                    onChange={(e) => setAsunto(e.target.value)}
                    className="w-full h-10 rounded-xl border border-gray-300 bg-white px-3.5 text-[13px] font-medium text-gray-900 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    Mensaje
                  </label>
                  <textarea
                    rows={5}
                    value={mensaje}
                    onChange={(e) => setMensaje(e.target.value)}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3.5 py-2.5 text-[13px] text-gray-900 leading-relaxed focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 resize-y"
                  />
                </div>
              </div>

              {/* Sección de adjuntos */}
              <div className="space-y-3 pt-1 border-t border-gray-100">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-bold text-[#123C6A] uppercase tracking-wide inline-flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 text-[#1E73BE]" />
                    <span>Documentos adjuntos</span>
                  </span>
                  <span
                    className={`text-[11px] font-semibold ${
                      excedeTamanoExtra ? 'text-rose-600' : 'text-gray-500'
                    }`}
                  >
                    Adicionales: {formatearTamanoArchivo(bytesAdjuntosExtra)} /
                    18 MB
                  </span>
                </div>

                {/* 1. PDF firmado principal (fijo) */}
                <div className="flex items-center justify-between gap-3 px-3.5 py-2.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-emerald-900 truncate font-mono">
                        {resolucionActiva.nombreArchivoOficial ||
                          `${formatearMayusculasVisual(resolucionActiva.numeroCompleto)}.pdf`}
                      </div>
                      <div className="text-[11px] text-emerald-700">
                        Resolución principal firmada (incluida automáticamente)
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleAbrirPdfFirmado(resolucionActiva.id)}
                    className="inline-flex items-center gap-1 px-2.5 h-7 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-50 shrink-0"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>Ver</span>
                  </button>
                </div>

                {/* 2. Resoluciones previas firmadas del mismo expediente */}
                {resolucionActiva.resolucionesPreviasFirmadas.length > 0 && (
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-gray-700">
                      Resoluciones previas firmadas de este expediente:
                    </p>
                    <div className="space-y-1.5">
                      {resolucionActiva.resolucionesPreviasFirmadas.map(
                        (prev) => {
                          const marcada = resolucionesPreviasIds.includes(
                            prev.id,
                          );
                          return (
                            <label
                              key={prev.id}
                              className={`flex items-center justify-between gap-3 px-3.5 py-2 rounded-xl border cursor-pointer transition-colors ${
                                marcada
                                  ? 'bg-[#EAF3FB] border-[#2880C5]'
                                  : 'bg-gray-50/70 border-gray-200 hover:bg-gray-100'
                              }`}
                            >
                              <div className="flex items-center gap-2.5 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={marcada}
                                  onChange={() =>
                                    toggleResolucionPrevia(prev.id)
                                  }
                                  className="w-4 h-4 rounded accent-[#2880C5]"
                                />
                                <div className="min-w-0">
                                  <span className="font-mono text-xs font-bold text-[#123C6A] block truncate">
                                    {formatearMayusculasVisual(
                                      prev.numeroCompleto,
                                    )}
                                  </span>
                                  <span className="text-[11px] text-gray-500">
                                    {ETIQUETA_TIPO_RESOLUCION[prev.tipo] ??
                                      prev.tipo}
                                    {prev.sugeridaPorDefecto
                                      ? ' · Sugerida para este trámite'
                                      : ''}
                                  </span>
                                </div>
                              </div>
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.preventDefault();
                                  handleAbrirPdfFirmado(prev.id);
                                }}
                                className="inline-flex items-center gap-1 px-2 h-7 rounded-lg bg-white border border-gray-200 text-gray-700 text-[11px] font-semibold hover:bg-gray-50 shrink-0"
                              >
                                <Eye className="w-3 h-3" />
                                <span>Ver</span>
                              </button>
                            </label>
                          );
                        },
                      )}
                    </div>
                  </div>
                )}

                {/* 3. Archivos adicionales desde PC (solo correo, no se guardan en la app) */}
                <div className="space-y-2">
                  <div
                    onDragOver={handleExtraDragOver}
                    onDragLeave={handleExtraDragLeave}
                    onDrop={handleExtraDrop}
                    onClick={() => extraInputRef.current?.click()}
                    className={`rounded-xl border-2 border-dashed px-4 py-4 text-center cursor-pointer transition-colors ${
                      arrastrandoExtra
                        ? 'border-[#2880C5] bg-[#EAF3FB]'
                        : 'border-gray-300 bg-gray-50/50 hover:border-[#2880C5] hover:bg-[#F4F9FD]'
                    }`}
                  >
                    <input
                      ref={extraInputRef}
                      type="file"
                      multiple
                      onChange={handleExtraInputChange}
                      className="hidden"
                    />
                    <UploadCloud className="w-6 h-6 text-[#1E73BE] mx-auto mb-1.5" />
                    <p className="text-xs font-semibold text-[#123C6A]">
                      Adjuntar archivos adicionales (ej. Proyecto de Tesis,
                      anexos)
                    </p>
                    <p className="text-[11px] text-gray-500 mt-0.5">
                      Arrastra archivos aquí o haz clic para seleccionarlos
                    </p>
                  </div>

                  <div className="flex items-start gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                    <Info className="w-3.5 h-3.5 text-[#1E73BE] shrink-0 mt-0.5" />
                    <span>
                      Los archivos adicionales se adjuntan directamente al
                      correo y <strong>no se guardan en la aplicación</strong>;
                      quedan respaldados en la bandeja de «Enviados» del correo.
                    </span>
                  </div>

                  {adjuntosExtra.length > 0 && (
                    <div className="space-y-1.5">
                      {adjuntosExtra.map((file, idx) => (
                        <div
                          key={`${file.name}-${file.size}-${idx}`}
                          className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-white border border-gray-200 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0">
                            <Paperclip className="w-3.5 h-3.5 text-[#1E73BE] shrink-0" />
                            <span className="font-medium text-gray-800 truncate">
                              {file.name}
                            </span>
                            <span className="text-[11px] text-gray-400 shrink-0">
                              ({formatearTamanoArchivo(file.size)})
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => eliminarAdjuntoExtra(idx)}
                            className="p-1 rounded-lg text-gray-400 hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            aria-label={`Quitar ${file.name}`}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Historial de envíos anteriores (si aplica) */}
              {resolucionActiva.envios.length > 0 && (
                <div className="pt-3 border-t border-gray-100 space-y-2">
                  <span className="text-xs font-bold text-gray-700 inline-flex items-center gap-1.5">
                    <History className="w-3.5 h-3.5 text-gray-500" />
                    <span>
                      Historial de envíos ({resolucionActiva.envios.length})
                    </span>
                  </span>
                  <div className="space-y-1.5">
                    {resolucionActiva.envios.slice(0, 4).map((ev) => (
                      <div
                        key={ev.id}
                        className="px-3 py-2 rounded-xl bg-gray-50 border border-gray-200 text-[11px] text-gray-600 space-y-0.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-gray-800">
                            {formatearFechaHoraCorta(ev.fechaHora)}
                          </span>
                          <span className="font-medium text-[#123C6A]">
                            Por {formatearMayusculasVisual(ev.enviadoPor)}
                          </span>
                        </div>
                        <div className="truncate">
                          <span className="font-semibold">Para:</span>{' '}
                          {ev.destinatarios.join(', ')}
                        </div>
                        {ev.adjuntosNombres.length > 0 && (
                          <div className="truncate text-gray-500">
                            <span className="font-semibold">Adjuntos:</span>{' '}
                            {ev.adjuntosNombres.join(', ')}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* Pie de modal */}
            <div className="px-6 py-4 border-t border-gray-100 bg-gray-50/70 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={cerrarModalEnvio}
                disabled={enviandoCorreo}
                className="h-10 px-4 rounded-xl border border-gray-200 bg-white text-[13px] font-semibold text-gray-700 hover:bg-gray-100 disabled:opacity-50 transition-colors"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleEnviarCorreo}
                disabled={
                  enviandoCorreo ||
                  excedeTamanoExtra ||
                  (destinatarios.length === 0 && !nuevoCorreo.trim())
                }
                className="inline-flex items-center justify-center gap-2 h-10 px-5 rounded-xl bg-[#2880C5] text-[13px] font-semibold text-white shadow-sm hover:bg-[#1E73BE] disabled:opacity-50 transition-colors"
              >
                {enviandoCorreo ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <Send className="w-4 h-4" />
                )}
                <span>Enviar correo</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
