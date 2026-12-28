// Archivo: app/dashboard/expedientes/page.tsx
'use client';

import React, { useEffect, useState, FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  FolderPlus,
  Search,
  Filter,
  ArrowRight,
  Users,
  User,
  X,
  Loader2,
  RefreshCw,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
  Lock,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  apiFetch,
  ApiError,
  obtenerUsuarioSesion,
  UsuarioSesion,
} from '@/lib/api';
import { useSidebar } from '../sidebar-context';
import {
  formatearMayusculasVisual,
  formatearNombreDocenteVisual,
  obtenerTemaAccionExpediente,
} from '@/lib/tema-uac';
import { FranjaTahuantinsuyo, mostrarEsperaGlobal } from '@/components/uac-ui';

type EstadoExpediente = 'EN_PROCESO' | 'FINALIZADO' | 'ANULADO';
type EstadoTesista = 'ACTIVO' | 'APTO' | 'DESISTIDO' | 'TITULADO';

interface EscuelaCatalogo {
  id: number;
  nombre: string;
  siglasDocumento: string;
  gradoBachiller: string;
  tituloProfesional: string;
  departamentoDefectoId: number;
  activa: boolean;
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

interface TesistaItem {
  id: string;
  personaId: string;
  orden: number;
  estado: EstadoTesista;
  aptoResolucionId: string | null;
  tituloResolucionId: string | null;
  fechaSustentacionReal: string | null;
  notaSustentacion: number | null;
  resultadoSustentacion: string | null;
  persona: PersonaTesistaResumen;
}

interface ExpedienteItem {
  id: string;
  codigoExpediente: string;
  escuelaProfesionalId: number;
  estado: EstadoExpediente;
  cantidadTesistas: number;
  pasoActual: number;
  tituloActual: string | null;
  creadoEn: string;
  actualizadoEn: string;
  escuelaProfesional: {
    id: number;
    nombre: string;
    siglasDocumento: string;
    gradoBachiller: string;
    tituloProfesional: string;
  };
  tesistas: TesistaItem[];
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface PaginatedExpedientesResponse {
  data: ExpedienteItem[];
  meta: PaginationMeta;
}

interface DocenteActivoItem {
  docenteId: string;
  nombreCompleto: string;
  prefijoGrado?: string | null;
  gradoAcademico: string | null;
  condicion?: string;
  escuelaProfesional: { id: number; nombre: string };
}

interface PersonaEstudianteMatch {
  id: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombreCompleto: string;
  codigoUniversitario: string | null;
  telefono: string | null;
}

interface PaginatedPersonasResponse {
  data: PersonaEstudianteMatch[];
}

interface ExpedienteDuplicadoInfo {
  codigoConsultado: string;
  tesistaNombre: string;
  expediente: ExpedienteItem;
}

interface TesistaFormState {
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  codigoUniversitario: string;
  telefono: string;
}

const TESISTA_VACIO: TesistaFormState = {
  nombres: '',
  apellidoPaterno: '',
  apellidoMaterno: '',
  codigoUniversitario: '',
  telefono: '',
};

const PASOS_EXPEDIENTE = [
  {
    numero: 1,
    titulo: 'Paso 1: Nombramiento de Asesor',
    descripcion: 'Expediente nuevo desde cero — solo requiere escuela y datos básicos del tesista.',
  },
  {
    numero: 2,
    titulo: 'Paso 2: Dictamen de Proyecto',
    descripcion: 'Ya cuenta con Resolución de Asesor (Paso 1).',
  },
  {
    numero: 3,
    titulo: 'Paso 3: Inscripción de Proyecto',
    descripcion: 'Ya cuenta con Resoluciones de Asesor y Dictamen (Pasos 1 y 2).',
  },
  {
    numero: 4,
    titulo: 'Paso 4: Tercer Dictaminante',
    descripcion: 'Ya cuenta con Pasos 1, 2 y 3 (hasta Inscripción).',
  },
  {
    numero: 5,
    titulo: 'Paso 5: Apto para Título Profesional',
    descripcion: 'Ya cuenta con Pasos 1 al 4 (hasta Tercer Dictaminante).',
  },
  {
    numero: 6,
    titulo: 'Paso 6: Fecha y Hora de Sustentación',
    descripcion: 'Ya cuenta con Pasos 1 al 5 (hasta Resolución de Apto CF).',
  },
  {
    numero: 7,
    titulo: 'Paso 7: Título Profesional',
    descripcion: 'Ya cuenta con Pasos 1 al 6 (hasta Fecha y Hora de Sustentación).',
  },
] as const;

const REGEX_CODIGO_UNIVERSITARIO = /^[0-9]{9}[a-zA-Z]$/;

export default function ExpedientesListPage() {
  const router = useRouter();
  const { sidebarAbierto, toggleSidebar } = useSidebar();

  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [escuelas, setEscuelas] = useState<EscuelaCatalogo[]>([]);
  const [docentesActivos, setDocentesActivos] = useState<DocenteActivoItem[]>([]);
  const [expedientes, setExpedientes] = useState<ExpedienteItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 20,
    total: 0,
    totalPages: 1,
  });
  const [cargando, setCargando] = useState(true);

  // Filtros de búsqueda y paginación
  const [busqueda, setBusqueda] = useState('');
  const [escuelaFiltro, setEscuelaFiltro] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [paginaActual, setPaginaActual] = useState(1);

  // Modal de Nuevo Expediente (Fase 1: Validar código -> Fase 2: Formulario completo)
  const [modalAbierto, setModalAbierto] = useState(false);
  const [faseModal, setFaseModal] = useState<'VALIDAR_CODIGO' | 'FORMULARIO'>('VALIDAR_CODIGO');
  const [codigoVerificar, setCodigoVerificar] = useState('');
  const [verificandoCodigo, setVerificandoCodigo] = useState(false);
  const [expedienteDuplicado, setExpedienteDuplicado] =
    useState<ExpedienteDuplicadoInfo | null>(null);
  const [estudiantesAutocompletados, setEstudiantesAutocompletados] = useState(false);
  const [verificandoT2, setVerificandoT2] = useState(false);
  const [duplicadoT2, setDuplicadoT2] = useState<ExpedienteDuplicadoInfo | null>(null);

  const [pasoInicial, setPasoInicial] = useState<number>(1);
  const [escuelaSeleccionadaId, setEscuelaSeleccionadaId] = useState<number>(0);
  const [esColectivo, setEsColectivo] = useState(false);
  const [t1, setT1] = useState<TesistaFormState>({ ...TESISTA_VACIO });
  const [t2, setT2] = useState<TesistaFormState>({ ...TESISTA_VACIO });

  // Antecedentes históricos según el paso seleccionado
  const [histAsesorNum, setHistAsesorNum] = useState('');
  const [histAsesorFecha, setHistAsesorFecha] = useState('');
  const [histAsesorId, setHistAsesorId] = useState('');
  const [histAsesorNombre, setHistAsesorNombre] = useState('');

  const [histDictNum, setHistDictNum] = useState('');
  const [histDictFecha, setHistDictFecha] = useState('');
  const [histTituloTesis, setHistTituloTesis] = useState('');
  const [histDict1Id, setHistDict1Id] = useState('');
  const [histDict1Nombre, setHistDict1Nombre] = useState('');
  const [histDict2Id, setHistDict2Id] = useState('');
  const [histDict2Nombre, setHistDict2Nombre] = useState('');

