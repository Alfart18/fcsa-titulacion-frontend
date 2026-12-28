// Archivo: app/dashboard/expedientes/[id]/page.tsx
'use client';

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  FormEvent,
} from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import {
  ArrowLeft,
  CheckCircle2,
  Clock,
  Lock,
  FileText,
  FileSignature,
  RefreshCw,
  RotateCcw,
  UserMinus,
  Loader2,
  X,
  AlertTriangle,
  ExternalLink,
  ChevronRight,
  PanelLeft,
  Eye,
  ListChecks,
  FolderOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  abrirPdfAutenticado,
  apiFetch,
  ApiError,
  obtenerUsuarioSesion,
  previsualizarPdfResolucionApi,
  PrevisualizarPdfPayload,
  UsuarioSesion,
} from '@/lib/api';
import { useSidebar } from '../../sidebar-context';
import { SelectorDocente } from './selector-docente';
import type { DocenteComboboxItem } from '@/components/DocenteCombobox';
import {
  camposFaltantesDocente,
  esDocenteDatosCompletos,
  formatearNombreConPrefijo,
  PRIORIDAD_CONDICION,
  prioridadGradoAcademico,
} from '@/lib/docentes-utils';
import {
  formatearMayusculasVisual,
  formatearNombreDocenteVisual,
  PASOS_EXPEDIENTE_TEMA,
} from '@/lib/tema-uac';
import { EstadoCargaPagina, FranjaTahuantinsuyo } from '@/components/uac-ui';

type EstadoExpediente = 'EN_PROCESO' | 'FINALIZADO' | 'ANULADO';
type EstadoTesista = 'ACTIVO' | 'APTO' | 'DESISTIDO' | 'TITULADO';

type TipoResolucionBackend =
  | 'ASESOR'
  | 'DICTAMEN'
  | 'INSCRIPCION'
  | 'TERCER_DICT'
  | 'APTO'
  | 'FECHA_HORA'
  | 'TITULO'
  | 'COASESOR'
  | 'CAMBIO_ASESOR'
  | 'CAMBIO_TITULO'
  | 'CAMBIO_DICTAMINANTE'
  | 'DESISTIMIENTO'
  | 'DSE';

const ETIQUETA_TIPO_RESOLUCION: Record<TipoResolucionBackend, string> = {
  ASESOR: 'Nombramiento de Asesor',
  DICTAMEN: 'Dictamen de Proyecto',
  INSCRIPCION: 'Inscripción de Proyecto',
  TERCER_DICT: 'Tercer Dictaminante',
  APTO: 'Apto para Título',
  FECHA_HORA: 'Fecha y Hora de Sustentación',
  TITULO: 'Título Profesional',
  COASESOR: 'Coasesor',
  CAMBIO_ASESOR: 'Cambio de Asesor',
  CAMBIO_TITULO: 'Cambio de Título',
  CAMBIO_DICTAMINANTE: 'Cambio de Dictaminante',
  DESISTIMIENTO: 'Desistimiento',
  DSE: 'Dejar Sin Efecto',
};

interface EscuelaCatalogo {
  id: number;
  nombre: string;
  siglasDocumento: string;
  gradoBachiller: string;
  tituloProfesional: string;
  departamentoDefectoId: number;
  activa: boolean;
}

interface DepartamentoCatalogo {
  id: number;
  nombre: string;
  activo: boolean;
}

interface DocenteActivoSelector {
  docenteId: string;
  personaId: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombreCompleto: string;
  prefijoGrado: string | null;
  gradoAcademico: string | null;
  condicion: string;
  correo: string | null;
  telefono: string | null;
  estado: 'ACTIVO' | 'INACTIVO' | 'CESANTE';
  datosCompletos?: boolean;
  departamentoAcademico: { id: number; nombre: string };
  escuelaProfesional: { id: number; nombre: string; siglasDocumento: string };
}

interface CausaCatalogo {
  id: number;
  ambito: 'CAMBIO_ASESOR' | 'CAMBIO_DICTAMINANTE' | 'DSE' | 'DOCUMENTO_EXTERNO';
  descripcion: string;
  requiereDetalleManual: boolean;
  activo: boolean;
}

interface PersonaTesistaResumen {
  id: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombreCompleto: string;
  codigoUniversitario: string | null;
  correo: string | null;
  telefono: string | null;
}

interface TesistaDetalle {
  id: string;
  personaId: string;
  orden: number;
  estado: EstadoTesista;
  aptoResolucionId: string | null;
  tituloResolucionId: string | null;
  notaSustentacion: number | null;
  resultadoSustentacion: string | null;
  fechaSustentacionReal: string | null;
  persona: PersonaTesistaResumen;
}

interface ResolucionDetalle {
  id: string;
  tipo: TipoResolucionBackend;
  serie: 'ORD' | 'CF';
  numeroCorrelativo: number;
  anioNumeracion: number;
  numeroCompleto: string;
  tesistaId: string | null;
  resolucionAntecedenteId?: string | null;
  situacionJuridica: 'VIGENTE' | 'MODIFICADA' | 'SIN_EFECTO';
  estadoDocumental: 'EMITIDO' | 'FIRMADO';
  origen: 'SISTEMA' | 'HISTORICO';
  fechaEmision: string;
  nombreDecanoSnapshot: string;
  inicialesOperador: string;
  idTramiteControl: string;
  versionPdf: number;
  hashVersionGenerado?: string;
  pdfGeneradoPath: string | null;
  pdfFirmadoPath: string | null;
  fechaConfirmacionFirma: string | null;
  creadoEn: string;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  datosEspecificos: Record<string, any>;
}

interface ExpedienteDetalleResponse {
  id: string;
  codigoExpediente: string;
  escuelaProfesionalId: number;
  estado: EstadoExpediente;
  cantidadTesistas: number;
  pasoActual: number;
  asesorDocenteId: string | null;
  asesorResolucionId: string | null;
  tituloActual: string | null;
  tituloResolucionId: string | null;
  departamentoDictaminantesId: number | null;
  dictaminante1Id: string | null;
  dictaminante2Id: string | null;
  dictaminante3Id: string | null;
  dictaminantesResolucionId: string | null;
  inscripcionResolucionId: string | null;
  libroInscripcionId: string | null;
  fechaHoraResolucionId: string | null;
  creadoPorId: string;
  creadoEn: string;
  actualizadoEn: string;
  escuelaProfesional: {
    id: number;
    nombre: string;
    siglasDocumento: string;
    gradoBachiller: string;
    tituloProfesional: string;
  };
  tesistas: TesistaDetalle[];
  resoluciones: ResolucionDetalle[];
}

interface CrearResolucionDtoPayload {
  expedienteId: string;
  tipo: TipoResolucionBackend;
  serie?: 'ORD' | 'CF';
  tesistaId?: string;
  resolucionAntecedenteId?: string;
  fechaEmision?: string;
  datosEspecificos: Record<string, unknown>;
}

interface PayloadEmisionCompleto extends CrearResolucionDtoPayload {
  codigoExpediente: string;
}

function calcularMencionPreview(nota: number): string {
  if (nota < 14 || nota > 20) return 'BLOQUEADO (Nota debe ser entre 14 y 20)';
  if (nota <= 16) return 'APROBADO';
  if (nota <= 18) return 'APROBADO CON DISTINCIÓN';
  return 'APROBADO CON DISTINCIÓN Y FELICITACIÓN PÚBLICA';
}