  const [histInscNum, setHistInscNum] = useState('');
  const [histInscFecha, setHistInscFecha] = useState('');

  const [histTercerDictNum, setHistTercerDictNum] = useState('');
  const [histTercerDictFecha, setHistTercerDictFecha] = useState('');
  const [histDict3Id, setHistDict3Id] = useState('');
  const [histDict3Nombre, setHistDict3Nombre] = useState('');

  const [histApto1Num, setHistApto1Num] = useState('');
  const [histApto1Fecha, setHistApto1Fecha] = useState('');
  const [histApto2Num, setHistApto2Num] = useState('');
  const [histApto2Fecha, setHistApto2Fecha] = useState('');

  const [histFechaHoraNum, setHistFechaHoraNum] = useState('');
  const [histFechaHoraFecha, setHistFechaHoraFecha] = useState('');
  const [histSustFecha, setHistSustFecha] = useState('');
  const [histSustHora, setHistSustHora] = useState('');
  const [histSustModalidad, setHistSustModalidad] = useState<'PRESENCIAL' | 'VIRTUAL'>('PRESENCIAL');

  const [guardandoExp, setGuardandoExp] = useState(false);

  const puedeCrearExpediente =
    usuario?.rol === 'SECRETARIA_ACADEMICA' ||
    usuario?.rol === 'ADMINISTRATIVO';