export default function ExpedienteDetallePage() {
  const params = useParams<{ id: string }>();
  const expedienteId = params.id;
  const { sidebarAbierto, toggleSidebar } = useSidebar();

  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [ficha, setFicha] = useState<ExpedienteDetalleResponse | null>(null);
  const [resoluciones, setResoluciones] = useState<ResolucionDetalle[]>([]);
  const [docentesActivos, setDocentesActivos] = useState<DocenteActivoSelector[]>([]);
  const [escuelas, setEscuelas] = useState<EscuelaCatalogo[]>([]);
  const [departamentos, setDepartamentos] = useState<DepartamentoCatalogo[]>([]);
  const [causas, setCausas] = useState<CausaCatalogo[]>([]);
  const [cargando, setCargando] = useState(true);
  const [procesandoAccion, setProcesandoAccion] = useState(false);
  const [abriendoPdfId, setAbriendoPdfId] = useState<string | null>(null);
  const [errorEmision, setErrorEmision] = useState<string | null>(null);

  // Acción seleccionada actualmente en el espacio de emisión
  const [accionActiva, setAccionActiva] = useState<TipoResolucionBackend | null>(null);

  // Estados de formularios para Pasos 1 al 7 y Complementarias
  const [asesorId, setAsesorId] = useState('');
  const [fechaCartaAceptacion, setFechaCartaAceptacion] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [tituloProyecto, setTituloProyecto] = useState('');
  const [dict1Id, setDict1Id] = useState('');
  const [dict2Id, setDict2Id] = useState('');
  const [dict3Id, setDict3Id] = useState('');
  const [tesistaSeleccionadoId, setTesistaSeleccionadoId] = useState('');
  const [numInformeSec, setNumInformeSec] = useState('INF-001-2026-SA-FCSA-UAC');
  const [fechaInformeSec, setFechaInformeSec] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const [presidenteId, setPresidenteId] = useState('');
  const [secretarioId, setSecretarioId] = useState('');
  const [vocalId, setVocalId] = useState('');
  const [fechaSustProgramada, setFechaSustProgramada] = useState('');
  const [horaSustProgramada, setHoraSustProgramada] = useState('11:00');
  const [modalidadSust, setModalidadSust] = useState<'PRESENCIAL' | 'VIRTUAL'>('PRESENCIAL');
  const [lugarSust, setLugarSust] = useState('Salón de Grados de la FCSa');
  const [notaSust, setNotaSust] = useState<number>(18);
  const [fechaSustReal, setFechaSustReal] = useState(
    () => new Date().toISOString().slice(0, 10),
  );

  // Estados adicionales para Complementarias y DSE
  const [causaIdSeleccionada, setCausaIdSeleccionada] = useState<number>(0);
  const [detalleCausaManual, setDetalleCausaManual] = useState('');
  const [dictSalienteId, setDictSalienteId] = useState('');
  const [dictEntranteId, setDictEntranteId] = useState('');
  const [refSolicitudDesistimiento, setRefSolicitudDesistimiento] =
    useState('SOL-2026-MP-UAC');
  const [fundamentoDesistimiento, setFundamentoDesistimiento] = useState('');
  const [serieDse, setSerieDse] = useState<'ORD' | 'CF'>('ORD');
  const [idsAfectadosDse, setIdsAfectadosDse] = useState<string[]>([]);
  const [reinicioIntegralDse, setReinicioIntegralDse] = useState(false);

  // Estados de Vista Previa PDF en vivo
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [previewCargando, setPreviewCargando] = useState(false);
  const [previewError, setPreviewError] = useState<string | null>(null);
  const [previewNonce, setPreviewNonce] = useState(0);
  const previewUrlRef = useRef<string | null>(null);
  const skipDebounceRef = useRef(false);
  const workspaceEmisionRef = useRef<HTMLDivElement | null>(null);

  const puedeEmitir =
    usuario?.rol === 'SECRETARIA_ACADEMICA' ||
    usuario?.rol === 'ADMINISTRATIVO';

  const cargarTodo = async () => {
    setCargando(true);
    try {
      const [
        dataFicha,
        listaResoluciones,
        listaDocentes,
        listaEscuelas,
        listaDepartamentos,
        listaCausas,
      ] = await Promise.all([
        apiFetch<ExpedienteDetalleResponse>(`/expedientes/${expedienteId}`, {
          servicio: 'titulacion',
        }),
        apiFetch<ResolucionDetalle[]>(
          `/expedientes/${expedienteId}/resoluciones`,
          { servicio: 'titulacion' },
        ),
        apiFetch<DocenteActivoSelector[]>('/personas/docentes/activos', {
          servicio: 'titulacion',
        }),
        apiFetch<EscuelaCatalogo[]>('/catalogos/escuelas', {
          servicio: 'titulacion',
        }),
        apiFetch<DepartamentoCatalogo[]>('/catalogos/departamentos', {
          servicio: 'titulacion',
        }),
        apiFetch<CausaCatalogo[]>('/catalogos/causas', {
          servicio: 'titulacion',
        }),
      ]);

      setFicha(dataFicha);
      setResoluciones(listaResoluciones);
      setDocentesActivos(listaDocentes);
      setEscuelas(listaEscuelas);
      setDepartamentos(listaDepartamentos);
      setCausas(listaCausas);
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setUsuario(obtenerUsuarioSesion());
      if (expedienteId) {
        void cargarTodo();
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [expedienteId]);

  // Clasificar docentes activos en el embudo de 3 niveles según la Escuela del expediente
  const escuelaCatalogoActual = useMemo(() => {
    if (!ficha) return null;
    return (
      escuelas.find((e) => e.id === ficha.escuelaProfesionalId) || null
    );
  }, [escuelas, ficha]);

  const departamentoDefectoActual = useMemo(() => {
    if (!escuelaCatalogoActual) return null;
    return (
      departamentos.find(
        (d) => d.id === escuelaCatalogoActual.departamentoDefectoId,
      ) || null
    );
  }, [departamentos, escuelaCatalogoActual]);

  const docentesEmbudo = useMemo(() => {
    const escId = ficha?.escuelaProfesionalId ?? 0;
    const depId = escuelaCatalogoActual?.departamentoDefectoId ?? 0;
    return docentesActivos
      .map((d) => {
        let nivelPrioridad: 1 | 2 | 3 = 3;
        if (d.escuelaProfesional.id === escId) {
          nivelPrioridad = 1;
        } else if (depId && d.departamentoAcademico.id === depId) {
          nivelPrioridad = 2;
        }
        return {
          ...d,
          nombreParaResolucion: formatearNombreConPrefijo(
            d.prefijoGrado || d.gradoAcademico,
            d.nombreCompleto,
          ),
          nivelPrioridad,
        };
      })
      .sort((a, b) => {
        if (a.nivelPrioridad !== b.nivelPrioridad) {
          return a.nivelPrioridad - b.nivelPrioridad;
        }
        const pa = PRIORIDAD_CONDICION[a.condicion] ?? 9;
        const pb = PRIORIDAD_CONDICION[b.condicion] ?? 9;
        if (pa !== pb) return pa - pb;
        const ga = prioridadGradoAcademico(a.gradoAcademico, a.prefijoGrado);
        const gb = prioridadGradoAcademico(b.gradoAcademico, b.prefijoGrado);
        if (ga !== gb) return ga - gb;
        return a.nombreCompleto.localeCompare(b.nombreCompleto, 'es');
      });
  }, [docentesActivos, ficha, escuelaCatalogoActual]);

  const handleDocenteSincronizado = useCallback(
    (actualizado: DocenteComboboxItem) => {
      setDocentesActivos((prev) => {
        const normalizado: DocenteActivoSelector = {
          docenteId: actualizado.docenteId,
          personaId: actualizado.personaId,
          nombres: actualizado.nombres,
          apellidoPaterno: actualizado.apellidoPaterno,
          apellidoMaterno: actualizado.apellidoMaterno,
          nombreCompleto: actualizado.nombreCompleto,
          prefijoGrado: actualizado.prefijoGrado,
          gradoAcademico: actualizado.gradoAcademico,
          condicion: actualizado.condicion,
          correo: actualizado.correo,
          telefono: actualizado.telefono,
          estado: actualizado.estado,
          datosCompletos: esDocenteDatosCompletos(actualizado),
          departamentoAcademico: actualizado.departamentoAcademico,
          escuelaProfesional: {
            id: actualizado.escuelaProfesional.id,
            nombre: actualizado.escuelaProfesional.nombre,
            siglasDocumento: actualizado.escuelaProfesional.siglasDocumento || '',
          },
        };
        const existe = prev.some((d) => d.docenteId === normalizado.docenteId);
        if (existe) {
          return prev.map((d) =>
            d.docenteId === normalizado.docenteId ? normalizado : d,
          );
        }
        return [normalizado, ...prev];
      });
    },
    [],
  );

  const nombreDocentePorId = useCallback(
    (docenteId: string | null | undefined): string => {
      if (!docenteId) return '';
      const encontrado = docentesEmbudo.find((d) => d.docenteId === docenteId);
      return encontrado ? encontrado.nombreParaResolucion : '';
    },
    [docentesEmbudo],
  );

  const tesistasActivos = useMemo(
    () => (ficha ? ficha.tesistas.filter((t) => t.estado !== 'DESISTIDO') : []),
    [ficha],
  );

  const obtenerResolucionPorId = useCallback(
    (resId: string | null) =>
      resId ? resoluciones.find((r) => r.id === resId) || null : null,
    [resoluciones],
  );

  const resAsesorObj = useMemo(
    () => obtenerResolucionPorId(ficha?.asesorResolucionId ?? null),
    [ficha?.asesorResolucionId, obtenerResolucionPorId],
  );
  const resDictObj = useMemo(
    () => obtenerResolucionPorId(ficha?.dictaminantesResolucionId ?? null),
    [ficha?.dictaminantesResolucionId, obtenerResolucionPorId],
  );
  const resDictamenOrig = useMemo(
    () =>
      resoluciones.find(
        (r) => r.tipo === 'DICTAMEN' && r.situacionJuridica === 'VIGENTE',
      ) || null,
    [resoluciones],
  );
  const resTercerDictOrig = useMemo(
    () =>
      resoluciones.find(
        (r) => r.tipo === 'TERCER_DICT' && r.situacionJuridica === 'VIGENTE',
      ) || null,
    [resoluciones],
  );

  const asesorActualNombre = useMemo(
    () =>
      nombreDocentePorId(ficha?.asesorDocenteId) ||
      String(
        resAsesorObj?.datosEspecificos?.asesorNombreCompletoSnapshot ||
          resAsesorObj?.datosEspecificos?.nombreAsesor ||
          '',
      ) ||
      null,
    [ficha?.asesorDocenteId, nombreDocentePorId, resAsesorObj],
  );

  const dict1ActualNombre = useMemo(
    () =>
      nombreDocentePorId(ficha?.dictaminante1Id) ||
      String(
        resDictObj?.datosEspecificos?.dictaminante1Snapshot ||
          resDictObj?.datosEspecificos?.nombreDictaminante1 ||
          resDictamenOrig?.datosEspecificos?.dictaminante1Snapshot ||
          resDictamenOrig?.datosEspecificos?.nombreDictaminante1 ||
          '',
      ) ||
      null,
    [ficha?.dictaminante1Id, nombreDocentePorId, resDictObj, resDictamenOrig],
  );

  const dict2ActualNombre = useMemo(
    () =>
      nombreDocentePorId(ficha?.dictaminante2Id) ||
      String(
        resDictObj?.datosEspecificos?.dictaminante2Snapshot ||
          resDictObj?.datosEspecificos?.nombreDictaminante2 ||
          resDictamenOrig?.datosEspecificos?.dictaminante2Snapshot ||
          resDictamenOrig?.datosEspecificos?.nombreDictaminante2 ||
          '',
      ) ||
      null,
    [ficha?.dictaminante2Id, nombreDocentePorId, resDictObj, resDictamenOrig],
  );

  const dict3ActualNombre = useMemo(
    () =>
      nombreDocentePorId(ficha?.dictaminante3Id) ||
      String(
        resTercerDictOrig?.datosEspecificos?.dictaminante3Snapshot ||
          resTercerDictOrig?.datosEspecificos?.nombreDictaminante3 ||
          resDictObj?.datosEspecificos?.dictaminante3Snapshot ||
          resDictObj?.datosEspecificos?.nombreDictaminante3 ||
          '',
      ) ||
      null,
    [ficha?.dictaminante3Id, nombreDocentePorId, resTercerDictOrig, resDictObj],
  );

  const causaSeleccionadaObj = useMemo(
    () => causas.find((c) => c.id === Number(causaIdSeleccionada)),
    [causas, causaIdSeleccionada],
  );

  // Helper puro que construye el payload exacto desde el estado actual (usado por Emisión y Vista Previa)
  const construirPayloadEmision = useCallback((): PayloadEmisionCompleto | null => {
    if (!ficha || !accionActiva) return null;

    const baseSnapshots: Record<string, unknown> = {
      escuelaProfesionalSnapshot: ficha.escuelaProfesional.nombre,
      gradoBachillerSnapshot: ficha.escuelaProfesional.gradoBachiller,
      tituloProfesionalSnapshot: ficha.escuelaProfesional.tituloProfesional,
      departamentoAcademico:
        departamentoDefectoActual?.nombre.replace(
          'Departamento Académico de ',
          '',
        ) || ficha.escuelaProfesional.nombre,
      tesistasSnapshot: tesistasActivos.map((t) => ({
        nombresApellidos: t.persona.nombreCompleto,
        codigoEstudiante: t.persona.codigoUniversitario || '',
      })),
    };

    const causaTextoConsolidado = causaSeleccionadaObj
      ? detalleCausaManual.trim()
        ? `${causaSeleccionadaObj.descripcion}: ${detalleCausaManual.trim()}`
        : causaSeleccionadaObj.descripcion
      : detalleCausaManual.trim();

    const payload: PayloadEmisionCompleto = {
      expedienteId: ficha.id,
      codigoExpediente: ficha.codigoExpediente,
      tipo: accionActiva,
      datosEspecificos: { ...baseSnapshots },
    };

    if (accionActiva === 'ASESOR') {
      payload.serie = 'ORD';
      payload.datosEspecificos = {
        ...baseSnapshots,
        asesorDocenteId: asesorId,
        asesorNombreCompletoSnapshot: nombreDocentePorId(asesorId),
        ...(fechaCartaAceptacion ? { fechaCartaAceptacion } : {}),
      };
    } else if (accionActiva === 'DICTAMEN') {
      payload.serie = 'ORD';
      if (ficha.asesorResolucionId) {
        payload.resolucionAntecedenteId = ficha.asesorResolucionId;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        tituloTesis: tituloProyecto.trim(),
        tituloProyecto: tituloProyecto.trim(),
        tituloVigenteSnapshot: tituloProyecto.trim(),
        departamentoAcademicoId: escuelaCatalogoActual?.departamentoDefectoId,
        dictaminante1Id: dict1Id,
        dictaminante2Id: dict2Id,
        dictaminante1Snapshot: nombreDocentePorId(dict1Id),
        dictaminante2Snapshot: nombreDocentePorId(dict2Id),
      };
    } else if (accionActiva === 'INSCRIPCION') {
      payload.serie = 'ORD';
      if (ficha.dictaminantesResolucionId) {
        payload.resolucionAntecedenteId = ficha.dictaminantesResolucionId;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        tituloInscritoSnapshot: ficha.tituloActual || '',
        tituloProyecto: ficha.tituloActual || '',
        resolucionDictamenNumeroSnapshot: resDictObj?.numeroCompleto || '',
        fechaResolucionDictamenSnapshot: resDictObj?.fechaEmision || '',
      };
    } else if (accionActiva === 'TERCER_DICT') {
      payload.serie = 'ORD';
      if (ficha.inscripcionResolucionId) {
        payload.resolucionAntecedenteId = ficha.inscripcionResolucionId;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        tituloVigenteSnapshot: ficha.tituloActual || '',
        dictaminante1Id: ficha.dictaminante1Id,
        dictaminante2Id: ficha.dictaminante2Id,
        dictaminante3Id: dict3Id,
        dictaminante1Snapshot: dict1ActualNombre || '',
        dictaminante2Snapshot: dict2ActualNombre || '',
        dictaminante3Snapshot: nombreDocentePorId(dict3Id),
      };
    } else if (accionActiva === 'APTO') {
      const tesistaObj = tesistasActivos.find(
        (t) => t.id === tesistaSeleccionadoId,
      );
      payload.serie = 'CF';
      if (tesistaObj) {
        payload.tesistaId = tesistaObj.id;
      }
      if (ficha.dictaminantesResolucionId) {
        payload.resolucionAntecedenteId = ficha.dictaminantesResolucionId;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        tesistaNombresSnapshot: tesistaObj?.persona.nombreCompleto || '',
        numeroInformeSecretariaSnapshot: numInformeSec.trim(),
        fechaInformeSecretariaSnapshot: fechaInformeSec,
      };
    } else if (accionActiva === 'FECHA_HORA') {
      payload.serie = 'ORD';
      payload.datosEspecificos = {
        ...baseSnapshots,
        tituloVigenteSnapshot: ficha.tituloActual || '',
        presidenteDocenteId: presidenteId,
        secretarioDocenteId: secretarioId,
        vocalDocenteId: vocalId,
        fechaSustentacion: fechaSustProgramada,
        horaSustentacion: horaSustProgramada,
        modalidad: modalidadSust,
        lugarReferencia: lugarSust.trim(),
        asesorNombreCompletoSnapshot: asesorActualNombre || '',
        juradoSnapshot: {
          presidente: nombreDocentePorId(presidenteId) || dict1ActualNombre || '',
          secretario: nombreDocentePorId(secretarioId) || dict2ActualNombre || '',
          dictaminante: nombreDocentePorId(vocalId) || dict3ActualNombre || '',
          asesor: asesorActualNombre || '',
        },
      };
    } else if (accionActiva === 'TITULO') {
      const tesistaObj = tesistasActivos.find(
        (t) => t.id === tesistaSeleccionadoId,
      );
      payload.serie = 'CF';
      if (tesistaObj) {
        payload.tesistaId = tesistaObj.id;
      }
      if (ficha.fechaHoraResolucionId) {
        payload.resolucionAntecedenteId = ficha.fechaHoraResolucionId;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        tesistaNombresSnapshot: tesistaObj?.persona.nombreCompleto || '',
        notaSustentacion: Number(notaSust),
        resultadoSustentacion: calcularMencionPreview(Number(notaSust)),
        fechaSustentacionReal: fechaSustReal,
      };
    } else if (accionActiva === 'CAMBIO_ASESOR') {
      payload.serie = 'ORD';
      if (ficha.asesorResolucionId) {
        payload.resolucionAntecedenteId = ficha.asesorResolucionId;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        asesorDocenteId: asesorId,
        asesorNombreCompletoSnapshot: nombreDocentePorId(asesorId),
        asesorSalienteSnapshot: asesorActualNombre || '',
        causaId: Number(causaIdSeleccionada) || undefined,
        causaTextoConsolidadoSnapshot: causaTextoConsolidado,
        resolucionAntecedenteNumeroSnapshot: resAsesorObj?.numeroCompleto || '',
        fechaResolucionAntecedenteSnapshot: resAsesorObj?.fechaEmision || '',
      };
    } else if (accionActiva === 'CAMBIO_TITULO') {
      const resTituloPrev =
        obtenerResolucionPorId(ficha.tituloResolucionId) || resDictObj;
      payload.serie = 'ORD';
      if (resTituloPrev) {
        payload.resolucionAntecedenteId = resTituloPrev.id;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        nuevoTitulo: tituloProyecto.trim(),
        tituloTesis: tituloProyecto.trim(),
        diceTituloAnterior: ficha.tituloActual || '',
        debeDecirNuevoTitulo: tituloProyecto.trim(),
        resolucionAntecedenteNumeroSnapshot: resTituloPrev?.numeroCompleto || '',
        fechaResolucionAntecedenteSnapshot: resTituloPrev?.fechaEmision || '',
      };
    } else if (accionActiva === 'CAMBIO_DICTAMINANTE') {
      payload.serie = 'ORD';
      if (ficha.dictaminantesResolucionId) {
        payload.resolucionAntecedenteId = ficha.dictaminantesResolucionId;
      }
      const slotActualizado: Record<string, string> = {};
      if (dictSalienteId === ficha.dictaminante1Id) {
        slotActualizado.dictaminante1Id = dictEntranteId;
      } else if (dictSalienteId === ficha.dictaminante2Id) {
        slotActualizado.dictaminante2Id = dictEntranteId;
      } else if (dictSalienteId === ficha.dictaminante3Id) {
        slotActualizado.dictaminante3Id = dictEntranteId;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        ...slotActualizado,
        dictaminanteSalienteId: dictSalienteId,
        dictaminanteEntranteId: dictEntranteId,
        dictaminanteSalienteSnapshot: nombreDocentePorId(dictSalienteId),
        dictaminanteEntranteSnapshot: nombreDocentePorId(dictEntranteId),
        causaId: Number(causaIdSeleccionada) || undefined,
        causaTextoConsolidadoSnapshot: causaTextoConsolidado,
        tituloVigenteSnapshot: ficha.tituloActual || '',
        resolucionAntecedenteNumeroSnapshot: resDictObj?.numeroCompleto || '',
        fechaResolucionAntecedente: resDictObj?.fechaEmision || '',
      };
    } else if (accionActiva === 'DESISTIMIENTO') {
      const desistente = tesistasActivos.find(
        (t) => t.id === tesistaSeleccionadoId,
      );
      const continua = desistente
        ? tesistasActivos.find((t) => t.id !== desistente.id)
        : undefined;
      payload.serie = 'ORD';
      if (desistente) {
        payload.tesistaId = desistente.id;
      }
      payload.datosEspecificos = {
        ...baseSnapshots,
        tesistaDesistenteId: desistente?.id || '',
        tesistaDesistenteNombresSnapshot: desistente?.persona.nombreCompleto || '',
        tesistaContinuaNombresSnapshot: continua?.persona.nombreCompleto || '',
        referenciaSolicitudExterna: refSolicitudDesistimiento.trim(),
        ...(fundamentoDesistimiento.trim()
          ? { fundamentoSolicitud: fundamentoDesistimiento.trim() }
          : {}),
        resolucionAsesorNumeroSnapshot: resAsesorObj?.numeroCompleto || '',
        fechaResolucionAsesorSnapshot: resAsesorObj?.fechaEmision || '',
        resolucionDictamenNumeroSnapshot: resDictObj?.numeroCompleto || '',
        fechaResolucionDictamenSnapshot: resDictObj?.fechaEmision || '',
      };
    } else if (accionActiva === 'DSE') {
      const afectadasObjs = resoluciones.filter((r) =>
        idsAfectadosDse.includes(r.id),
      );
      payload.serie = serieDse;
      payload.datosEspecificos = {
        ...baseSnapshots,
        resolucionesAfectadasIds: idsAfectadosDse,
        resolucionesAfectadasSnapshot: afectadasObjs.map((r) => ({
          numeroCompleto: r.numeroCompleto,
          fechaEmision: r.fechaEmision,
          tipo: r.tipo,
        })),
        causaId: Number(causaIdSeleccionada) || undefined,
        causaTextoConsolidadoSnapshot: causaTextoConsolidado,
        reinicioIntegral: reinicioIntegralDse,
      };
    }

    return payload;
  }, [
    accionActiva,
    asesorActualNombre,
    asesorId,
    causaIdSeleccionada,
    causaSeleccionadaObj,
    departamentoDefectoActual,
    detalleCausaManual,
    dict1ActualNombre,
    dict1Id,
    dict2ActualNombre,
    dict2Id,
    dict3ActualNombre,
    dict3Id,
    dictEntranteId,
    dictSalienteId,
    escuelaCatalogoActual,
    fechaCartaAceptacion,
    fechaInformeSec,
    fechaSustProgramada,
    fechaSustReal,
    ficha,
    fundamentoDesistimiento,
    horaSustProgramada,
    idsAfectadosDse,
    lugarSust,
    modalidadSust,
    nombreDocentePorId,
    notaSust,
    numInformeSec,
    obtenerResolucionPorId,
    presidenteId,
    refSolicitudDesistimiento,
    reinicioIntegralDse,
    resAsesorObj,
    resDictObj,
    resoluciones,
    secretarioId,
    serieDse,
    tesistaSeleccionadoId,
    tesistasActivos,
    tituloProyecto,
    vocalId,
  ]);

  const payloadPreviewJson = useMemo(() => {
    const payload = construirPayloadEmision();
    if (!payload) return null;
    const previewBody: PrevisualizarPdfPayload = {
      tipo: payload.tipo,
      serie: payload.serie,
      expedienteId: payload.expedienteId,
      codigoExpediente: payload.codigoExpediente,
      datosEspecificos: payload.datosEspecificos,
    };
    return JSON.stringify(previewBody);
  }, [construirPayloadEmision]);

  const limpiarPreview = useCallback(() => {
    if (previewUrlRef.current) {
      URL.revokeObjectURL(previewUrlRef.current);
      previewUrlRef.current = null;
    }
    setPreviewUrl(null);
    setPreviewError(null);
    setPreviewCargando(false);
  }, []);

  // Vista previa PDF en vivo con debounce de 500ms y cancelación por AbortController
  useEffect(() => {
    if (!accionActiva || !payloadPreviewJson) {
      return;
    }

    const controller = new AbortController();
    const delayMs = skipDebounceRef.current ? 0 : 500;
    skipDebounceRef.current = false;

    const timer = setTimeout(() => {
      setPreviewCargando(true);
      setPreviewError(null);

      const previewBody = JSON.parse(
        payloadPreviewJson,
      ) as PrevisualizarPdfPayload;

      void previsualizarPdfResolucionApi(previewBody, controller.signal)
        .then((blob) => {
          if (controller.signal.aborted) return;
          const nextUrl = URL.createObjectURL(blob);
          if (previewUrlRef.current) {
            URL.revokeObjectURL(previewUrlRef.current);
          }
          previewUrlRef.current = nextUrl;
          setPreviewUrl(nextUrl);
          setPreviewError(null);
        })
        .catch((err: unknown) => {
          if (controller.signal.aborted) return;
          if (err instanceof DOMException && err.name === 'AbortError') return;
          const msg =
            err instanceof ApiError
              ? err.message
              : 'No se pudo conectar con documentos-service para generar la vista previa.';
          setPreviewError(msg);
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setPreviewCargando(false);
          }
        });
    }, delayMs);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [accionActiva, payloadPreviewJson, previewNonce]);

  // Limpieza segura del object URL al desmontar la página
  useEffect(() => {
    return () => {
      if (previewUrlRef.current) {
        URL.revokeObjectURL(previewUrlRef.current);
        previewUrlRef.current = null;
      }
    };
  }, []);

  if (cargando || !ficha) {
    return (
      <EstadoCargaPagina
        titulo="Cargando expediente..."
        subtitulo="Consultando datos, avances y resoluciones del trámite."
      />
    );
  }

  const estaVigenteYFirmada = (resId: string | null): boolean => {
    const r = obtenerResolucionPorId(resId);
    return Boolean(
      r && r.situacionJuridica === 'VIGENTE' && r.estadoDocumental === 'FIRMADO',
    );
  };

  // Resoluciones VIGENTES todavía pendientes de firma digital (bloquean la emisión de la siguiente resolución en backend)
  const resolucionesPendientesFirma = resoluciones.filter(
    (r) =>
      r.situacionJuridica === 'VIGENTE' && r.estadoDocumental === 'EMITIDO',
  );

  const dictaminantesCongeladosPorPaso6 = Boolean(ficha.fechaHoraResolucionId);
  const expedienteEnProceso = ficha.estado === 'EN_PROCESO';

  // Evaluación exacta de las 7 etapas secuenciales
  const p1Firmado = estaVigenteYFirmada(ficha.asesorResolucionId);
  const p2Firmado =
    estaVigenteYFirmada(ficha.dictaminantesResolucionId) &&
    (estaVigenteYFirmada(ficha.tituloResolucionId) || Boolean(ficha.tituloActual)) &&
    (Boolean(ficha.dictaminante1Id) || Boolean(dict1ActualNombre));
  const p3Firmado = estaVigenteYFirmada(ficha.inscripcionResolucionId);
  const p4Firmado =
    (Boolean(ficha.dictaminante3Id) || Boolean(dict3ActualNombre)) &&
    estaVigenteYFirmada(ficha.dictaminantesResolucionId);
  const todosAptosFirmados =
    tesistasActivos.length > 0 &&
    tesistasActivos.every((t) => estaVigenteYFirmada(t.aptoResolucionId));
  const p6Firmado = estaVigenteYFirmada(ficha.fechaHoraResolucionId);
  const todosTituladosFirmados =
    tesistasActivos.length > 0 &&
    tesistasActivos.every((t) => estaVigenteYFirmada(t.tituloResolucionId));

  const sinFirmaPendiente = resolucionesPendientesFirma.length === 0;

  const etapas = [
    {
      numero: 1,
      tipo: 'ASESOR' as TipoResolucionBackend,
      nombre: 'Nombramiento de Asesor',
      serie: 'ORD',
      completado: p1Firmado,
      enEmitido: Boolean(ficha.asesorResolucionId) && !p1Firmado,
      habilitado:
        puedeEmitir &&
        expedienteEnProceso &&
        !ficha.asesorResolucionId &&
        sinFirmaPendiente,
      detalleEstado: !ficha.asesorResolucionId
        ? 'Listo para designar al docente asesor'
        : p1Firmado
          ? `Firmado · ${asesorActualNombre ? formatearNombreDocenteVisual(asesorActualNombre) : 'Asesor registrado'}`
          : 'Emitida · pendiente de firma para pasar al Paso 2',
    },
    {
      numero: 2,
      tipo: 'DICTAMEN' as TipoResolucionBackend,
      nombre: 'Dictamen de Proyecto',
      serie: 'ORD',
      completado: p2Firmado,
      enEmitido:
        Boolean(ficha.dictaminantesResolucionId) &&
        !ficha.dictaminante3Id &&
        !p2Firmado,
      habilitado:
        puedeEmitir &&
        expedienteEnProceso &&
        p1Firmado &&
        !ficha.dictaminante1Id &&
        !ficha.dictaminantesResolucionId &&
        sinFirmaPendiente,
      detalleEstado: !p1Firmado
        ? 'Requiere completar y firmar el Paso 1'
        : p2Firmado
          ? 'Título y 2 dictaminantes firmados'
          : Boolean(ficha.dictaminantesResolucionId)
            ? 'Emitida · pendiente de firma'
            : 'Listo para registrar título y 2 dictaminantes',
    },
    {
      numero: 3,
      tipo: 'INSCRIPCION' as TipoResolucionBackend,
      nombre: 'Inscripción de Proyecto',
      serie: 'ORD',
      completado: p3Firmado,
      enEmitido: Boolean(ficha.inscripcionResolucionId) && !p3Firmado,
      habilitado:
        puedeEmitir &&
        expedienteEnProceso &&
        p2Firmado &&
        !ficha.inscripcionResolucionId &&
        sinFirmaPendiente,
      detalleEstado: !p2Firmado
        ? 'Requiere completar y firmar el Paso 2'
        : p3Firmado
          ? 'Proyecto inscrito y resolución firmada'
          : Boolean(ficha.inscripcionResolucionId)
            ? 'Emitida · pendiente de firma'
            : 'Listo para emitir inscripción del proyecto',
    },
    {
      numero: 4,
      tipo: 'TERCER_DICT' as TipoResolucionBackend,
      nombre: 'Tercer Dictaminante',
      serie: 'ORD',
      completado: p4Firmado,
      enEmitido:
        (Boolean(ficha.dictaminante3Id) || Boolean(resTercerDictOrig)) && !p4Firmado,
      habilitado:
        puedeEmitir &&
        expedienteEnProceso &&
        p3Firmado &&
        !ficha.dictaminante3Id &&
        !resTercerDictOrig &&
        sinFirmaPendiente,
      detalleEstado: !p3Firmado
        ? 'Requiere completar y firmar el Paso 3'
        : p4Firmado
          ? `Terna completa · ${dict3ActualNombre ? formatearNombreDocenteVisual(dict3ActualNombre) : '3er dictaminante'}`
          : Boolean(ficha.dictaminante3Id)
            ? 'Emitida · pendiente de firma'
            : 'Listo para designar al tercer dictaminante',
    },
    {
      numero: 5,
      tipo: 'APTO' as TipoResolucionBackend,
      nombre: 'Apto para Título Profesional',
      serie: 'CF',
      completado: todosAptosFirmados,
      enEmitido:
        tesistasActivos.some((t) => Boolean(t.aptoResolucionId)) &&
        !todosAptosFirmados,
      habilitado:
        puedeEmitir &&
        expedienteEnProceso &&
        p4Firmado &&
        tesistasActivos.some((t) => !t.aptoResolucionId),
      detalleEstado: !p4Firmado
        ? 'Requiere completar y firmar el Paso 4'
        : todosAptosFirmados
          ? 'Apto de Consejo de Facultad firmado'
          : 'Pendiente emitir o firmar el Apto por tesista',
    },
    {
      numero: 6,
      tipo: 'FECHA_HORA' as TipoResolucionBackend,
      nombre: 'Fecha y Hora de Sustentación',
      serie: 'ORD',
      completado: p6Firmado,
      enEmitido: Boolean(ficha.fechaHoraResolucionId) && !p6Firmado,
      habilitado:
        puedeEmitir &&
        expedienteEnProceso &&
        todosAptosFirmados &&
        !ficha.fechaHoraResolucionId &&
        sinFirmaPendiente,
      detalleEstado: !todosAptosFirmados
        ? 'Requiere todos los Aptos firmados en el Paso 5'
        : p6Firmado
          ? 'Jurado, fecha y hora firmados'
          : Boolean(ficha.fechaHoraResolucionId)
            ? 'Emitida · pendiente de firma'
            : 'Listo para programar jurado, fecha y hora',
    },
    {
      numero: 7,
      tipo: 'TITULO' as TipoResolucionBackend,
      nombre: 'Título Profesional',
      serie: 'CF',
      completado: todosTituladosFirmados,
      enEmitido:
        tesistasActivos.some((t) => Boolean(t.tituloResolucionId)) &&
        !todosTituladosFirmados,
      habilitado:
        puedeEmitir &&
        expedienteEnProceso &&
        p6Firmado &&
        tesistasActivos.some((t) => !t.tituloResolucionId),
      detalleEstado: !p6Firmado
        ? 'Requiere completar y firmar el Paso 6'
        : todosTituladosFirmados
          ? 'Resolución de Título firmada'
          : 'Listo para registrar nota (14–20) y emitir título',
    },
  ];

  const pasosCompletadosCount = etapas.filter((e) => e.completado).length;
  const porcentajeProgreso = Math.round((pasosCompletadosCount / etapas.length) * 100);
  const claseInput =
    'w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors';

  const abrirFormulario = (tipo: TipoResolucionBackend) => {
    setErrorEmision(null);
    setDetalleCausaManual('');
    limpiarPreview();
    skipDebounceRef.current = true;
    setAccionActiva(tipo);

    if (tipo === 'ASESOR') {
      setAsesorId('');
      setFechaCartaAceptacion(new Date().toISOString().slice(0, 10));
    }
    if (tipo === 'DICTAMEN') {
      setDict1Id('');
      setDict2Id('');
      setTituloProyecto(ficha.tituloActual || '');
    }
    if (tipo === 'TERCER_DICT') {
      setDict3Id('');
    }
    if (tipo === 'APTO') {
      const sinApto = tesistasActivos.find((t) => !t.aptoResolucionId);
      if (sinApto) setTesistaSeleccionadoId(sinApto.id);
    }
    if (tipo === 'FECHA_HORA') {
      setPresidenteId(ficha.dictaminante1Id || '');
      setSecretarioId(ficha.dictaminante2Id || '');
      setVocalId(ficha.dictaminante3Id || '');
      const proxFecha = new Date();
      proxFecha.setDate(proxFecha.getDate() + 7);
      setFechaSustProgramada(proxFecha.toISOString().slice(0, 10));
    }
    if (tipo === 'TITULO') {
      const sinTit = tesistasActivos.find((t) => !t.tituloResolucionId);
      if (sinTit) setTesistaSeleccionadoId(sinTit.id);
    }
    if (tipo === 'CAMBIO_ASESOR') {
      setAsesorId('');
      const c = causas.find((x) => x.ambito === 'CAMBIO_ASESOR');
      if (c) setCausaIdSeleccionada(c.id);
    }
    if (tipo === 'CAMBIO_TITULO') {
      setTituloProyecto(ficha.tituloActual || '');
    }
    if (tipo === 'CAMBIO_DICTAMINANTE') {
      setDictSalienteId(ficha.dictaminante3Id || ficha.dictaminante1Id || '');
      setDictEntranteId('');
      const c = causas.find((x) => x.ambito === 'CAMBIO_DICTAMINANTE');
      if (c) setCausaIdSeleccionada(c.id);
    }
    if (tipo === 'DESISTIMIENTO') {
      if (tesistasActivos.length > 0) {
        setTesistaSeleccionadoId(tesistasActivos[0].id);
      }
    }
    if (tipo === 'DSE') {
      const vigentes = resoluciones.filter(
        (r) => r.situacionJuridica === 'VIGENTE' && r.tipo !== 'DSE',
      );
      if (vigentes.length > 0) {
        setIdsAfectadosDse([vigentes[vigentes.length - 1].id]);
      } else {
        setIdsAfectadosDse([]);
      }
      const c = causas.find((x) => x.ambito === 'DSE');
      if (c) setCausaIdSeleccionada(c.id);
    }

    requestAnimationFrame(() => {
      workspaceEmisionRef.current?.scrollIntoView({
        behavior: 'smooth',
        block: 'start',
      });
    });
  };

  const handleActualizarPreview = () => {
    skipDebounceRef.current = true;
    setPreviewNonce((n) => n + 1);
  };

  const handleAbrirPreviewEnPestana = () => {
    if (!previewUrl) return;
    window.open(previewUrl, '_blank', 'noopener,noreferrer');
  };

  // Construye y envía POST /resoluciones/emitir con CrearResolucionDto exacto
  const handleEjecutarEmision = async (e: FormEvent) => {
    e.preventDefault();
    if (!accionActiva) return;

    setErrorEmision(null);

    if (accionActiva === 'ASESOR') {
      if (!asesorId) {
        toast.error('Seleccione un Docente Asesor.');
        return;
      }
      if (!fechaCartaAceptacion) {
        toast.error('Ingrese la fecha de la carta de aceptación del asesor.');
        return;
      }
    } else if (accionActiva === 'DICTAMEN') {
      if (!tituloProyecto.trim() || !dict1Id || !dict2Id || dict1Id === dict2Id) {
        toast.error(
          'Ingrese el título del proyecto y seleccione dos dictaminantes distintos.',
        );
        return;
      }
    } else if (accionActiva === 'TERCER_DICT') {
      if (!dict3Id) {
        toast.error('Seleccione el Tercer Dictaminante.');
        return;
      }
    } else if (accionActiva === 'APTO') {
      const tesistaObj = tesistasActivos.find(
        (t) => t.id === tesistaSeleccionadoId,
      );
      if (!tesistaObj) {
        toast.error('Seleccione el tesista a declarar Apto.');
        return;
      }
    } else if (accionActiva === 'FECHA_HORA') {
      if (
        !presidenteId ||
        !secretarioId ||
        !vocalId ||
        new Set([presidenteId, secretarioId, vocalId]).size < 3
      ) {
        toast.error(
          'Debe asignar 3 dictaminantes distintos a los cargos de Presidente, Secretario y Vocal.',
        );
        return;
      }
    } else if (accionActiva === 'TITULO') {
      const tesistaObj = tesistasActivos.find(
        (t) => t.id === tesistaSeleccionadoId,
      );
      if (!tesistaObj) {
        toast.error('Seleccione el tesista.');
        return;
      }
      if (!Number.isInteger(notaSust) || notaSust < 14 || notaSust > 20) {
        toast.error('La nota de sustentación es obligatoria y debe ser un número entero entre 14 y 20.');
        return;
      }
    } else if (accionActiva === 'CAMBIO_ASESOR') {
      if (!asesorId) {
        toast.error('Seleccione el nuevo Docente Asesor.');
        return;
      }
    } else if (accionActiva === 'CAMBIO_TITULO') {
      if (!tituloProyecto.trim()) {
        toast.error('Ingrese el nuevo título de la tesis.');
        return;
      }
    } else if (accionActiva === 'CAMBIO_DICTAMINANTE') {
      if (!dictSalienteId || !dictEntranteId) {
        toast.error('Seleccione el dictaminante saliente y el entrante.');
        return;
      }
    } else if (accionActiva === 'DESISTIMIENTO') {
      const desistente = tesistasActivos.find(
        (t) => t.id === tesistaSeleccionadoId,
      );
      if (!desistente) {
        toast.error('Seleccione el tesista desistente.');
        return;
      }
    } else if (accionActiva === 'DSE') {
      if (idsAfectadosDse.length === 0) {
        toast.error('Seleccione al menos una resolución vigente a dejar sin efecto.');
        return;
      }
    }

    // Validación de respaldo en frontend: todos los docentes asignados deben tener prefijo, grado y correo completos
    const idsDocentesAValidar: string[] = [];
    if (accionActiva === 'ASESOR' || accionActiva === 'CAMBIO_ASESOR') {
      if (asesorId) idsDocentesAValidar.push(asesorId);
    } else if (accionActiva === 'DICTAMEN') {
      if (dict1Id) idsDocentesAValidar.push(dict1Id);
      if (dict2Id) idsDocentesAValidar.push(dict2Id);
    } else if (accionActiva === 'TERCER_DICT') {
      if (dict3Id) idsDocentesAValidar.push(dict3Id);
    } else if (accionActiva === 'CAMBIO_DICTAMINANTE') {
      if (dictEntranteId) idsDocentesAValidar.push(dictEntranteId);
    } else if (accionActiva === 'FECHA_HORA') {
      if (presidenteId) idsDocentesAValidar.push(presidenteId);
      if (secretarioId) idsDocentesAValidar.push(secretarioId);
      if (vocalId) idsDocentesAValidar.push(vocalId);
    }

    for (const idDoc of idsDocentesAValidar) {
      const docObj = docentesActivos.find((d) => d.docenteId === idDoc);
      if (docObj && !esDocenteDatosCompletos(docObj)) {
        const faltantes = camposFaltantesDocente(docObj);
        const msg = `No se puede emitir la resolución: al docente ${docObj.nombreCompleto} le faltan datos obligatorios (${faltantes.join(', ')}). Complete sus datos desde el buscador antes de continuar.`;
        setErrorEmision(msg);
        toast.error(msg);
        return;
      }
    }

    const payload = construirPayloadEmision();
    if (!payload) return;

    const dto: CrearResolucionDtoPayload = {
      expedienteId: payload.expedienteId,
      tipo: payload.tipo,
      ...(payload.serie ? { serie: payload.serie } : {}),
      ...(payload.tesistaId ? { tesistaId: payload.tesistaId } : {}),
      ...(payload.resolucionAntecedenteId
        ? { resolucionAntecedenteId: payload.resolucionAntecedenteId }
        : {}),
      datosEspecificos: payload.datosEspecificos,
    };

    setProcesandoAccion(true);
    try {
      const creada = await apiFetch<ResolucionDetalle>('/resoluciones/emitir', {
        servicio: 'titulacion',
        method: 'POST',
        body: JSON.stringify(dto),
      });

      toast.success(
        `Resolución ${creada.numeroCompleto} emitida con éxito (Estado: EMITIDO).`,
        {
          description:
            'Diríjase al módulo de Firma Digital para firmar y validar el documento antes del siguiente paso.',
        },
      );
      setAccionActiva(null);
      setErrorEmision(null);
      limpiarPreview();
      await cargarTodo();
    } catch (err) {
      const msg =
        err instanceof ApiError
          ? err.message
          : 'Ocurrió un error al emitir la resolución.';
      setErrorEmision(msg);
      toast.error(msg);
    } finally {
      setProcesandoAccion(false);
    }
  };

  const handleVerPdf = async (res: ResolucionDetalle) => {
    if (abriendoPdfId === res.id) return;
    setAbriendoPdfId(res.id);
    try {
      if (res.estadoDocumental === 'FIRMADO' && res.pdfFirmadoPath) {
        await abrirPdfAutenticado(`/firmas/${res.id}/pdf-firmado`, 'firmas');
      } else {
        await abrirPdfAutenticado(`/documentos/${res.id}/pdf`, 'documentos');
      }
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo abrir el documento PDF.');
    } finally {
      setAbriendoPdfId(null);
    }
  };

  const ternaVigentesOpciones = [
    {
      id: ficha.dictaminante1Id || '',
      nombre: dict1ActualNombre
        ? formatearNombreDocenteVisual(dict1ActualNombre)
        : 'Dictaminante 1',
    },
    {
      id: ficha.dictaminante2Id || '',
      nombre: dict2ActualNombre
        ? formatearNombreDocenteVisual(dict2ActualNombre)
        : 'Dictaminante 2',
    },
    {
      id: ficha.dictaminante3Id || '',
      nombre: dict3ActualNombre
        ? formatearNombreDocenteVisual(dict3ActualNombre)
        : 'Dictaminante 3',
    },
  ].filter((x) => Boolean(x.id));

  return (
    <div className="space-y-6 pb-12 w-full">
      {/* 1. Cabecera alineada a los demás módulos UAC */}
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
          <Link
            href="/dashboard/expedientes"
            className="hover:text-gray-900 transition-colors"
          >
            Expedientes
          </Link>
          <ChevronRight className="w-4 h-4 mx-1 text-gray-400" />
          <span className="font-mono font-medium text-gray-800">
            {ficha.codigoExpediente}
          </span>
        </nav>

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <Link
              href="/dashboard/expedientes"
              title="Volver al listado de expedientes"
              className="mt-1 p-2.5 rounded-xl border border-gray-200 bg-white text-gray-600 shadow-xs hover:bg-gray-50 hover:text-[#123C6A] transition-colors shrink-0"
            >
              <ArrowLeft className="w-4 h-4" />
            </Link>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-2xl sm:text-3xl font-bold font-mono text-[#123C6A] tracking-tight">
                  {formatearMayusculasVisual(ficha.codigoExpediente)}
                </h1>
                <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-[#EAF3FB] text-[#123C6A] border border-[#C2DDF2]">
                  {ficha.escuelaProfesional.nombre.replace(
                    'Escuela Profesional de ',
                    '',
                  )}
                </span>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold ${
                    PASOS_EXPEDIENTE_TEMA[Math.min(Math.max(ficha.pasoActual, 1), 7)]?.claseBadge ??
                    'bg-gray-100 text-gray-700'
                  }`}
                >
                  <span>Paso {Math.min(Math.max(ficha.pasoActual, 1), 7)} de 7</span>
                </span>
              </div>
              <p className="text-sm text-gray-500 mt-1">
                {ficha.escuelaProfesional.gradoBachiller} ·{' '}
                <span className="text-gray-700 font-medium">
                  {ficha.escuelaProfesional.tituloProfesional}
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            {dictaminantesCongeladosPorPaso6 && (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-sm font-semibold bg-gray-100 text-gray-700 border border-gray-200">
                <Lock className="w-4 h-4 text-gray-500" />
                <span>Jurado fijado</span>
              </span>
            )}

            <span
              className={`px-4 py-2 rounded-xl text-sm font-semibold border ${
                ficha.estado === 'EN_PROCESO'
                  ? 'bg-[#EAF3FB] text-[#123C6A] border-[#C2DDF2]'
                  : ficha.estado === 'FINALIZADO'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : 'bg-rose-50 text-rose-700 border-rose-200'
              }`}
            >
              {ficha.estado === 'EN_PROCESO'
                ? 'En proceso'
                : ficha.estado === 'FINALIZADO'
                  ? 'Finalizado'
                  : 'Anulado'}
            </span>
          </div>
        </div>
      </div>

      {/* 2. Aviso limpio si existe resolución pendiente de firma (sin dorado/ámbar) */}
      {resolucionesPendientesFirma.length > 0 && (
        <div className="bg-white border border-[#2880C5] rounded-2xl p-5 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-[#EAF3FB] border border-[#C2DDF2] flex items-center justify-center shrink-0">
              <FileSignature className="w-5 h-5 text-[#123C6A]" />
            </div>
            <div>
              <p className="text-base font-bold text-[#123C6A]">
                Resolución pendiente de firma
              </p>
              <p className="text-sm text-gray-600 mt-0.5">
                <span className="font-mono font-semibold text-[#123C6A]">
                  {resolucionesPendientesFirma
                    .map((r) => r.numeroCompleto)
                    .join(', ')}
                </span>{' '}
                debe firmarse y validarse en el módulo de Firmas antes de continuar con el siguiente paso.
              </p>
            </div>
          </div>

          <Link
            href="/dashboard/firmas"
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2880C5] px-5 h-10 text-sm font-semibold text-white shadow-sm hover:bg-[#1E73BE] transition-colors shrink-0"
          >
            <FileSignature className="w-4 h-4" />
            <span>Ir a Firmas</span>
            <ExternalLink className="w-4 h-4" />
          </Link>
        </div>
      )}

      {/* =================================================================== */}
      {/* 3. ESPACIO ACTIVO DE EMISIÓN + VISTA PREVIA DEL PDF EN VIVO         */}
      {/* =================================================================== */}
      {accionActiva && (
        <div
          ref={workspaceEmisionRef}
          className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start scroll-mt-6"
        >
          {/* COLUMNA IZQUIERDA (5 Columnas): FORMULARIO ACTIVO */}
          <div className="xl:col-span-5 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            {/* Franja superior sutil de los 7 colores UAC */}
            <FranjaTahuantinsuyo />

            <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#123C6A]">
                  {ETIQUETA_TIPO_RESOLUCION[accionActiva]}
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Completa los datos y revisa el borrador a la derecha
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setAccionActiva(null);
                  setErrorEmision(null);
                  limpiarPreview();
                }}
                aria-label="Cerrar formulario"
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleEjecutarEmision} className="p-6 space-y-4">
              {/* Mensaje de error del backend */}
              {errorEmision && (
                <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-900 space-y-2">
                  <div className="flex items-start gap-2.5">
                    <AlertTriangle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
                    <p className="font-medium text-xs leading-relaxed">
                      {errorEmision}
                    </p>
                  </div>
                  {errorEmision.toLowerCase().includes('firma') && (
                    <Link
                      href="/dashboard/firmas"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#123C6A] hover:underline"
                    >
                      <FileSignature className="w-3.5 h-3.5" />
                      <span>Ir al módulo de Firmas</span>
                    </Link>
                  )}
                </div>
              )}

              {/* PASO 1: NOMBRAMIENTO DE ASESOR */}
              {accionActiva === 'ASESOR' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Docente Asesor
                    </label>
                    <SelectorDocente
                      value={asesorId}
                      onChange={setAsesorId}
                      docentes={docentesEmbudo}
                      escuelaExpedienteId={ficha.escuelaProfesionalId}
                      nombreEscuela={ficha.escuelaProfesional.nombre}
                      escuelas={escuelas}
                      departamentos={departamentos}
                      onDocenteSincronizado={handleDocenteSincronizado}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Fecha de carta de aceptación *
                    </label>
                    <input
                      type="date"
                      required
                      value={fechaCartaAceptacion}
                      onChange={(e) => setFechaCartaAceptacion(e.target.value)}
                      className={claseInput}
                    />
                  </div>
                </div>
              )}

              {/* PASO 2: DICTAMEN DE PROYECTO */}
              {accionActiva === 'DICTAMEN' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Título del proyecto de tesis *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={tituloProyecto}
                      onChange={(e) => setTituloProyecto(e.target.value)}
                      placeholder="Ingresa el título completo del proyecto de tesis..."
                      className={claseInput}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Dictaminante 1
                    </label>
                    <SelectorDocente
                      value={dict1Id}
                      onChange={setDict1Id}
                      docentes={docentesEmbudo}
                      excluirIds={[ficha.asesorDocenteId]}
                      escuelaExpedienteId={ficha.escuelaProfesionalId}
                      nombreEscuela={ficha.escuelaProfesional.nombre}
                      escuelas={escuelas}
                      departamentos={departamentos}
                      onDocenteSincronizado={handleDocenteSincronizado}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Dictaminante 2
                    </label>
                    <SelectorDocente
                      value={dict2Id}
                      onChange={setDict2Id}
                      docentes={docentesEmbudo}
                      excluirIds={[ficha.asesorDocenteId, dict1Id]}
                      escuelaExpedienteId={ficha.escuelaProfesionalId}
                      nombreEscuela={ficha.escuelaProfesional.nombre}
                      escuelas={escuelas}
                      departamentos={departamentos}
                      onDocenteSincronizado={handleDocenteSincronizado}
                    />
                  </div>
                </div>
              )}

              {/* PASO 3: INSCRIPCIÓN DE PROYECTO */}
              {accionActiva === 'INSCRIPCION' && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-2">
                  <p className="text-xs font-semibold text-[#123C6A]">
                    Título a inscribir
                  </p>
                  <p className="text-sm font-medium text-gray-900 leading-relaxed">
                    {ficha.tituloActual}
                  </p>
                  <p className="text-xs text-gray-500 pt-1">
                    Se asignará numeración correlativa para{' '}
                    <b>{ficha.escuelaProfesional.nombre}</b>.
                  </p>
                </div>
              )}

              {/* PASO 4: TERCER DICTAMINANTE */}
              {accionActiva === 'TERCER_DICT' && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Tercer Dictaminante
                  </label>
                  <SelectorDocente
                    value={dict3Id}
                    onChange={setDict3Id}
                    docentes={docentesEmbudo}
                    excluirIds={[
                      ficha.asesorDocenteId,
                      ficha.dictaminante1Id,
                      ficha.dictaminante2Id,
                    ]}
                    escuelaExpedienteId={ficha.escuelaProfesionalId}
                    nombreEscuela={ficha.escuelaProfesional.nombre}
                    escuelas={escuelas}
                    departamentos={departamentos}
                    onDocenteSincronizado={handleDocenteSincronizado}
                  />
                </div>
              )}

              {/* PASO 5: APTO PARA TÍTULO PROFESIONAL (CF) */}
              {accionActiva === 'APTO' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Tesista a declarar Apto
                    </label>
                    <select
                      value={tesistaSeleccionadoId}
                      onChange={(e) =>
                        setTesistaSeleccionadoId(e.target.value)
                      }
                      className={claseInput}
                    >
                      {tesistasActivos
                        .filter((t) => !t.aptoResolucionId)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {formatearMayusculasVisual(t.persona.nombreCompleto)} (
                            {formatearMayusculasVisual(
                              t.persona.codigoUniversitario,
                            ) || 'S/C'}
                            )
                          </option>
                        ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      N.° de Informe de Secretaría Académica *
                    </label>
                    <input
                      type="text"
                      required
                      value={numInformeSec}
                      onChange={(e) => setNumInformeSec(e.target.value)}
                      className={`${claseInput} uppercase`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Fecha del informe *
                    </label>
                    <input
                      type="date"
                      required
                      value={fechaInformeSec}
                      onChange={(e) => setFechaInformeSec(e.target.value)}
                      className={claseInput}
                    />
                  </div>
                </div>
              )}

              {/* PASO 6: FECHA Y HORA DE SUSTENTACIÓN */}
              {accionActiva === 'FECHA_HORA' && (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 text-[13px] text-gray-600 leading-relaxed">
                    Asigna los cargos de Presidente, Secretario y Vocal entre los 3 dictaminantes.{' '}
                    <b className="text-gray-900">
                      {asesorActualNombre
                        ? formatearNombreDocenteVisual(asesorActualNombre)
                        : 'El asesor'}
                    </b>{' '}
                    se incluye automáticamente como 4.° miembro.
                  </div>
                  <div className="space-y-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Presidente del Jurado
                      </label>
                      <select
                        value={presidenteId}
                        onChange={(e) => setPresidenteId(e.target.value)}
                        className={claseInput}
                      >
                        {ternaVigentesOpciones.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Secretario del Jurado
                      </label>
                      <select
                        value={secretarioId}
                        onChange={(e) => setSecretarioId(e.target.value)}
                        className={claseInput}
                      >
                        {ternaVigentesOpciones.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Vocal / Dictaminante
                      </label>
                      <select
                        value={vocalId}
                        onChange={(e) => setVocalId(e.target.value)}
                        className={claseInput}
                      >
                        {ternaVigentesOpciones.map((d) => (
                          <option key={d.id} value={d.id}>
                            {d.nombre}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Fecha programada *
                      </label>
                      <input
                        type="date"
                        required
                        value={fechaSustProgramada}
                        onChange={(e) =>
                          setFechaSustProgramada(e.target.value)
                        }
                        className={claseInput}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Hora (24h) *
                      </label>
                      <input
                        type="time"
                        required
                        value={horaSustProgramada}
                        onChange={(e) =>
                          setHoraSustProgramada(e.target.value)
                        }
                        className={claseInput}
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Modalidad
                      </label>
                      <select
                        value={modalidadSust}
                        onChange={(e) =>
                          setModalidadSust(
                            e.target.value as 'PRESENCIAL' | 'VIRTUAL',
                          )
                        }
                        className={claseInput}
                      >
                        <option value="PRESENCIAL">Presencial</option>
                        <option value="VIRTUAL">Virtual</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Lugar / Referencia *
                      </label>
                      <input
                        type="text"
                        required
                        value={lugarSust}
                        onChange={(e) => setLugarSust(e.target.value)}
                        className={claseInput}
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* PASO 7: TÍTULO PROFESIONAL (CF) */}
              {accionActiva === 'TITULO' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Tesista que aprobó la sustentación
                    </label>
                    <select
                      value={tesistaSeleccionadoId}
                      onChange={(e) =>
                        setTesistaSeleccionadoId(e.target.value)
                      }
                      className={claseInput}
                    >
                      {tesistasActivos
                        .filter((t) => !t.tituloResolucionId)
                        .map((t) => (
                          <option key={t.id} value={t.id}>
                            {formatearMayusculasVisual(t.persona.nombreCompleto)} (
                            {formatearMayusculasVisual(
                              t.persona.codigoUniversitario,
                            ) || 'S/C'}
                            )
                          </option>
                        ))}
                    </select>
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Nota de sustentación (14 a 20) <span className="text-rose-600">*</span>
                      </label>
                      <input
                        type="number"
                        min={14}
                        max={20}
                        step={1}
                        required
                        aria-required="true"
                        placeholder="Ej. 17"
                        value={Number.isNaN(notaSust) ? '' : notaSust}
                        onChange={(e) => {
                          const raw = e.target.value;
                          setNotaSust(raw === '' ? NaN : Number(raw));
                        }}
                        className={`${claseInput} font-bold`}
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Fecha de sustentación *
                      </label>
                      <input
                        type="date"
                        required
                        value={fechaSustReal}
                        onChange={(e) => setFechaSustReal(e.target.value)}
                        className={claseInput}
                      />
                    </div>
                  </div>
                  <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 flex items-center justify-between gap-2">
                    <span className="text-xs font-medium text-gray-500">
                      Mención correspondiente
                    </span>
                    <span className="font-bold text-[#123C6A] text-sm">
                      {calcularMencionPreview(notaSust)}
                    </span>
                  </div>
                </div>
              )}

              {/* COMPLEMENTARIA 1: CAMBIO DE ASESOR */}
              {accionActiva === 'CAMBIO_ASESOR' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Nuevo Docente Asesor
                    </label>
                    <SelectorDocente
                      value={asesorId}
                      onChange={setAsesorId}
                      docentes={docentesEmbudo}
                      excluirIds={[
                        ficha.asesorDocenteId,
                        ficha.dictaminante1Id,
                        ficha.dictaminante2Id,
                        ficha.dictaminante3Id,
                      ]}
                      escuelaExpedienteId={ficha.escuelaProfesionalId}
                      nombreEscuela={ficha.escuelaProfesional.nombre}
                      escuelas={escuelas}
                      departamentos={departamentos}
                      onDocenteSincronizado={handleDocenteSincronizado}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Motivo del cambio
                    </label>
                    <select
                      value={causaIdSeleccionada}
                      onChange={(e) =>
                        setCausaIdSeleccionada(Number(e.target.value))
                      }
                      className={claseInput}
                    >
                      {causas
                        .filter((c) => c.ambito === 'CAMBIO_ASESOR')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.descripcion}
                          </option>
                        ))}
                    </select>
                  </div>
                  {causaSeleccionadaObj?.requiereDetalleManual && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Especificar motivo *
                      </label>
                      <input
                        type="text"
                        required
                        value={detalleCausaManual}
                        onChange={(e) =>
                          setDetalleCausaManual(e.target.value)
                        }
                        className={claseInput}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* COMPLEMENTARIA 2: CAMBIO DE TÍTULO (DICE / DEBE DECIR) */}
              {accionActiva === 'CAMBIO_TITULO' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-500 mb-1.5">
                      Dice (título actual)
                    </label>
                    <textarea
                      rows={2}
                      readOnly
                      value={ficha.tituloActual || ''}
                      className="w-full rounded-xl border border-gray-200 bg-gray-100/80 px-3 py-2.5 text-sm text-gray-600 cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-[#123C6A] mb-1.5">
                      Debe decir (nuevo título) *
                    </label>
                    <textarea
                      rows={3}
                      required
                      value={tituloProyecto}
                      onChange={(e) => setTituloProyecto(e.target.value)}
                      className={claseInput}
                    />
                  </div>
                </div>
              )}

              {/* COMPLEMENTARIA 3: CAMBIO DE DICTAMINANTE */}
              {accionActiva === 'CAMBIO_DICTAMINANTE' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Dictaminante que sale
                    </label>
                    <select
                      value={dictSalienteId}
                      onChange={(e) => setDictSalienteId(e.target.value)}
                      className={claseInput}
                    >
                      {ternaVigentesOpciones.map((d) => (
                        <option key={d.id} value={d.id}>
                          {d.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Nuevo Dictaminante
                    </label>
                    <SelectorDocente
                      value={dictEntranteId}
                      onChange={setDictEntranteId}
                      docentes={docentesEmbudo}
                      excluirIds={[
                        ficha.asesorDocenteId,
                        ficha.dictaminante1Id,
                        ficha.dictaminante2Id,
                        ficha.dictaminante3Id,
                      ]}
                      escuelaExpedienteId={ficha.escuelaProfesionalId}
                      nombreEscuela={ficha.escuelaProfesional.nombre}
                      escuelas={escuelas}
                      departamentos={departamentos}
                      onDocenteSincronizado={handleDocenteSincronizado}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Motivo del reemplazo
                    </label>
                    <select
                      value={causaIdSeleccionada}
                      onChange={(e) =>
                        setCausaIdSeleccionada(Number(e.target.value))
                      }
                      className={claseInput}
                    >
                      {causas
                        .filter((c) => c.ambito === 'CAMBIO_DICTAMINANTE')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.descripcion}
                          </option>
                        ))}
                    </select>
                  </div>
                  {causaSeleccionadaObj?.requiereDetalleManual && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Especificar motivo *
                      </label>
                      <input
                        type="text"
                        required
                        value={detalleCausaManual}
                        onChange={(e) =>
                          setDetalleCausaManual(e.target.value)
                        }
                        className={claseInput}
                      />
                    </div>
                  )}
                </div>
              )}

              {/* COMPLEMENTARIA 4: DESISTIMIENTO */}
              {accionActiva === 'DESISTIMIENTO' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Tesista que desiste
                    </label>
                    <select
                      value={tesistaSeleccionadoId}
                      onChange={(e) =>
                        setTesistaSeleccionadoId(e.target.value)
                      }
                      className={claseInput}
                    >
                      {tesistasActivos.map((t) => (
                        <option key={t.id} value={t.id}>
                          {formatearMayusculasVisual(t.persona.nombreCompleto)} (
                          {formatearMayusculasVisual(
                            t.persona.codigoUniversitario,
                          ) || 'S/C'}
                          )
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Referencia de solicitud *
                    </label>
                    <input
                      type="text"
                      required
                      value={refSolicitudDesistimiento}
                      onChange={(e) =>
                        setRefSolicitudDesistimiento(e.target.value)
                      }
                      className={`${claseInput} uppercase`}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Observación (opcional)
                    </label>
                    <input
                      type="text"
                      value={fundamentoDesistimiento}
                      onChange={(e) =>
                        setFundamentoDesistimiento(e.target.value)
                      }
                      className={claseInput}
                    />
                  </div>
                </div>
              )}

              {/* COMPLEMENTARIA 5: DEJAR SIN EFECTO (DSE) */}
              {accionActiva === 'DSE' && (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Serie de la resolución
                    </label>
                    <select
                      value={serieDse}
                      onChange={(e) =>
                        setSerieDse(e.target.value as 'ORD' | 'CF')
                      }
                      className={claseInput}
                    >
                      <option value="ORD">Ordinaria (ORD)</option>
                      <option value="CF">Consejo de Facultad (CF)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Resoluciones vigentes a dejar sin efecto
                    </label>
                    <div className="max-h-40 overflow-y-auto border border-gray-200 rounded-xl p-3 space-y-2 bg-gray-50">
                      {resoluciones
                        .filter(
                          (r) =>
                            r.situacionJuridica === 'VIGENTE' &&
                            r.tipo !== 'DSE',
                        )
                        .map((r) => (
                          <label
                            key={r.id}
                            className="flex items-center gap-2.5 text-xs cursor-pointer"
                          >
                            <input
                              type="checkbox"
                              checked={idsAfectadosDse.includes(r.id)}
                              onChange={(e) => {
                                if (e.target.checked) {
                                  setIdsAfectadosDse((prev) => [
                                    ...prev,
                                    r.id,
                                  ]);
                                } else {
                                  setIdsAfectadosDse((prev) =>
                                    prev.filter((id) => id !== r.id),
                                  );
                                }
                              }}
                            />
                            <span className="font-mono font-semibold text-[#123C6A]">
                              {r.numeroCompleto}
                            </span>
                            <span className="text-gray-600">
                              · {ETIQUETA_TIPO_RESOLUCION[r.tipo] ?? r.tipo}
                            </span>
                          </label>
                        ))}
                    </div>
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Motivo
                    </label>
                    <select
                      value={causaIdSeleccionada}
                      onChange={(e) =>
                        setCausaIdSeleccionada(Number(e.target.value))
                      }
                      className={claseInput}
                    >
                      {causas
                        .filter((c) => c.ambito === 'DSE')
                        .map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.descripcion}
                          </option>
                        ))}
                    </select>
                  </div>
                  {causaSeleccionadaObj?.requiereDetalleManual && (
                    <div>
                      <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                        Especificar motivo *
                      </label>
                      <input
                        type="text"
                        required
                        value={detalleCausaManual}
                        onChange={(e) =>
                          setDetalleCausaManual(e.target.value)
                        }
                        className={claseInput}
                      />
                    </div>
                  )}
                  <label className="flex items-center gap-2.5 p-3 rounded-xl bg-rose-50/70 border border-rose-200 text-rose-800 text-xs font-semibold cursor-pointer">
                    <input
                      type="checkbox"
                      checked={reinicioIntegralDse}
                      onChange={(e) =>
                        setReinicioIntegralDse(e.target.checked)
                      }
                    />
                    <span>Reinicio integral del trámite</span>
                  </label>
                </div>
              )}

              <div className="pt-2 flex items-center gap-3">
                <button
                  type="submit"
                  disabled={procesandoAccion}
                  className="flex-1 flex items-center justify-center gap-2 rounded-xl bg-[#2880C5] py-3 px-5 text-sm font-semibold text-white shadow-sm hover:bg-[#1E73BE] disabled:opacity-60 transition-colors"
                >
                  {procesandoAccion ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Emitiendo...</span>
                    </>
                  ) : (
                    <span>Confirmar y emitir</span>
                  )}
                </button>
              </div>
            </form>
          </div>

          {/* COLUMNA DERECHA (7 Columnas): VISTA PREVIA PDF EN VIVO */}
          <div className="xl:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden xl:sticky xl:top-6">
            <div className="flex flex-wrap items-center justify-between gap-3 px-6 py-4 border-b border-gray-100">
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-blue-50 border border-blue-100 flex items-center justify-center text-[#123C6A] shrink-0">
                  <Eye className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h3 className="text-sm font-bold text-[#123C6A]">
                      Vista previa del documento
                    </h3>
                    {previewCargando ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-blue-50 text-[#123C6A]">
                        <Loader2 className="w-3 h-3 animate-spin" />
                        <span>Actualizando...</span>
                      </span>
                    ) : previewUrl && !previewError ? (
                      <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-medium bg-emerald-50 text-emerald-700">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-500" />
                        <span>Listo</span>
                      </span>
                    ) : null}
                  </div>
                  <p className="text-xs text-gray-500 truncate">
                    {ETIQUETA_TIPO_RESOLUCION[accionActiva]} · {ficha.codigoExpediente}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={handleActualizarPreview}
                  disabled={previewCargando}
                  className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl border border-gray-200 bg-white hover:bg-gray-50 text-gray-700 text-xs font-semibold disabled:opacity-50 transition-colors"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${previewCargando ? 'animate-spin' : ''}`}
                  />
                  <span>Actualizar</span>
                </button>
                <button
                  type="button"
                  onClick={handleAbrirPreviewEnPestana}
                  disabled={!previewUrl}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#2880C5] hover:bg-[#1E73BE] text-white text-xs font-semibold disabled:opacity-40 transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  <span>Abrir PDF</span>
                </button>
              </div>
            </div>

            <div className="relative h-[680px] xl:h-[760px] bg-slate-100">
              {previewError ? (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-3">
                  <div className="w-11 h-11 rounded-2xl bg-amber-50 border border-amber-100 text-amber-600 flex items-center justify-center">
                    <AlertTriangle className="w-5 h-5" />
                  </div>
                  <div className="space-y-1 max-w-md">
                    <p className="text-sm font-bold text-gray-900">
                      Vista previa no disponible
                    </p>
                    <p className="text-xs text-rose-600">
                      {previewError}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleActualizarPreview}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2880C5] hover:bg-[#1E73BE] text-white text-xs font-semibold shadow-xs transition-colors"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Reintentar</span>
                  </button>
                </div>
              ) : previewUrl ? (
                <>
                  <iframe
                    src={`${previewUrl}#toolbar=1&navpanes=0`}
                    title="Vista previa del PDF de la resolución"
                    className="w-full h-full border-0 bg-white"
                  />
                  {previewCargando && (
                    <div className="absolute top-3 right-3 inline-flex items-center gap-1.5 rounded-full bg-white/95 border border-gray-200 px-3 py-1.5 text-xs font-semibold text-[#123C6A] shadow-sm">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      <span>Actualizando...</span>
                    </div>
                  )}
                </>
              ) : (
                <div className="h-full flex flex-col items-center justify-center p-8 text-center space-y-2.5">
                  <Loader2 className="w-7 h-7 text-[#123C6A] animate-spin" />
                  <p className="text-sm font-semibold text-gray-800">
                    Preparando vista previa...
                  </p>
                  <p className="text-xs text-gray-500 max-w-xs">
                    El borrador se actualiza automáticamente al editar el formulario.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* 4. GRILLA PRINCIPAL: IZQUIERDA (7 PASOS) | DERECHA (DATOS Y ACCIÓN) */}
      {/* =================================================================== */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* COLUMNA IZQUIERDA (7 cols): PROGRESO DEL TRÁMITE (7 PASOS) */}
        <div className="xl:col-span-7 bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-blue-50 rounded-xl flex items-center justify-center text-[#123C6A] shrink-0">
                <ListChecks className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#123C6A]">
                  Progreso del trámite
                </h2>
                <p className="text-xs text-gray-500">
                  {pasosCompletadosCount} de 7 pasos completados y firmados
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3">
              {/* Indicador segmentado con los 7 colores del arcoíris */}
              <div
                className="grid grid-cols-7 gap-1 w-36"
                title={`${pasosCompletadosCount} de 7 pasos completados`}
              >
                {etapas.map((etapa) => {
                  const tema = PASOS_EXPEDIENTE_TEMA[etapa.numero];
                  const activo = etapa.habilitado || etapa.enEmitido;
                  return (
                    <span
                      key={etapa.numero}
                      className={`h-2.5 rounded-full transition-all ${
                        etapa.completado
                          ? tema?.claseBarra ?? 'bg-emerald-600'
                          : activo
                            ? 'bg-emerald-500 ring-2 ring-emerald-200'
                            : 'bg-gray-200'
                      }`}
                    />
                  );
                })}
              </div>
              <span className="text-sm font-bold text-[#123C6A] tabular-nums">
                {porcentajeProgreso}%
              </span>
            </div>
          </div>

          <div className="p-5 space-y-3">
            {etapas.map((etapa) => {
              const tema = PASOS_EXPEDIENTE_TEMA[etapa.numero];
              const esPasoActivo = etapa.habilitado || etapa.enEmitido;
              return (
                <div
                  key={etapa.numero}
                  className={`px-4 py-4 rounded-xl border flex flex-wrap items-center justify-between gap-3 transition-all ${
                    esPasoActivo
                      ? 'bg-emerald-50/75 border-emerald-300 shadow-xs'
                      : etapa.completado
                        ? 'bg-white border-gray-200/80'
                        : 'bg-gray-50/60 border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-sm font-bold shrink-0 ${
                        etapa.completado
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : esPasoActivo
                            ? tema?.claseNumero ?? 'bg-emerald-600 text-white'
                            : 'bg-gray-100 text-gray-400'
                      }`}
                    >
                      {etapa.completado ? (
                        <CheckCircle2 className="w-4 h-4" />
                      ) : etapa.enEmitido ? (
                        <Clock className="w-4 h-4" />
                      ) : (
                        etapa.numero
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            etapa.completado || esPasoActivo
                              ? tema?.claseBadge ?? 'bg-gray-100 text-gray-700'
                              : 'bg-gray-100 text-gray-400 border border-gray-200/70'
                          }`}
                        >
                          <span>Paso {etapa.numero}</span>
                        </span>

                        <span
                          className={`text-sm font-semibold ${
                            esPasoActivo
                              ? 'text-emerald-950'
                              : etapa.completado
                                ? 'text-gray-900'
                                : 'text-gray-400'
                          }`}
                        >
                          {etapa.nombre}
                        </span>

                        {esPasoActivo && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-600 text-white">
                            {etapa.enEmitido ? 'Pendiente de firma' : 'En proceso'}
                          </span>
                        )}

                        {etapa.serie === 'CF' && (
                          <span className="text-[11px] font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">
                            Consejo de Facultad
                          </span>
                        )}
                      </div>
                      <p
                        className={`text-xs mt-1 ${
                          esPasoActivo
                            ? 'text-emerald-800'
                            : etapa.completado
                              ? 'text-gray-600'
                              : 'text-gray-400'
                        }`}
                      >
                        {etapa.detalleEstado}
                      </p>
                    </div>
                  </div>

                  {etapa.enEmitido ? (
                    <Link
                      href="/dashboard/firmas"
                      className="inline-flex items-center justify-center gap-1.5 w-[156px] h-9 px-3.5 rounded-lg bg-[#2880C5] hover:bg-[#1E73BE] text-white text-[13px] font-semibold transition-colors shrink-0"
                    >
                      <FileSignature className="w-3.5 h-3.5" />
                      <span>Ir a Firmas</span>
                    </Link>
                  ) : (
                    etapa.habilitado && (
                      <button
                        type="button"
                        onClick={() => abrirFormulario(etapa.tipo)}
                        className="inline-flex items-center justify-center w-[156px] h-9 px-3.5 rounded-lg bg-[#2880C5] hover:bg-[#1E73BE] text-white text-[13px] font-semibold transition-colors shrink-0"
                      >
                        Preparar Paso {etapa.numero}
                      </button>
                    )
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* COLUMNA DERECHA (5 cols): DATOS DEL EXPEDIENTE + OTRAS ACCIONES */}
        <div className="xl:col-span-5 bg-white rounded-2xl border border-gray-200 p-6 shadow-sm space-y-5">
          <div className="flex items-center justify-between gap-3 pb-4 border-b border-gray-100">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-[#EAF3FB] rounded-xl flex items-center justify-center text-[#123C6A] shrink-0">
                <FolderOpen className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-base font-bold text-[#123C6A]">
                  Datos del expediente
                </h2>
                <p className="text-xs text-gray-500">
                  {ficha.cantidadTesistas === 2 ? 'Tesis colectiva' : 'Tesis individual'}
                </p>
              </div>
            </div>
            {ficha.libroInscripcionId && (
              <span className="text-xs font-semibold bg-emerald-50 text-emerald-700 px-2.5 py-0.5 rounded-full border border-emerald-200">
                Inscrito
              </span>
            )}
          </div>

          {/* Título de tesis */}
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
            <p className="text-xs font-semibold text-gray-500 mb-1">
              Título de tesis
            </p>
            {ficha.tituloActual ? (
              <p className="text-sm font-semibold text-gray-900 leading-relaxed">
                {ficha.tituloActual}
              </p>
            ) : (
              <p className="text-sm text-gray-400 italic">
                Se registra en el Paso 2 (Dictamen de Proyecto)
              </p>
            )}
          </div>

          {/* Tesistas */}
          <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3">
            <p className="text-xs font-semibold text-gray-500">
              {ficha.tesistas.length > 1 ? 'Tesistas' : 'Tesista'}
            </p>
            <div className="space-y-3 divide-y divide-gray-200/70">
              {ficha.tesistas.map((t, idx) => {
                const rApto = obtenerResolucionPorId(t.aptoResolucionId);
                const rTit = obtenerResolucionPorId(t.tituloResolucionId);
                const notaMostrar =
                  t.notaSustentacion ??
                  rTit?.datosEspecificos?.notaSustentacion ??
                  null;
                const resMostrar =
                  t.resultadoSustentacion ??
                  rTit?.datosEspecificos?.resultadoSustentacion ??
                  null;

                return (
                  <div key={t.id} className={idx > 0 ? 'pt-3' : ''}>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span
                        className={`text-sm font-bold ${
                          t.estado === 'DESISTIDO'
                            ? 'text-gray-400 line-through'
                            : 'text-gray-900'
                        }`}
                      >
                        {formatearMayusculasVisual(t.persona.nombreCompleto)}
                      </span>
                      {t.estado !== 'ACTIVO' && (
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            t.estado === 'TITULADO'
                              ? 'bg-emerald-100 text-emerald-800'
                              : t.estado === 'APTO'
                                ? 'bg-purple-100 text-purple-800'
                                : 'bg-rose-100 text-rose-700'
                          }`}
                        >
                          {t.estado === 'TITULADO'
                            ? 'Titulado'
                            : t.estado === 'APTO'
                              ? 'Apto'
                              : 'Desistido'}
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-mono text-gray-600 mt-0.5">
                      Código:{' '}
                      {formatearMayusculasVisual(t.persona.codigoUniversitario) ||
                        '—'}
                    </p>
                    {(rApto || rTit) && (
                      <div className="mt-2 space-y-1 text-xs text-gray-600">
                        {rApto && (
                          <p>
                            Apto:{' '}
                            <span className="font-mono font-semibold text-[#123C6A]">
                              {rApto.numeroCompleto}
                            </span>
                          </p>
                        )}
                        {rTit && (
                          <p>
                            Título:{' '}
                            <span className="font-mono font-semibold text-emerald-700">
                              {rTit.numeroCompleto}
                            </span>
                            {notaMostrar !== null && (
                              <span className="text-gray-700">
                                {' '}
                                · Nota {notaMostrar}
                                {resMostrar ? ` (${resMostrar})` : ''}
                              </span>
                            )}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Asesor y Dictaminantes */}
          <div className="grid grid-cols-1 gap-3">
            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
              <p className="text-xs font-semibold text-gray-500 mb-1">
                Docente Asesor
              </p>
              <p className="text-sm font-semibold text-gray-900">
                {asesorActualNombre
                  ? formatearNombreDocenteVisual(asesorActualNombre)
                  : 'Sin designar'}
              </p>
            </div>

            <div className="bg-gray-50 rounded-xl p-4 border border-gray-100">
              <p className="text-xs font-semibold text-gray-500 mb-1.5">
                Dictaminantes
              </p>
              <div className="space-y-1 text-sm font-medium text-gray-900">
                <p>
                  <span className="text-gray-400 font-semibold mr-2">1.</span>
                  {dict1ActualNombre
                    ? formatearNombreDocenteVisual(dict1ActualNombre)
                    : '—'}
                </p>
                <p>
                  <span className="text-gray-400 font-semibold mr-2">2.</span>
                  {dict2ActualNombre
                    ? formatearNombreDocenteVisual(dict2ActualNombre)
                    : '—'}
                </p>
                <p>
                  <span className="text-gray-400 font-semibold mr-2">3.</span>
                  {dict3ActualNombre
                    ? formatearNombreDocenteVisual(dict3ActualNombre)
                    : '—'}
                </p>
              </div>
            </div>
          </div>

          {/* Otras acciones / Resoluciones complementarias */}
          {puedeEmitir && (
            <div className="pt-4 border-t border-gray-100 space-y-2.5">
              <p className="text-[13px] font-semibold text-gray-500">
                Resoluciones complementarias
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => abrirFormulario('CAMBIO_ASESOR')}
                  disabled={!p1Firmado || !expedienteEnProceso}
                  className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-[13px] font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 transition-colors"
                >
                  Cambio de Asesor
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormulario('CAMBIO_TITULO')}
                  disabled={!p2Firmado || !expedienteEnProceso}
                  className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-[13px] font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 transition-colors"
                >
                  Cambio de Título
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormulario('CAMBIO_DICTAMINANTE')}
                  disabled={
                    !p4Firmado ||
                    dictaminantesCongeladosPorPaso6 ||
                    !expedienteEnProceso
                  }
                  title={
                    dictaminantesCongeladosPorPaso6
                      ? 'Los dictaminantes ya fueron fijados en el Paso 6'
                      : ''
                  }
                  className="px-3.5 py-2 rounded-xl border border-gray-200 bg-white text-[13px] font-semibold text-gray-700 hover:bg-gray-50 hover:border-gray-300 disabled:opacity-40 transition-colors"
                >
                  Cambio de Dictaminante
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormulario('DESISTIMIENTO')}
                  disabled={
                    tesistasActivos.length !== 2 ||
                    dictaminantesCongeladosPorPaso6 ||
                    !expedienteEnProceso
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-amber-200 bg-amber-50/70 text-[13px] font-semibold text-amber-800 hover:bg-amber-100/70 disabled:opacity-40 transition-colors"
                >
                  <UserMinus className="w-4 h-4" />
                  <span>Desistimiento</span>
                </button>
                <button
                  type="button"
                  onClick={() => abrirFormulario('DSE')}
                  disabled={resoluciones.length === 0 || !expedienteEnProceso}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-rose-200 bg-rose-50/70 text-[13px] font-semibold text-rose-700 hover:bg-rose-100/70 disabled:opacity-40 transition-colors"
                >
                  <RotateCcw className="w-4 h-4" />
                  <span>Dejar Sin Efecto</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* =================================================================== */}
      {/* 5. RESOLUCIONES EMITIDAS (HISTORIAL DOCUMENTAL)                     */}
      {/* =================================================================== */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="px-6 py-5 border-b border-gray-100 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-[#EAF3FB] rounded-xl flex items-center justify-center text-[#123C6A] shrink-0">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#123C6A]">
                Resoluciones emitidas ({resoluciones.length})
              </h2>
              <p className="text-xs text-gray-500">
                Documentos generados y firmados de este expediente
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => void cargarTodo()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5 text-gray-500" />
            <span>Actualizar</span>
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
                <th className="py-3 px-3.5">Número</th>
                <th className="py-3 px-3.5">Resolución</th>
                <th className="py-3 px-3.5">Situación</th>
                <th className="py-3 px-3.5">Firma</th>
                <th className="py-3 px-3.5">Control</th>
                <th className="py-3 px-3.5 text-right">Documento</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {resoluciones.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="py-10 text-center text-sm text-gray-500"
                  >
                    Aún no se han emitido resoluciones en este expediente.
                  </td>
                </tr>
              ) : (
                [...resoluciones].reverse().map((res) => (
                  <tr key={res.id} className="hover:bg-gray-50/70 transition-colors">
                    <td className="py-3 px-3.5 font-mono text-xs xl:text-sm font-bold text-[#123C6A] whitespace-nowrap">
                      {formatearMayusculasVisual(res.numeroCompleto)}
                    </td>
                    <td className="py-3 px-3.5">
                      <span className="text-xs xl:text-sm font-medium text-gray-900">
                        {ETIQUETA_TIPO_RESOLUCION[res.tipo] ?? res.tipo}
                      </span>
                      {res.serie === 'CF' && (
                        <span className="ml-1.5 text-[11px] font-semibold px-2 py-0.5 rounded-full bg-purple-50 text-purple-700 border border-purple-100">
                          CF
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          res.situacionJuridica === 'VIGENTE'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : res.situacionJuridica === 'MODIFICADA'
                              ? 'bg-amber-50 text-amber-800 border border-amber-200'
                              : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {res.situacionJuridica === 'VIGENTE'
                          ? 'Vigente'
                          : res.situacionJuridica === 'MODIFICADA'
                            ? 'Modificada'
                            : 'Sin efecto'}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <span
                        className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                          res.estadoDocumental === 'FIRMADO'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#EAF3FB] text-[#123C6A] border border-[#C2DDF2]'
                        }`}
                      >
                        {res.estadoDocumental === 'FIRMADO'
                          ? 'Firmado'
                          : 'Pendiente'}
                      </span>
                    </td>
                    <td className="py-3 px-3.5 font-mono text-xs text-gray-600 whitespace-nowrap">
                      {formatearMayusculasVisual(res.idTramiteControl)} · v{res.versionPdf}
                    </td>
                    <td className="py-3 px-3.5 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={abriendoPdfId === res.id}
                          onClick={() => void handleVerPdf(res)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl border border-gray-200 bg-white text-[#123C6A] text-xs font-semibold hover:bg-gray-50 disabled:opacity-60 disabled:cursor-wait transition-colors"
                        >
                          {abriendoPdfId === res.id ? (
                            <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          ) : (
                            <FileText className="w-3.5 h-3.5" />
                          )}
                          <span>
                            {abriendoPdfId === res.id
                              ? 'Abriendo...'
                              : res.estadoDocumental === 'FIRMADO' &&
                                  res.pdfFirmadoPath
                                ? 'PDF firmado'
                                : 'Ver PDF'}
                          </span>
                        </button>

                        {res.estadoDocumental === 'EMITIDO' &&
                          res.situacionJuridica === 'VIGENTE' && (
                            <Link
                              href="/dashboard/firmas"
                              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#2880C5] text-white text-xs font-semibold shadow-xs hover:bg-[#1E73BE] transition-colors"
                            >
                              <FileSignature className="w-3.5 h-3.5" />
                              <span>Ir a Firmas</span>
                            </Link>
                          )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