  const cargarEscuelas = async () => {
    try {
      const [listaEscuelas, listaDocentes] = await Promise.all([
        apiFetch<EscuelaCatalogo[]>('/catalogos/escuelas', {
          servicio: 'titulacion',
        }),
        apiFetch<DocenteActivoItem[]>('/personas/docentes/activos', {
          servicio: 'titulacion',
        }).catch(() => [] as DocenteActivoItem[]),
      ]);
      setEscuelas(listaEscuelas);
      setDocentesActivos(listaDocentes);
      if (listaEscuelas.length > 0 && escuelaSeleccionadaId === 0) {
        setEscuelaSeleccionadaId(listaEscuelas[0].id);
      }
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.message);
      }
    }
  };

  const cargarExpedientes = async (
    overrides?: {
      q?: string;
      escuela?: string;
      estado?: string;
      page?: number;
    },
  ) => {
    setCargando(true);
    try {
      const qVal = overrides?.q !== undefined ? overrides.q : busqueda;
      const escVal =
        overrides?.escuela !== undefined ? overrides.escuela : escuelaFiltro;
      const estVal =
        overrides?.estado !== undefined ? overrides.estado : estadoFiltro;
      const pageVal =
        overrides?.page !== undefined ? overrides.page : paginaActual;

      const params = new URLSearchParams();
      if (qVal.trim()) params.set('q', qVal.trim());
      if (escVal) params.set('escuelaProfesionalId', escVal);
      if (estVal) params.set('estado', estVal);
      params.set('page', String(pageVal));
      params.set('limit', '20');

      const resp = await apiFetch<PaginatedExpedientesResponse>(
        `/expedientes?${params.toString()}`,
        { servicio: 'titulacion' },
      );

      setExpedientes(resp.data);
      setMeta(resp.meta);
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.message);
      }
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      const sesionActual = obtenerUsuarioSesion();
      setUsuario(sesionActual);
      void cargarEscuelas();

      // Si llega desde Inicio con un código ya validado (?crearCodigo=...), abre directo el formulario
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const crearCodigo = params.get('crearCodigo')?.trim().toUpperCase();
        const puedeCrear =
          sesionActual?.rol === 'SECRETARIA_ACADEMICA' ||
          sesionActual?.rol === 'ADMINISTRATIVO';

        if (crearCodigo && REGEX_CODIGO_UNIVERSITARIO.test(crearCodigo) && puedeCrear) {
          router.replace('/dashboard/expedientes');
          setCodigoVerificar(crearCodigo);
          setExpedienteDuplicado(null);
          setDuplicadoT2(null);
          setEsColectivo(false);
          setPasoInicial(1);
          setT2({ ...TESISTA_VACIO });
          setModalAbierto(true);
          setVerificandoCodigo(true);

          void (async () => {
            try {
              const dup = await buscarExpedienteActivoPorCodigo(crearCodigo);
              if (dup) {
                setExpedienteDuplicado(dup);
                setFaseModal('VALIDAR_CODIGO');
                return;
              }
              const p1 = await buscarPersonaPorCodigo(crearCodigo);
              setT1({
                nombres: p1?.nombres || '',
                apellidoPaterno: p1?.apellidoPaterno || '',
                apellidoMaterno: p1?.apellidoMaterno || '',
                codigoUniversitario: crearCodigo,
                telefono: p1?.telefono || '',
              });
              setEstudiantesAutocompletados(Boolean(p1));
              setFaseModal('FORMULARIO');
            } finally {
              setVerificandoCodigo(false);
            }
          })();
        }
      }
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      void cargarExpedientes();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [escuelaFiltro, estadoFiltro, paginaActual]);

  const handleBuscarSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (paginaActual !== 1) {
      setPaginaActual(1);
    } else {
      void cargarExpedientes({ page: 1 });
    }
  };

  const escuelaSeleccionadaObj = escuelas.find(
    (e) => e.id === Number(escuelaSeleccionadaId),
  );

  const abrirModalNuevoExpediente = () => {
    setFaseModal('VALIDAR_CODIGO');
    setCodigoVerificar('');
    setExpedienteDuplicado(null);
    setEstudiantesAutocompletados(false);
    setDuplicadoT2(null);
    setEsColectivo(false);
    setPasoInicial(1);
    setT1({ ...TESISTA_VACIO });
    setT2({ ...TESISTA_VACIO });
    setModalAbierto(true);
  };

  const buscarExpedienteActivoPorCodigo = async (
    codigo: string,
  ): Promise<ExpedienteDuplicadoInfo | null> => {
    const codLimpio = codigo.trim().toLowerCase();
    const resp = await apiFetch<PaginatedExpedientesResponse>(
      `/expedientes?q=${encodeURIComponent(codLimpio)}&estado=EN_PROCESO&limit=10`,
      { servicio: 'titulacion' },
    );

    for (const exp of resp.data) {
      const tesistaMatch = exp.tesistas.find(
        (t) =>
          t.persona.codigoUniversitario?.trim().toLowerCase() === codLimpio &&
          (t.estado === 'ACTIVO' || t.estado === 'APTO'),
      );
      if (tesistaMatch) {
        return {
          codigoConsultado: codigo.trim().toUpperCase(),
          tesistaNombre: tesistaMatch.persona.nombreCompleto,
          expediente: exp,
        };
      }
    }
    return null;
  };

  const buscarPersonaPorCodigo = async (
    codigo: string,
  ): Promise<PersonaEstudianteMatch | null> => {
    const codLimpio = codigo.trim().toLowerCase();
    try {
      const resp = await apiFetch<PaginatedPersonasResponse>(
        `/personas?tipo=estudiante&q=${encodeURIComponent(codLimpio)}&limit=5`,
        { servicio: 'titulacion' },
      );
      return (
        resp.data.find(
          (p) => p.codigoUniversitario?.trim().toLowerCase() === codLimpio,
        ) || null
      );
    } catch {
      return null;
    }
  };

  const handleVerificarCodigo = async (e: FormEvent) => {
    e.preventDefault();
    setExpedienteDuplicado(null);

    const c1 = codigoVerificar.trim().toUpperCase();

    if (!REGEX_CODIGO_UNIVERSITARIO.test(c1)) {
      toast.error(
        'El código universitario debe tener 9 dígitos seguidos de 1 letra (ej. 019100452A).',
      );
      return;
    }

    setVerificandoCodigo(true);
    try {
      const dup = await buscarExpedienteActivoPorCodigo(c1);
      if (dup) {
        setExpedienteDuplicado(dup);
        return;
      }

      // No tiene expediente activo: autocompletar si ya existe en Personas
      const p1 = await buscarPersonaPorCodigo(c1);

      setT1({
        nombres: p1?.nombres || '',
        apellidoPaterno: p1?.apellidoPaterno || '',
        apellidoMaterno: p1?.apellidoMaterno || '',
        codigoUniversitario: c1,
        telefono: p1?.telefono || '',
      });
      setT2({ ...TESISTA_VACIO });
      setDuplicadoT2(null);
      setEsColectivo(false);

      const huboAuto = Boolean(p1);
      setEstudiantesAutocompletados(huboAuto);
      setFaseModal('FORMULARIO');

      toast.success(
        huboAuto
          ? 'Código verificado sin expediente activo. Datos del estudiante autocompletados.'
          : 'Código verificado: sin expediente activo. Ya puedes completar la apertura.',
      );
    } catch (err) {
      if (err instanceof ApiError) {
        toast.error(err.message);
      } else {
        toast.error('No se pudo verificar el código universitario.');
      }
    } finally {
      setVerificandoCodigo(false);
    }
  };

  const handleCambioCodigoT2 = async (valor: string) => {
    const limpio = valor.toUpperCase();
    setT2((prev) => ({ ...prev, codigoUniversitario: limpio }));
    setDuplicadoT2(null);

    const cod = limpio.trim();
    if (
      !REGEX_CODIGO_UNIVERSITARIO.test(cod) ||
      cod.toLowerCase() === t1.codigoUniversitario.trim().toLowerCase()
    ) {
      return;
    }

    setVerificandoT2(true);
    try {
      const dup = await buscarExpedienteActivoPorCodigo(cod);
      if (dup) {
        setDuplicadoT2(dup);
        return;
      }
      const p2 = await buscarPersonaPorCodigo(cod);
      if (p2) {
        setT2((prev) => ({
          ...prev,
          codigoUniversitario: cod,
          nombres: prev.nombres || p2.nombres,
          apellidoPaterno: prev.apellidoPaterno || p2.apellidoPaterno,
          apellidoMaterno: prev.apellidoMaterno || p2.apellidoMaterno,
          telefono: prev.telefono || p2.telefono || '',
        }));
      }
    } catch {
      // Silencioso; la validación definitiva ocurre al enviar
    } finally {
      setVerificandoT2(false);
    }
  };

  const validarTesista = (
    datos: TesistaFormState,
    etiqueta: string,
  ): string | null => {
    if (
      !datos.nombres.trim() ||
      !datos.apellidoPaterno.trim() ||
      !datos.apellidoMaterno.trim()
    ) {
      return `Complete nombres, apellido paterno y apellido materno del ${etiqueta}.`;
    }
    if (!REGEX_CODIGO_UNIVERSITARIO.test(datos.codigoUniversitario.trim())) {
      return `El código universitario del ${etiqueta} debe tener exactamente 9 dígitos seguidos de 1 letra (ej. 019100452A).`;
    }
    return null;
  };

  const handleCrearExpediente = async (e: FormEvent) => {
    e.preventDefault();
    if (!escuelaSeleccionadaId) {
      toast.error('Seleccione una Escuela Profesional.');
      return;
    }

    const errT1 = validarTesista(t1, 'Tesista 1');
    if (errT1) {
      toast.error(errT1);
      return;
    }

    if (esColectivo) {
      const errT2 = validarTesista(t2, 'Tesista 2');
      if (errT2) {
        toast.error(errT2);
        return;
      }
      if (
        t1.codigoUniversitario.trim().toLowerCase() ===
        t2.codigoUniversitario.trim().toLowerCase()
      ) {
        toast.error('Los dos tesistas deben tener códigos universitarios distintos.');
        return;
      }
    }

    const mapTesistaPayload = (t: TesistaFormState) => ({
      nombres: t.nombres.trim(),
      apellidoPaterno: t.apellidoPaterno.trim(),
      apellidoMaterno: t.apellidoMaterno.trim(),
      codigoUniversitario: t.codigoUniversitario.trim(),
      ...(t.telefono.trim() ? { telefono: t.telefono.trim() } : {}),
    });

    const tesistasPayload = [mapTesistaPayload(t1)];
    if (esColectivo) {
      tesistasPayload.push(mapTesistaPayload(t2));
    }

    const obtenerNombreDocente = (id: string, nombreLibre: string) => {
      if (id) {
        const doc = docentesActivos.find((d) => d.docenteId === id);
        if (doc) return `${doc.prefijoGrado || ''} ${doc.nombreCompleto}`.trim();
      }
      return nombreLibre.trim();
    };

    // Validaciones dinámicas según el paso seleccionado
    const payload: Record<string, unknown> = {
      escuelaProfesionalId: Number(escuelaSeleccionadaId),
      cantidadTesistas: tesistasPayload.length,
      pasoActual: pasoInicial,
      tesistas: tesistasPayload,
    };

    if (pasoInicial >= 2) {
      const nombreAsesorFinal = obtenerNombreDocente(histAsesorId, histAsesorNombre);
      if (!histAsesorNum.trim() || !histAsesorFecha || !nombreAsesorFinal) {
        toast.error(
          'Para iniciar en el Paso 2 o superior, complete el número, fecha y docente de la Resolución de Asesor (Paso 1).',
        );
        return;
      }
      payload.resolucionAsesor = {
        numeroCompleto: histAsesorNum.trim(),
        fechaEmision: histAsesorFecha,
        nombreAsesor: nombreAsesorFinal,
        ...(histAsesorId ? { asesorDocenteId: histAsesorId } : {}),
      };
    }

    if (pasoInicial >= 3) {
      const nombreD1 = obtenerNombreDocente(histDict1Id, histDict1Nombre);
      const nombreD2 = obtenerNombreDocente(histDict2Id, histDict2Nombre);
      if (
        !histDictNum.trim() ||
        !histDictFecha ||
        !histTituloTesis.trim() ||
        !nombreD1 ||
        !nombreD2
      ) {
        toast.error(
          'Para iniciar en el Paso 3 o superior, complete el número, fecha, título de tesis y ambos dictaminantes de la Resolución de Dictamen (Paso 2).',
        );
        return;
      }
      if (histDict1Id && histDict2Id && histDict1Id === histDict2Id) {
        toast.error('El Dictaminante 1 y el Dictaminante 2 deben ser docentes distintos.');
        return;
      }
      payload.tituloActual = histTituloTesis.trim();
      payload.resolucionDictaminantes = {
        numeroCompleto: histDictNum.trim(),
        fechaEmision: histDictFecha,
        tituloTesis: histTituloTesis.trim(),
        nombreDictaminante1: nombreD1,
        nombreDictaminante2: nombreD2,
        ...(histDict1Id ? { dictaminante1Id: histDict1Id } : {}),
        ...(histDict2Id ? { dictaminante2Id: histDict2Id } : {}),
      };
    }

    if (pasoInicial >= 4) {
      if (!histInscNum.trim() || !histInscFecha) {
        toast.error(
          'Para iniciar en el Paso 4 o superior, complete el número y fecha de la Resolución de Inscripción (Paso 3).',
        );
        return;
      }
      payload.resolucionInscripcion = {
        numeroCompleto: histInscNum.trim(),
        fechaEmision: histInscFecha,
      };
    }

    if (pasoInicial >= 5) {
      const nombreD3 = obtenerNombreDocente(histDict3Id, histDict3Nombre);
      if (!histTercerDictNum.trim() || !histTercerDictFecha || !nombreD3) {
        toast.error(
          'Para iniciar en el Paso 5 o superior, complete el número, fecha y docente de la Resolución de Tercer Dictaminante (Paso 4).',
        );
        return;
      }
      payload.resolucionTercerDictaminante = {
        numeroCompleto: histTercerDictNum.trim(),
        fechaEmision: histTercerDictFecha,
        nombreDictaminante3: nombreD3,
        ...(histDict3Id ? { dictaminante3Id: histDict3Id } : {}),
      };
    }

    if (pasoInicial >= 6) {
      if (!histApto1Num.trim() || !histApto1Fecha) {
        toast.error(
          'Para iniciar en el Paso 6 o superior, complete el número y fecha de la Resolución de Apto CF (Paso 5).',
        );
        return;
      }
      payload.resolucionApto = {
        numeroCompleto: histApto1Num.trim(),
        fechaEmision: histApto1Fecha,
      };
      if (esColectivo && histApto2Num.trim()) {
        if (!histApto2Fecha) {
          toast.error('Ingrese la fecha de emisión de la Resolución de Apto del Tesista 2.');
          return;
        }
        payload.resolucionAptoTesista2 = {
          numeroCompleto: histApto2Num.trim(),
          fechaEmision: histApto2Fecha,
        };
      }
    }

    if (pasoInicial >= 7) {
      if (!histFechaHoraNum.trim() || !histFechaHoraFecha) {
        toast.error(
          'Para iniciar en el Paso 7, complete el número y fecha de la Resolución de Fecha y Hora (Paso 6).',
        );
        return;
      }
      payload.resolucionFechaHora = {
        numeroCompleto: histFechaHoraNum.trim(),
        fechaEmision: histFechaHoraFecha,
        ...(histSustFecha ? { fechaSustentacion: histSustFecha } : {}),
        ...(histSustHora.trim() ? { horaSustentacion: histSustHora.trim() } : {}),
        modalidadSustentacion: histSustModalidad,
      };
    }

    setGuardandoExp(true);
    try {
      const nuevoExp = await apiFetch<ExpedienteItem>('/expedientes', {
        servicio: 'titulacion',
        method: 'POST',
        body: JSON.stringify(payload),
      });

      toast.success(`Expediente ${nuevoExp.codigoExpediente} creado en Paso ${pasoInicial}.`);
      setModalAbierto(false);
      setPasoInicial(1);
      setT1({ ...TESISTA_VACIO });
      setT2({ ...TESISTA_VACIO });
      setEsColectivo(false);
      setHistAsesorNum('');
      setHistAsesorFecha('');
      setHistAsesorId('');
      setHistAsesorNombre('');
      setHistDictNum('');
      setHistDictFecha('');
      setHistTituloTesis('');
      setHistDict1Id('');
      setHistDict1Nombre('');
      setHistDict2Id('');
      setHistDict2Nombre('');
      setHistInscNum('');
      setHistInscFecha('');
      setHistTercerDictNum('');
      setHistTercerDictFecha('');
      setHistDict3Id('');
      setHistDict3Nombre('');
      setHistApto1Num('');
      setHistApto1Fecha('');
      setHistApto2Num('');
      setHistApto2Fecha('');
      setHistFechaHoraNum('');
      setHistFechaHoraFecha('');
      setHistSustFecha('');
      setHistSustHora('');
      setHistSustModalidad('PRESENCIAL');

      router.push(`/dashboard/expedientes/${nuevoExp.id}`);
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        const dup =
          (await buscarExpedienteActivoPorCodigo(t1.codigoUniversitario).catch(
            () => null,
          )) ||
          (esColectivo
            ? await buscarExpedienteActivoPorCodigo(
                t2.codigoUniversitario,
              ).catch(() => null)
            : null);
        if (dup) {
          setExpedienteDuplicado(dup);
          setFaseModal('VALIDAR_CODIGO');
          return;
        }
        toast.error(err.message);
      } else if (err instanceof ApiError) {
        toast.error(err.message);
      } else {
        toast.error('Error al crear el expediente.');
      }
    } finally {
      setGuardandoExp(false);
    }
  };

  return (
    <div className="space-y-6 pb-12 w-full">
      {/* Cabecera con Breadcrumbs y Botón de Sidebar */}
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
          <span className="font-medium text-gray-800">Expedientes</span>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#123C6A] tracking-tight">
              Expedientes
            </h1>
            <p className="text-sm sm:text-base text-gray-500 mt-1 max-w-3xl">
              Seguimiento de trámites de titulación ({meta.total} registros).
            </p>
          </div>

          {puedeCrearExpediente ? (
            <button
              type="button"
              onClick={abrirModalNuevoExpediente}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#2880C5] px-4 h-10 text-[13px] font-semibold text-white shadow-sm hover:bg-[#1E73BE] transition-colors"
            >
              <Search className="w-4 h-4" />
              <span>Consultar expediente</span>
            </button>
          ) : (
            usuario && (
              <div className="flex flex-col items-end gap-1">
                <button
                  type="button"
                  disabled
                  title="Solo Secretaría Académica, Administrativo o Admin pueden consultar y aperturar expedientes"
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-gray-200 bg-gray-100 px-5 h-11 text-sm font-semibold text-gray-400 cursor-not-allowed"
                >
                  <Lock className="w-4 h-4" />
                  <span>Consultar expediente</span>
                </button>
                <span className="text-xs text-gray-500">
                  Solo Secretaría Académica, Administrativo o Admin pueden aperturar expedientes
                </span>
              </div>
            )
          )}
        </div>
      </div>

      {/* Barra de Filtros Multicriterio */}
      <form
        onSubmit={handleBuscarSubmit}
        className="bg-white rounded-2xl border border-gray-200 p-4 sm:p-5 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3.5 items-end"
      >
        <div className="md:col-span-5">
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">
            Búsqueda por código, tesista o título
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              placeholder="Ej. EXP-2026-0001, Cahuascanco, 019100..."
              className="w-full h-10 rounded-xl border border-gray-300 bg-white pl-10 pr-3.5 text-[13px] text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
            />
          </div>
        </div>

        <div className="md:col-span-3">
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">
            Escuela Profesional
          </label>
          <select
            value={escuelaFiltro}
            onChange={(e) => {
              setEscuelaFiltro(e.target.value);
              setPaginaActual(1);
            }}
            className="w-full h-10 rounded-xl border border-gray-300 bg-white px-3 text-[13px] text-gray-900 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
          >
            <option value="">
              {escuelas.length > 0
                ? `Todas las Escuelas (${escuelas.length})`
                : 'Todas las Escuelas'}
            </option>
            {escuelas.map((esc) => (
              <option key={esc.id} value={esc.id}>
                {esc.nombre.replace('Escuela Profesional de ', '')}
              </option>
            ))}
          </select>
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 mb-1.5">
            Estado
          </label>
          <select
            value={estadoFiltro}
            onChange={(e) => {
              setEstadoFiltro(e.target.value);
              setPaginaActual(1);
            }}
            className="w-full h-10 rounded-xl border border-gray-300 bg-white px-3 text-[13px] text-gray-900 focus:border-[#0B2B5A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
          >
            <option value="">Todos</option>
            <option value="EN_PROCESO">EN PROCESO</option>
            <option value="FINALIZADO">FINALIZADO</option>
            <option value="ANULADO">ANULADO</option>
          </select>
        </div>

        <div className="md:col-span-2 flex items-center gap-2">
          <button
            type="submit"
            className="flex-1 inline-flex items-center justify-center gap-1.5 h-10 rounded-xl bg-[#2880C5] px-3.5 text-[13px] font-semibold text-white shadow-sm hover:bg-[#1E73BE] transition-colors"
          >
            <Filter className="w-3.5 h-3.5" />
            <span>Filtrar</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setBusqueda('');
              setEscuelaFiltro('');
              setEstadoFiltro('');
              setPaginaActual(1);
              void cargarExpedientes({
                q: '',
                escuela: '',
                estado: '',
                page: 1,
              });
            }}
            title="Refrescar"
            className="inline-flex items-center justify-center h-10 w-10 rounded-xl border border-gray-200 bg-white text-gray-600 hover:bg-gray-50 shadow-xs transition-colors shrink-0"
          >
            <RefreshCw className={`w-4 h-4 ${cargando ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </form>

      {/* Tabla de Expedientes */}
      <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
                <th className="py-3.5 px-5">Código</th>
                <th className="py-3.5 px-5">Escuela</th>
                <th className="py-3.5 px-5">Tesista(s)</th>
                <th className="py-3.5 px-5">Título de tesis</th>
                <th className="py-3.5 px-5 text-center w-[236px]">Siguiente paso</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100">
              {expedientes.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="py-12 text-center text-sm text-gray-500"
                  >
                    {cargando
                      ? 'Cargando expedientes...'
                      : 'No se encontraron expedientes con los criterios seleccionados.'}
                  </td>
                </tr>
              ) : (
                expedientes.map((exp) => {
                  const accion = obtenerTemaAccionExpediente(
                    exp.pasoActual,
                    exp.estado,
                  );
                  return (
                  <tr key={exp.id} className="hover:bg-gray-50/80 transition-colors">
                    <td className="py-3.5 px-5 align-middle whitespace-nowrap">
                      <span className="font-mono font-bold text-[#123C6A] text-sm uppercase block">
                        {formatearMayusculasVisual(exp.codigoExpediente)}
                      </span>
                      <div className="flex items-center gap-2 mt-1">
                        <span className="text-xs text-gray-500">
                          {exp.cantidadTesistas === 2 ? 'Colectivo' : 'Individual'}
                        </span>
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${accion.claseBadge}`}
                        >
                          Paso {exp.pasoActual}
                        </span>
                      </div>
                    </td>

                    <td className="py-3.5 px-5 align-middle">
                      <p className="text-sm font-semibold text-gray-900 leading-snug">
                        {exp.escuelaProfesional.nombre.replace(
                          'Escuela Profesional de ',
                          '',
                        )}
                      </p>
                      <p className="text-xs text-gray-500 mt-0.5 leading-snug">
                        {exp.escuelaProfesional.tituloProfesional}
                      </p>
                    </td>

                    <td className="py-3.5 px-5 align-middle">
                      <div className="space-y-1.5">
                        {exp.tesistas.map((t) => (
                          <div key={t.id} className="leading-snug">
                            <span
                              className={`block text-sm font-semibold ${
                                t.estado === 'DESISTIDO'
                                  ? 'text-gray-400 line-through'
                                  : 'text-gray-900'
                              }`}
                            >
                              {formatearMayusculasVisual(t.persona.nombreCompleto)}
                            </span>
                            {t.persona.codigoUniversitario && (
                              <span className="block font-mono text-xs text-gray-500 mt-0.5">
                                {formatearMayusculasVisual(t.persona.codigoUniversitario)}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    </td>

                    <td className="py-3.5 px-5 align-middle max-w-md">
                      {exp.tituloActual ? (
                        <p className="text-sm text-gray-800 leading-snug line-clamp-2">
                          {exp.tituloActual}
                        </p>
                      ) : (
                        <span className="text-[13px] text-gray-400 italic">
                          Pendiente de Dictamen de Proyecto
                        </span>
                      )}
                    </td>

                    <td className="py-4 px-5 align-middle text-center">
                      <Link
                        href={`/dashboard/expedientes/${exp.id}`}
                        onClick={() =>
                          mostrarEsperaGlobal(
                            `Abriendo ${formatearMayusculasVisual(exp.codigoExpediente)}...`,
                            'Cargando ficha y resoluciones del trámite.',
                          )
                        }
                        title={
                          exp.estado === 'EN_PROCESO'
                            ? `Continuar con Paso ${exp.pasoActual}: ${accion.etiqueta}`
                            : `Abrir expediente ${exp.codigoExpediente}`
                        }
                        className={`inline-flex items-center justify-center gap-1.5 w-[208px] h-9 px-3 rounded-lg text-[13px] font-semibold transition-colors whitespace-nowrap ${accion.claseBoton}`}
                      >
                        <span>{accion.etiqueta}</span>
                        <ArrowRight className="w-3.5 h-3.5 shrink-0" />
                      </Link>
                    </td>
                  </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* Paginación */}
        {meta.totalPages > 1 && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-200 px-5 py-3.5 text-sm text-gray-600 bg-gray-50/50">
            <span>
              Página <b className="text-gray-900">{meta.page}</b> de{' '}
              <b className="text-gray-900">{meta.totalPages}</b> — Total:{' '}
              <b className="text-gray-900">{meta.total}</b> expedientes
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={meta.page <= 1}
                onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Anterior</span>
              </button>
              <button
                type="button"
                disabled={meta.page >= meta.totalPages}
                onClick={() =>
                  setPaginaActual((p) => Math.min(meta.totalPages, p + 1))
                }
                className="inline-flex items-center gap-1.5 rounded-xl border border-gray-200 bg-white px-3.5 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50 disabled:opacity-40 transition-colors"
              >
                <span>Siguiente</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        )}
      </div>

      {/* =================================================================== */}
      {/* MODAL DE NUEVO EXPEDIENTE (ESTILO RESUMEN GENERAL + CELESTE UAC)    */}
      {/* =================================================================== */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setModalAbierto(false)}
        >
          <div
            className={`bg-white rounded-2xl w-full shadow-xl border border-gray-200 overflow-hidden my-6 transition-all ${
              faseModal === 'VALIDAR_CODIGO' ? 'max-w-xl' : 'max-w-2xl'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Franja superior sutil de los 7 colores UAC */}
            <FranjaTahuantinsuyo />

            {/* Cabecera blanca limpia estilo Resumen General */}
            <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-blue-50 border border-blue-100 rounded-xl flex items-center justify-center shrink-0">
                  <FolderPlus className="w-5 h-5 text-[#123C6A]" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-[#123C6A]">
                    {faseModal === 'VALIDAR_CODIGO'
                      ? 'Consultar expediente'
                      : 'Nuevo expediente'}
                  </h3>
                  <p className="text-sm text-gray-500">
                    {faseModal === 'VALIDAR_CODIGO'
                      ? 'Consulta el estado del trámite por código universitario'
                      : 'Completa los datos para registrar el expediente'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="text-gray-400 hover:text-gray-700 hover:bg-gray-100 p-1.5 rounded-xl transition-colors"
                aria-label="Cerrar"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {faseModal === 'VALIDAR_CODIGO' ? (
              <div className="p-6 space-y-5 max-h-[82vh] overflow-y-auto">
                {expedienteDuplicado ? (
                  <div className="space-y-5">
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-3">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[13px] font-semibold text-gray-600">
                          Expediente en curso
                        </span>
                        <span className="px-3 py-1 rounded-full bg-[#EAF3FB] border border-[#C2DDF2] text-[#123C6A] font-mono text-sm font-bold">
                          {formatearMayusculasVisual(
                            expedienteDuplicado.expediente.codigoExpediente,
                          )}
                        </span>
                      </div>

                      <div className="space-y-1.5">
                        {expedienteDuplicado.expediente.tesistas.map((t) => (
                          <p key={t.id} className="text-[15px] font-bold text-gray-900">
                            {formatearMayusculasVisual(t.persona.nombreCompleto)}{' '}
                            <span className="font-mono text-[13px] font-medium text-gray-500">
                              ({formatearMayusculasVisual(t.persona.codigoUniversitario)})
                            </span>
                          </p>
                        ))}
                        <p className="text-sm text-gray-600">
                          {expedienteDuplicado.expediente.escuelaProfesional.nombre.replace(
                            'Escuela Profesional de ',
                            '',
                          )}
                        </p>
                      </div>

                      <div className="pt-3 border-t border-gray-200/70 flex items-center justify-between text-sm">
                        <span className="text-gray-500">Etapa actual</span>
                        <span className="font-semibold text-[#123C6A]">
                          {PASOS_EXPEDIENTE.find(
                            (p) =>
                              p.numero ===
                              expedienteDuplicado.expediente.pasoActual,
                          )?.titulo ||
                            `Paso ${expedienteDuplicado.expediente.pasoActual}`}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => {
                          setExpedienteDuplicado(null);
                          setCodigoVerificar('');
                        }}
                        className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        Otro código
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = expedienteDuplicado.expediente.id;
                          const cod = formatearMayusculasVisual(
                            expedienteDuplicado.expediente.codigoExpediente,
                          );
                          setModalAbierto(false);
                          mostrarEsperaGlobal(
                            `Abriendo ${cod}...`,
                            'Cargando ficha y resoluciones del trámite.',
                          );
                          router.push(`/dashboard/expedientes/${targetId}`);
                        }}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#2880C5] px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-[#1E73BE] transition-colors"
                      >
                        <span>Continuar expediente</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleVerificarCodigo} className="space-y-5">
                    <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-2">
                      <label className="block text-sm font-semibold text-gray-700">
                        Código Universitario
                      </label>
                      <div className="relative">
                        <Search className="w-4 h-4 text-gray-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                        <input
                          type="text"
                          required
                          autoFocus
                          maxLength={10}
                          value={codigoVerificar}
                          onChange={(e) => setCodigoVerificar(e.target.value.toUpperCase())}
                          placeholder="Ej. 019100452A"
                          className="w-full rounded-xl border border-gray-300 bg-white pl-10 pr-4 py-2.5 text-base font-mono uppercase tracking-wider text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                        />
                      </div>
                      <p className="text-xs text-gray-500">
                        9 dígitos seguidos de la letra final (basta un código en tesis colectivas).
                      </p>
                    </div>

                    <div className="flex items-center justify-end gap-3 pt-1">
                      <button
                        type="button"
                        onClick={() => setModalAbierto(false)}
                        className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                      >
                        Cancelar
                      </button>
                      <button
                        type="submit"
                        disabled={verificandoCodigo}
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2880C5] text-white text-sm font-semibold shadow-sm hover:bg-[#1E73BE] disabled:opacity-60 transition-colors"
                      >
                        {verificandoCodigo ? (
                          <>
                            <Loader2 className="w-4 h-4 animate-spin" />
                            <span>Consultando...</span>
                          </>
                        ) : (
                          <>
                            <Search className="w-4 h-4" />
                            <span>Consultar estado</span>
                          </>
                        )}
                      </button>
                    </div>
                  </form>
                )}
              </div>
            ) : (
            <form
              onSubmit={handleCrearExpediente}
              className="p-6 space-y-5 text-sm max-h-[82vh] overflow-y-auto"
            >
              {/* Resumen del código consultado */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-gray-50 border border-gray-100 px-4 py-3">
                <div className="flex items-center gap-2 text-gray-700">
                  <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                  <span>
                    Código{' '}
                    <b className="font-mono text-[#123C6A]">
                      {formatearMayusculasVisual(t1.codigoUniversitario)}
                    </b>{' '}
                    listo para apertura
                    {estudiantesAutocompletados ? ' · datos precargados' : ''}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setExpedienteDuplicado(null);
                    setFaseModal('VALIDAR_CODIGO');
                  }}
                  className="text-sm font-semibold text-[#1E73BE] hover:text-[#123C6A] transition-colors"
                >
                  Cambiar código
                </button>
              </div>

              {/* 1. Etapa inicial y Escuela Profesional */}
              <div className="bg-gray-50 rounded-xl p-4 border border-gray-100 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[13px] font-semibold text-gray-700 mb-1.5">
                      Paso inicial del expediente
                    </label>
                    <select
                      value={pasoInicial}
                      onChange={(e) => setPasoInicial(Number(e.target.value))}
                      className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-medium text-gray-900 bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                    >
                      {PASOS_EXPEDIENTE.map((p) => (
                        <option key={p.numero} value={p.numero}>
                          {p.titulo}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-[13px] font-semibold text-gray-700 mb-1.5">
                      Escuela Profesional
                    </label>
                    <select
                      value={escuelaSeleccionadaId}
                      onChange={(e) =>
                        setEscuelaSeleccionadaId(Number(e.target.value))
                      }
                      className="w-full rounded-xl border border-gray-200 px-3 py-2.5 text-sm font-medium text-gray-900 bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                    >
                      {escuelas.map((esc) => (
                        <option key={esc.id} value={esc.id}>
                          {esc.nombre.replace('Escuela Profesional de ', '')} ({esc.siglasDocumento})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {escuelaSeleccionadaObj && (
                  <div className="pt-3 border-t border-gray-200/70 grid grid-cols-1 sm:grid-cols-2 gap-3 text-sm">
                    <div>
                      <span className="text-xs text-gray-500 block">
                        Grado de Bachiller
                      </span>
                      <span className="font-semibold text-gray-900">
                        {escuelaSeleccionadaObj.gradoBachiller}
                      </span>
                    </div>
                    <div>
                      <span className="text-xs text-gray-500 block">
                        Título Profesional
                      </span>
                      <span className="font-semibold text-gray-900">
                        {escuelaSeleccionadaObj.tituloProfesional}
                      </span>
                    </div>
                  </div>
                )}
              </div>

              {/* 2. Modalidad: 1 o 2 Tesistas */}
              <div>
                <label className="block text-[13px] font-semibold text-gray-700 mb-2">
                  Modalidad de tesistas
                </label>
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setEsColectivo(false);
                      setDuplicadoT2(null);
                    }}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-semibold transition-all ${
                      !esColectivo
                        ? 'bg-[#EAF3FB] text-[#123C6A] border-[#2880C5]'
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <User className="w-4 h-4" />
                    <span>Individual (1 tesista)</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setEsColectivo(true)}
                    className={`flex items-center justify-center gap-2 py-2.5 px-3 rounded-xl border text-sm font-semibold transition-all ${
                      esColectivo
                        ? 'bg-[#EAF3FB] text-[#123C6A] border-[#2880C5]'
                        : 'bg-white text-gray-600 border-gray-200 hover:bg-gray-50'
                    }`}
                  >
                    <Users className="w-4 h-4" />
                    <span>Colectiva (2 tesistas)</span>
                  </button>
                </div>
              </div>

              {/* Datos del Tesista 1 */}
              <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
                <p className="text-sm font-bold text-[#123C6A]">
                  Tesista 1
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Nombres *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={t1.nombres}
                      onChange={(e) =>
                        setT1((prev) => ({ ...prev, nombres: e.target.value }))
                      }
                      placeholder="Ej. LUZ PAOLA"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm uppercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Apellido Paterno *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={t1.apellidoPaterno}
                      onChange={(e) =>
                        setT1((prev) => ({
                          ...prev,
                          apellidoPaterno: e.target.value,
                        }))
                      }
                      placeholder="Ej. CAHUASCANCO"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm uppercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Apellido Materno *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={100}
                      value={t1.apellidoMaterno}
                      onChange={(e) =>
                        setT1((prev) => ({
                          ...prev,
                          apellidoMaterno: e.target.value,
                        }))
                      }
                      placeholder="Ej. ATAYUPANQUI"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm uppercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Código Universitario *
                    </label>
                    <input
                      type="text"
                      required
                      readOnly
                      maxLength={10}
                      value={t1.codigoUniversitario}
                      placeholder="Ej. 019100452A"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-mono uppercase bg-gray-100/80 text-gray-600 cursor-not-allowed"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-600 mb-1">
                      Teléfono (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={t1.telefono}
                      onChange={(e) =>
                        setT1((prev) => ({ ...prev, telefono: e.target.value }))
                      }
                      placeholder="Ej. 984123456"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                    />
                  </div>
                </div>
              </div>

              {/* Datos del Tesista 2 (Si es Colectivo) */}
              {esColectivo && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-100 space-y-3">
                  <p className="text-sm font-bold text-[#123C6A]">
                    Tesista 2
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Nombres *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={t2.nombres}
                        onChange={(e) =>
                          setT2((prev) => ({ ...prev, nombres: e.target.value }))
                        }
                        placeholder="Ej. NURIA"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm uppercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Apellido Paterno *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={t2.apellidoPaterno}
                        onChange={(e) =>
                          setT2((prev) => ({
                            ...prev,
                            apellidoPaterno: e.target.value,
                          }))
                        }
                        placeholder="Ej. FLORES"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm uppercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Apellido Materno *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={100}
                        value={t2.apellidoMaterno}
                        onChange={(e) =>
                          setT2((prev) => ({
                            ...prev,
                            apellidoMaterno: e.target.value,
                          }))
                        }
                        placeholder="Ej. CÉSPEDES"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm uppercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1 flex items-center justify-between">
                        <span>Código Universitario *</span>
                        {verificandoT2 && (
                          <span className="inline-flex items-center gap-1 text-[#1E73BE] text-xs">
                            <Loader2 className="w-3 h-3 animate-spin" />
                            Consultando...
                          </span>
                        )}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={10}
                        value={t2.codigoUniversitario}
                        onChange={(e) => void handleCambioCodigoT2(e.target.value)}
                        placeholder="Ej. 019100819K"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm font-mono uppercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-gray-600 mb-1">
                        Teléfono (opcional)
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={t2.telefono}
                        onChange={(e) =>
                          setT2((prev) => ({ ...prev, telefono: e.target.value }))
                        }
                        placeholder="Ej. 984654321"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-sm bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                      />
                    </div>
                  </div>
                  {duplicadoT2 && (
                    <div className="rounded-xl border border-gray-200 bg-white p-3.5 flex flex-wrap items-center justify-between gap-2 text-sm">
                      <div className="flex items-center gap-2 text-gray-700">
                        <AlertTriangle className="w-4 h-4 text-amber-500 shrink-0" />
                        <span>
                          <b>{formatearMayusculasVisual(duplicadoT2.tesistaNombre)}</b> ya tiene el expediente{' '}
                          <b className="font-mono text-[#123C6A]">
                            {formatearMayusculasVisual(duplicadoT2.expediente.codigoExpediente)}
                          </b>.
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const targetId = duplicadoT2.expediente.id;
                          const cod = formatearMayusculasVisual(
                            duplicadoT2.expediente.codigoExpediente,
                          );
                          setModalAbierto(false);
                          mostrarEsperaGlobal(
                            `Abriendo ${cod}...`,
                            'Cargando ficha y resoluciones del trámite.',
                          );
                          router.push(`/dashboard/expedientes/${targetId}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#2880C5] px-3.5 py-2 text-sm font-semibold text-white hover:bg-[#1E73BE] transition-colors"
                      >
                        <span>Continuar</span>
                        <ArrowRight className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* ========================================================= */}
              {/* ANTECEDENTES HISTÓRICOS SEGÚN EL PASO SELECCIONADO (2..7) */}
              {/* ========================================================= */}
              {pasoInicial >= 2 && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-3">
                  <p className="text-xs font-bold text-[#123C6A]">
                    Antecedente Paso 1 — Resolución de Asesor *
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        N° Resolución de Asesor *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={50}
                        value={histAsesorNum}
                        onChange={(e) => setHistAsesorNum(e.target.value)}
                        placeholder="Ej. RES-ORD-2025-0123"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Fecha de Emisión *
                      </label>
                      <input
                        type="date"
                        required
                        value={histAsesorFecha}
                        onChange={(e) => setHistAsesorFecha(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Docente Asesor (Catálogo)
                      </label>
                      <select
                        value={histAsesorId}
                        onChange={(e) => setHistAsesorId(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      >
                        <option value="">-- Ingresar nombre manualmente --</option>
                        {docentesActivos.map((doc) => (
                          <option key={doc.docenteId} value={doc.docenteId}>
                            {formatearNombreDocenteVisual(
                              `${doc.prefijoGrado || ''} ${doc.nombreCompleto}`.trim(),
                            )}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!histAsesorId && (
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">
                          Nombre del Asesor *
                        </label>
                        <input
                          type="text"
                          required={!histAsesorId}
                          maxLength={200}
                          value={histAsesorNombre}
                          onChange={(e) => setHistAsesorNombre(e.target.value)}
                          placeholder="Ej. Dr. Juan Pérez Quispe"
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {pasoInicial >= 3 && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-3">
                  <p className="text-xs font-bold text-[#123C6A]">
                    Antecedente Paso 2 — Resolución de Dictamen *
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        N° Resolución de Dictamen *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={50}
                        value={histDictNum}
                        onChange={(e) => setHistDictNum(e.target.value)}
                        placeholder="Ej. RES-ORD-2025-0245"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Fecha de Emisión *
                      </label>
                      <input
                        type="date"
                        required
                        value={histDictFecha}
                        onChange={(e) => setHistDictFecha(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-gray-600 mb-1">
                      Título de la Tesis *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={500}
                      value={histTituloTesis}
                      onChange={(e) => setHistTituloTesis(e.target.value)}
                      placeholder="Título oficial aprobado en el Dictamen"
                      className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Dictaminante 1 (Catálogo)
                      </label>
                      <select
                        value={histDict1Id}
                        onChange={(e) => setHistDict1Id(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      >
                        <option value="">-- Ingresar nombre manualmente --</option>
                        {docentesActivos.map((doc) => (
                          <option key={doc.docenteId} value={doc.docenteId}>
                            {formatearNombreDocenteVisual(
                              `${doc.prefijoGrado || ''} ${doc.nombreCompleto}`.trim(),
                            )}
                          </option>
                        ))}
                      </select>
                      {!histDict1Id && (
                        <input
                          type="text"
                          required={!histDict1Id}
                          maxLength={200}
                          value={histDict1Nombre}
                          onChange={(e) => setHistDict1Nombre(e.target.value)}
                          placeholder="Nombre completo Dictaminante 1 *"
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white mt-2 focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                        />
                      )}
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Dictaminante 2 (Catálogo)
                      </label>
                      <select
                        value={histDict2Id}
                        onChange={(e) => setHistDict2Id(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      >
                        <option value="">-- Ingresar nombre manualmente --</option>
                        {docentesActivos.map((doc) => (
                          <option key={doc.docenteId} value={doc.docenteId}>
                            {formatearNombreDocenteVisual(
                              `${doc.prefijoGrado || ''} ${doc.nombreCompleto}`.trim(),
                            )}
                          </option>
                        ))}
                      </select>
                      {!histDict2Id && (
                        <input
                          type="text"
                          required={!histDict2Id}
                          maxLength={200}
                          value={histDict2Nombre}
                          onChange={(e) => setHistDict2Nombre(e.target.value)}
                          placeholder="Nombre completo Dictaminante 2 *"
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white mt-2 focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                        />
                      )}
                    </div>
                  </div>
                </div>
              )}

              {pasoInicial >= 4 && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-3">
                  <p className="text-xs font-bold text-[#123C6A]">
                    Antecedente Paso 3 — Resolución de Inscripción *
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        N° Resolución de Inscripción *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={50}
                        value={histInscNum}
                        onChange={(e) => setHistInscNum(e.target.value)}
                        placeholder="Ej. RES-ORD-2025-0310"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Fecha de Emisión *
                      </label>
                      <input
                        type="date"
                        required
                        value={histInscFecha}
                        onChange={(e) => setHistInscFecha(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                  </div>
                </div>
              )}

              {pasoInicial >= 5 && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-3">
                  <p className="text-xs font-bold text-[#123C6A]">
                    Antecedente Paso 4 — Resolución de Tercer Dictaminante *
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        N° Resolución 3er Dictaminante *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={50}
                        value={histTercerDictNum}
                        onChange={(e) => setHistTercerDictNum(e.target.value)}
                        placeholder="Ej. RES-ORD-2025-0412"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Fecha de Emisión *
                      </label>
                      <input
                        type="date"
                        required
                        value={histTercerDictFecha}
                        onChange={(e) => setHistTercerDictFecha(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Tercer Dictaminante (Catálogo)
                      </label>
                      <select
                        value={histDict3Id}
                        onChange={(e) => setHistDict3Id(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      >
                        <option value="">-- Ingresar nombre manualmente --</option>
                        {docentesActivos.map((doc) => (
                          <option key={doc.docenteId} value={doc.docenteId}>
                            {formatearNombreDocenteVisual(
                              `${doc.prefijoGrado || ''} ${doc.nombreCompleto}`.trim(),
                            )}
                          </option>
                        ))}
                      </select>
                    </div>
                    {!histDict3Id && (
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">
                          Nombre del 3er Dictaminante *
                        </label>
                        <input
                          type="text"
                          required={!histDict3Id}
                          maxLength={200}
                          value={histDict3Nombre}
                          onChange={(e) => setHistDict3Nombre(e.target.value)}
                          placeholder="Ej. Dra. María López"
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {pasoInicial >= 6 && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-3">
                  <p className="text-xs font-bold text-[#123C6A]">
                    Antecedente Paso 5 — Resolución de Apto CF *
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        N° Res. Apto CF {esColectivo ? '(Tesista 1)' : ''} *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={50}
                        value={histApto1Num}
                        onChange={(e) => setHistApto1Num(e.target.value)}
                        placeholder="Ej. RES-CF-2025-0088"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Fecha de Emisión *
                      </label>
                      <input
                        type="date"
                        required
                        value={histApto1Fecha}
                        onChange={(e) => setHistApto1Fecha(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                  </div>
                  {esColectivo && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-gray-200/70">
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">
                          N° Res. Apto CF Tesista 2 (opcional)
                        </label>
                        <input
                          type="text"
                          maxLength={50}
                          value={histApto2Num}
                          onChange={(e) => setHistApto2Num(e.target.value)}
                          placeholder="Ej. RES-CF-2025-0089"
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-gray-600 mb-1">
                          Fecha de Emisión Tesista 2
                        </label>
                        <input
                          type="date"
                          required={Boolean(histApto2Num.trim())}
                          value={histApto2Fecha}
                          onChange={(e) => setHistApto2Fecha(e.target.value)}
                          className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                        />
                      </div>
                    </div>
                  )}
                </div>
              )}

              {pasoInicial >= 7 && (
                <div className="p-4 rounded-xl bg-gray-50 border border-gray-200/80 space-y-3">
                  <p className="text-xs font-bold text-[#123C6A]">
                    Antecedente Paso 6 — Resolución de Fecha y Hora *
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        N° Resolución Fecha y Hora *
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={50}
                        value={histFechaHoraNum}
                        onChange={(e) => setHistFechaHoraNum(e.target.value)}
                        placeholder="Ej. RES-ORD-2025-0520"
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs font-mono bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Fecha de Emisión *
                      </label>
                      <input
                        type="date"
                        required
                        value={histFechaHoraFecha}
                        onChange={(e) => setHistFechaHoraFecha(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Fecha Sustentación (opcional)
                      </label>
                      <input
                        type="date"
                        value={histSustFecha}
                        onChange={(e) => setHistSustFecha(e.target.value)}
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Hora (opcional)
                      </label>
                      <input
                        type="text"
                        maxLength={30}
                        value={histSustHora}
                        onChange={(e) => setHistSustHora(e.target.value)}
                        placeholder="Ej. 10:00 a.m."
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-gray-600 mb-1">
                        Modalidad
                      </label>
                      <select
                        value={histSustModalidad}
                        onChange={(e) =>
                          setHistSustModalidad(
                            e.target.value as 'PRESENCIAL' | 'VIRTUAL',
                          )
                        }
                        className="w-full rounded-xl border border-gray-200 px-3 py-2 text-xs bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                      >
                        <option value="PRESENCIAL">PRESENCIAL</option>
                        <option value="VIRTUAL">VIRTUAL</option>
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-sm font-semibold text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoExp}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2880C5] text-white text-sm font-semibold shadow-sm hover:bg-[#1E73BE] disabled:opacity-60 transition-colors"
                >
                  {guardandoExp ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Creando expediente...</span>
                    </>
                  ) : (
                    <span>Crear expediente</span>
                  )}
                </button>
              </div>
            </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
