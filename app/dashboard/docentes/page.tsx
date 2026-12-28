// Archivo: app/dashboard/docentes/page.tsx
'use client';

import React, { useEffect, useMemo, useRef, useState, FormEvent } from 'react';
import Link from 'next/link';
import {
  Plus,
  Search,
  Edit3,
  Layers,
  CheckCircle2,
  XCircle,
  Sparkles,
  ShieldCheck,
  X,
  Loader2,
  UserX,
  ChevronLeft,
  ChevronRight,
  PanelLeft,
  GraduationCap,
  RotateCcw,
  Mail,
  Phone,
  Building2,
  BookOpen,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  apiFetch,
  ApiError,
  obtenerUsuarioSesion,
  UsuarioSesion,
} from '@/lib/api';
import {
  CONDICIONES_DOCENTE,
  CondicionDocente,
  OPCIONES_GRADO_UNIFICADO,
  PRIORIDAD_CONDICION,
  camposFaltantesDocente,
  claseBadgeCondicion,
  esCorreoInstitucionalUac,
  esDocenteDatosCompletos,
  formatearNombreConPrefijo,
  obtenerClaveGradoUnificado,
  obtenerGradoBasicoPorEscuela,
  prioridadGradoAcademico,
  resolverGradoUnificado,
} from '@/lib/docentes-utils';
import { useSidebar } from '../sidebar-context';
import { FranjaTahuantinsuyo } from '@/components/uac-ui';

type EstadoDocente = 'ACTIVO' | 'INACTIVO' | 'CESANTE';

interface DepartamentoItem {
  id: number;
  nombre: string;
  activo: boolean;
}

interface EscuelaItem {
  id: number;
  nombre: string;
  siglasDocumento: string;
  gradoBachiller: string;
  tituloProfesional: string;
  departamentoDefectoId: number;
  activa: boolean;
}

interface DocenteInfoResponse {
  id: string;
  prefijoGrado: string | null;
  gradoAcademico: string | null;
  condicion: string;
  estado: EstadoDocente;
  departamentoAcademico: { id: number; nombre: string };
  escuelaProfesional: { id: number; nombre: string; siglasDocumento: string };
}

interface PersonaDocenteItem {
  id: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombreCompleto: string;
  correo: string | null;
  telefono: string | null;
  codigoUniversitario: string | null;
  esDocente: boolean;
  esEstudiante: boolean;
  creadoEn: string;
  actualizadoEn: string;
  docente: DocenteInfoResponse | null;
}

interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

interface PaginatedPersonasResponse {
  data: PersonaDocenteItem[];
  meta: PaginationMeta;
}

interface DocenteActivoSelectorItem {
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
  estado: EstadoDocente;
  datosCompletos: boolean;
  departamentoAcademico: { id: number; nombre: string };
  escuelaProfesional: { id: number; nombre: string; siglasDocumento: string };
}

function ordenarActivosJerarquico(
  lista: DocenteActivoSelectorItem[],
): DocenteActivoSelectorItem[] {
  return [...lista].sort((a, b) => {
    const ca = PRIORIDAD_CONDICION[a.condicion] ?? 9;
    const cb = PRIORIDAD_CONDICION[b.condicion] ?? 9;
    if (ca !== cb) return ca - cb;
    const ga = prioridadGradoAcademico(a.gradoAcademico, a.prefijoGrado);
    const gb = prioridadGradoAcademico(b.gradoAcademico, b.prefijoGrado);
    if (ga !== gb) return ga - gb;
    return a.nombreCompleto.localeCompare(b.nombreCompleto, 'es');
  });
}

export default function DocentesCatalogoPage() {
  const { sidebarAbierto, toggleSidebar } = useSidebar();
  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [modoVista, setModoVista] = useState<'CATALOGO' | 'EMBUDO'>('CATALOGO');

  // Catálogos base
  const [departamentos, setDepartamentos] = useState<DepartamentoItem[]>([]);
  const [escuelas, setEscuelas] = useState<EscuelaItem[]>([]);

  // Listado general de docentes (/personas?tipo=docente)
  const [personasDocentes, setPersonasDocentes] = useState<PersonaDocenteItem[]>([]);
  const [meta, setMeta] = useState<PaginationMeta>({
    page: 1,
    limit: 50,
    total: 0,
    totalPages: 1,
  });
  const [paginaActual, setPaginaActual] = useState(1);
  const [busqueda, setBusqueda] = useState('');
  const [busquedaDebounced, setBusquedaDebounced] = useState('');
  const [escuelaFiltro, setEscuelaFiltro] = useState('');
  const [condicionFiltro, setCondicionFiltro] = useState('');
  const [incompletosFiltro, setIncompletosFiltro] = useState('');
  const [estadoFiltro, setEstadoFiltro] = useState('');
  const [cargando, setCargando] = useState(true);
  const [desactivandoId, setDesactivandoId] = useState<string | null>(null);
  const requestSeqRef = useRef(0);

  // Estado del Simulador por Escuela (/personas/docentes/activos)
  const [escuelaEmbudoId, setEscuelaEmbudoId] = useState<number>(0);
  const [incluirOtrosDeptos, setIncluirOtrosDeptos] = useState(false);
  const [docentesActivos, setDocentesActivos] = useState<DocenteActivoSelectorItem[]>([]);
  const [cargandoEmbudo, setCargandoEmbudo] = useState(false);

  // Modal Ficha Detalle (al hacer clic en una tarjeta de "Por Escuela")
  const [docenteDetalle, setDocenteDetalle] =
    useState<DocenteActivoSelectorItem | null>(null);

  // Modal Crear / Editar Docente
  const [modalAbierto, setModalAbierto] = useState(false);
  const [personaEditar, setPersonaEditar] = useState<PersonaDocenteItem | null>(null);
  const [gradoUnificadoForm, setGradoUnificadoForm] = useState('Mg.|Maestría');
  const [condicionForm, setCondicionForm] = useState<CondicionDocente>('Contratado');
  const [nombresForm, setNombresForm] = useState('');
  const [apellidoPaternoForm, setApellidoPaternoForm] = useState('');
  const [apellidoMaternoForm, setApellidoMaternoForm] = useState('');
  const [correoForm, setCorreoForm] = useState('');
  const [telefonoForm, setTelefonoForm] = useState('');
  const [escuelaFormId, setEscuelaFormId] = useState<number>(0);
  const [deptoFormId, setDeptoFormId] = useState<number>(0);
  const [mostrarCambioDepto, setMostrarCambioDepto] = useState(false);
  const [estadoForm, setEstadoForm] = useState<EstadoDocente>('ACTIVO');
  const [guardando, setGuardando] = useState(false);

  const puedeCrearEditar =
    usuario?.rol === 'SECRETARIA_ACADEMICA' ||
    usuario?.rol === 'ADMINISTRATIVO';

  const puedeDesactivar =
    usuario?.rol === 'SECRETARIA_ACADEMICA' ||
    usuario?.rol === 'ADMINISTRATIVO';

  const cargarCatalogos = async () => {
    try {
      const [deptosData, escuelasData] = await Promise.all([
        apiFetch<DepartamentoItem[]>('/catalogos/departamentos', {
          servicio: 'titulacion',
        }),
        apiFetch<EscuelaItem[]>('/catalogos/escuelas', {
          servicio: 'titulacion',
        }),
      ]);

      setDepartamentos(deptosData);
      setEscuelas(escuelasData);

      if (escuelasData.length > 0 && escuelaEmbudoId === 0) {
        setEscuelaEmbudoId(escuelasData[0].id);
      }
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
    }
  };

  const cargarDocentes = async (
    overrides?: {
      q?: string;
      page?: number;
      escuelaProfesionalId?: string;
      condicion?: string;
      incompletos?: string;
    },
  ) => {
    const seq = ++requestSeqRef.current;
    setCargando(true);
    try {
      const qVal = overrides?.q !== undefined ? overrides.q : busquedaDebounced;
      const pageVal =
        overrides?.page !== undefined ? overrides.page : paginaActual;
      const escVal =
        overrides?.escuelaProfesionalId !== undefined
          ? overrides.escuelaProfesionalId
          : escuelaFiltro;
      const condVal =
        overrides?.condicion !== undefined
          ? overrides.condicion
          : condicionFiltro;
      const incVal =
        overrides?.incompletos !== undefined
          ? overrides.incompletos
          : incompletosFiltro;

      const params = new URLSearchParams();
      params.set('tipo', 'docente');
      if (qVal.trim()) params.set('q', qVal.trim());
      if (escVal) params.set('escuelaProfesionalId', escVal);
      if (condVal) params.set('condicion', condVal);
      if (incVal) params.set('incompletos', incVal);
      params.set('page', String(pageVal));
      params.set('limit', '50');

      const resp = await apiFetch<PaginatedPersonasResponse>(
        `/personas?${params.toString()}`,
        { servicio: 'titulacion' },
      );

      if (seq !== requestSeqRef.current) return;
      setPersonasDocentes(resp.data);
      setMeta(resp.meta);
    } catch (err) {
      if (seq !== requestSeqRef.current) return;
      if (err instanceof ApiError) toast.error(err.message);
    } finally {
      if (seq === requestSeqRef.current) {
        setCargando(false);
      }
    }
  };

  const cargarDocentesActivosEmbudo = async () => {
    setCargandoEmbudo(true);
    try {
      const data = await apiFetch<DocenteActivoSelectorItem[]>(
        '/personas/docentes/activos',
        { servicio: 'titulacion' },
      );
      setDocentesActivos(ordenarActivosJerarquico(data));
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
    } finally {
      setCargandoEmbudo(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      setUsuario(obtenerUsuarioSesion());
      void cargarCatalogos();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Búsqueda automática en tiempo real (sin requerir Enter)
  useEffect(() => {
    const timer = setTimeout(() => {
      setBusquedaDebounced(busqueda);
      setPaginaActual(1);
    }, 250);
    return () => clearTimeout(timer);
  }, [busqueda]);

  useEffect(() => {
    const timer = setTimeout(() => {
      void cargarDocentes();
    }, 0);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paginaActual, busquedaDebounced, escuelaFiltro, condicionFiltro, incompletosFiltro]);

  useEffect(() => {
    if (modoVista === 'EMBUDO') {
      const timer = setTimeout(() => {
        void cargarDocentesActivosEmbudo();
      }, 0);
      return () => clearTimeout(timer);
    }
  }, [modoVista]);

  const docentesFiltrados = useMemo(() => {
    return personasDocentes.filter((p) => {
      if (!p.docente) return false;
      if (estadoFiltro && p.docente.estado !== estadoFiltro) {
        return false;
      }
      return true;
    });
  }, [personasDocentes, estadoFiltro]);

  const escuelaEmbudoObj = useMemo(
    () => escuelas.find((e) => e.id === Number(escuelaEmbudoId)) || null,
    [escuelas, escuelaEmbudoId],
  );

  const nivelesEmbudo = useMemo(() => {
    if (!escuelaEmbudoObj) {
      return { nivel1: [], nivel2: [], nivel3: [] };
    }
    const nivel1 = ordenarActivosJerarquico(
      docentesActivos.filter(
        (d) => d.escuelaProfesional.id === escuelaEmbudoObj.id,
      ),
    );
    const nivel2 = ordenarActivosJerarquico(
      docentesActivos.filter(
        (d) =>
          d.escuelaProfesional.id !== escuelaEmbudoObj.id &&
          d.departamentoAcademico.id === escuelaEmbudoObj.departamentoDefectoId,
      ),
    );
    const nivel3 = incluirOtrosDeptos
      ? ordenarActivosJerarquico(
          docentesActivos.filter(
            (d) =>
              d.departamentoAcademico.id !==
              escuelaEmbudoObj.departamentoDefectoId,
          ),
        )
      : [];
    return { nivel1, nivel2, nivel3 };
  }, [docentesActivos, escuelaEmbudoObj, incluirOtrosDeptos]);

  const escuelaSeleccionadaForm = useMemo(
    () => escuelas.find((e) => e.id === Number(escuelaFormId)) || null,
    [escuelas, escuelaFormId],
  );

  const deptoSeleccionadoForm = useMemo(
    () => departamentos.find((d) => d.id === Number(deptoFormId)) || null,
    [departamentos, deptoFormId],
  );

  const gradoBasicoSugeridoForm = useMemo(
    () => obtenerGradoBasicoPorEscuela(escuelaSeleccionadaForm?.nombre),
    [escuelaSeleccionadaForm],
  );

  const abrirModalCrear = () => {
    setPersonaEditar(null);
    const primeraEsc = escuelas[0];
    setEscuelaFormId(primeraEsc?.id || 0);
    setDeptoFormId(
      primeraEsc?.departamentoDefectoId || departamentos[0]?.id || 0,
    );
    setMostrarCambioDepto(false);
    setGradoUnificadoForm('Mg.|Maestría');
    setCondicionForm('Contratado');
    setNombresForm('');
    setApellidoPaternoForm('');
    setApellidoMaternoForm('');
    setCorreoForm('');
    setTelefonoForm('');
    setEstadoForm('ACTIVO');
    setModalAbierto(true);
  };

  const abrirModalEditar = (persona: PersonaDocenteItem) => {
    if (!persona.docente) return;
    setPersonaEditar(persona);
    setGradoUnificadoForm(
      obtenerClaveGradoUnificado(
        persona.docente.prefijoGrado,
        persona.docente.gradoAcademico,
      ),
    );
    setCondicionForm(
      (CONDICIONES_DOCENTE.includes(persona.docente.condicion as CondicionDocente)
        ? persona.docente.condicion
        : 'Contratado') as CondicionDocente,
    );
    setNombresForm(persona.nombres);
    setApellidoPaternoForm(persona.apellidoPaterno);
    setApellidoMaternoForm(persona.apellidoMaterno);
    setCorreoForm(persona.correo || '');
    setTelefonoForm(persona.telefono || '');
    setEscuelaFormId(persona.docente.escuelaProfesional.id);
    setDeptoFormId(persona.docente.departamentoAcademico.id);
    setMostrarCambioDepto(false);
    setEstadoForm(persona.docente.estado);
    setModalAbierto(true);
  };

  const abrirEdicionDesdeDetalle = (doc: DocenteActivoSelectorItem) => {
    const personaAdaptada: PersonaDocenteItem = {
      id: doc.personaId,
      nombres: doc.nombres,
      apellidoPaterno: doc.apellidoPaterno,
      apellidoMaterno: doc.apellidoMaterno,
      nombreCompleto: doc.nombreCompleto,
      correo: doc.correo,
      telefono: doc.telefono,
      codigoUniversitario: null,
      esDocente: true,
      esEstudiante: false,
      creadoEn: '',
      actualizadoEn: '',
      docente: {
        id: doc.docenteId,
        prefijoGrado: doc.prefijoGrado,
        gradoAcademico: doc.gradoAcademico,
        condicion: doc.condicion,
        estado: doc.estado,
        departamentoAcademico: doc.departamentoAcademico,
        escuelaProfesional: doc.escuelaProfesional,
      },
    };
    setDocenteDetalle(null);
    abrirModalEditar(personaAdaptada);
  };

  const handleCambioEscuelaForm = (nuevaEscuelaId: number) => {
    setEscuelaFormId(nuevaEscuelaId);
    const escObj = escuelas.find((e) => e.id === nuevaEscuelaId);
    if (escObj) {
      setDeptoFormId(escObj.departamentoDefectoId);
    }
  };

  const handleGuardarDocente = async (e: FormEvent) => {
    e.preventDefault();
    if (!deptoFormId || !escuelaFormId) {
      toast.error('Seleccione la Escuela Profesional.');
      return;
    }

    const gradoResuelto = resolverGradoUnificado(gradoUnificadoForm);
    const correoLimpio = correoForm.trim().toLowerCase();

    if (!personaEditar) {
      if (!gradoResuelto) {
        toast.error('Seleccione el grado o título académico del docente.');
        return;
      }
      if (!esCorreoInstitucionalUac(correoLimpio)) {
        toast.error('El correo institucional debe pertenecer al dominio @uandina.edu.pe.');
        return;
      }
    } else if (correoLimpio && !esCorreoInstitucionalUac(correoLimpio)) {
      toast.error('El correo institucional debe pertenecer al dominio @uandina.edu.pe.');
      return;
    }

    setGuardando(true);
    try {
      if (!personaEditar && gradoResuelto) {
        const creado = await apiFetch<PersonaDocenteItem>('/personas/docentes', {
          servicio: 'titulacion',
          method: 'POST',
          body: JSON.stringify({
            nombres: nombresForm.trim(),
            apellidoPaterno: apellidoPaternoForm.trim(),
            apellidoMaterno: apellidoMaternoForm.trim(),
            correo: correoLimpio,
            ...(telefonoForm.trim() ? { telefono: telefonoForm.trim() } : {}),
            prefijoGrado: gradoResuelto.prefijoGrado,
            gradoAcademico: gradoResuelto.gradoAcademico,
            condicion: condicionForm,
            departamentoAcademicoId: Number(deptoFormId),
            escuelaProfesionalId: Number(escuelaFormId),
          }),
        });
        toast.success(
          `Docente registrado: ${formatearNombreConPrefijo(creado.docente?.prefijoGrado, creado.nombreCompleto)}`,
        );
      } else if (personaEditar) {
        const prefijoPrevio = personaEditar.docente?.prefijoGrado;
        const actualizado = await apiFetch<PersonaDocenteItem>(
          `/personas/${personaEditar.id}`,
          {
            servicio: 'titulacion',
            method: 'PATCH',
            body: JSON.stringify({
              nombres: nombresForm.trim(),
              apellidoPaterno: apellidoPaternoForm.trim(),
              apellidoMaterno: apellidoMaternoForm.trim(),
              correo: correoLimpio || null,
              telefono: telefonoForm.trim() || null,
              prefijoGrado: gradoResuelto ? gradoResuelto.prefijoGrado : null,
              gradoAcademico: gradoResuelto ? gradoResuelto.gradoAcademico : null,
              condicion: condicionForm,
              departamentoAcademicoId: Number(deptoFormId),
              escuelaProfesionalId: Number(escuelaFormId),
              estadoDocente: estadoForm,
            }),
          },
        );
        const prefijoNuevo = actualizado.docente?.prefijoGrado;
        toast.success(
          `Ficha actualizada: ${formatearNombreConPrefijo(prefijoNuevo, actualizado.nombreCompleto)}`,
          {
            description:
              prefijoPrevio && prefijoNuevo && prefijoPrevio !== prefijoNuevo
                ? `Cambio de grado (${prefijoPrevio} → ${prefijoNuevo}). Las resoluciones pasadas conservan su snapshot original.`
                : 'Cambios guardados correctamente.',
          },
        );
      }

      setModalAbierto(false);
      await cargarDocentes();
      if (modoVista === 'EMBUDO') {
        await cargarDocentesActivosEmbudo();
      }
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo guardar los datos del docente.');
    } finally {
      setGuardando(false);
    }
  };

  const handleDesactivarDocente = async (persona: PersonaDocenteItem) => {
    if (!persona.docente) return;
    setDesactivandoId(persona.docente.id);
    try {
      await apiFetch<PersonaDocenteItem>(
        `/personas/docentes/${persona.docente.id}/desactivar`,
        {
          servicio: 'titulacion',
          method: 'PATCH',
        },
      );
      toast.success(
        `Docente ${formatearNombreConPrefijo(persona.docente.prefijoGrado, persona.nombreCompleto)} pasado a estado INACTIVO.`,
      );
      await cargarDocentes();
      if (modoVista === 'EMBUDO') {
        await cargarDocentesActivosEmbudo();
      }
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo desactivar al docente.');
    } finally {
      setDesactivandoId(null);
    }
  };

  const handleReactivarDocente = async (persona: PersonaDocenteItem) => {
    if (!persona.docente) return;
    setDesactivandoId(persona.docente.id);
    try {
      await apiFetch<PersonaDocenteItem>(
        `/personas/docentes/${persona.docente.id}/reactivar`,
        {
          servicio: 'titulacion',
          method: 'PATCH',
        },
      );
      toast.success(
        `Docente ${formatearNombreConPrefijo(persona.docente.prefijoGrado, persona.nombreCompleto)} reactivado (ACTIVO).`,
      );
      await cargarDocentes();
      if (modoVista === 'EMBUDO') {
        await cargarDocentesActivosEmbudo();
      }
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo reactivar al docente.');
    } finally {
      setDesactivandoId(null);
    }
  };

  const limpiarFiltros = () => {
    setBusqueda('');
    setBusquedaDebounced('');
    setEscuelaFiltro('');
    setCondicionFiltro('');
    setIncompletosFiltro('');
    setEstadoFiltro('');
    setPaginaActual(1);
    void cargarDocentes({
      q: '',
      page: 1,
      escuelaProfesionalId: '',
      condicion: '',
      incompletos: '',
    });
  };

  const hayFiltrosActivos = Boolean(
    busqueda.trim() ||
      escuelaFiltro ||
      condicionFiltro ||
      incompletosFiltro ||
      estadoFiltro,
  );

  const gradoPreviewForm = resolverGradoUnificado(gradoUnificadoForm);
  const nombrePreviewForm = [nombresForm, apellidoPaternoForm, apellidoMaternoForm]
    .map((s) => s.trim())
    .filter(Boolean)
    .join(' ');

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
          <span className="font-medium text-gray-800">Catálogo de Docentes</span>
        </nav>

        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#123C6A] tracking-tight">
              Docentes
            </h1>
            <p className="text-sm sm:text-base text-gray-500 mt-1 max-w-3xl">
              Padrón de docentes de la Facultad de Ciencias de la Salud ordenado por condición y grado académico.
            </p>
          </div>

          <div className="flex items-center gap-2.5 flex-wrap">
            <div className="inline-flex rounded-xl border border-gray-200 bg-white p-1 text-xs shadow-sm">
              <button
                type="button"
                onClick={() => setModoVista('CATALOGO')}
                className={`px-3 py-1.5 rounded-lg font-bold transition ${
                  modoVista === 'CATALOGO'
                    ? 'bg-[#2880C5] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                Catálogo General ({meta.total})
              </button>
              <button
                type="button"
                onClick={() => setModoVista('EMBUDO')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg font-bold transition ${
                  modoVista === 'EMBUDO'
                    ? 'bg-[#2880C5] text-white'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Layers className="w-3.5 h-3.5" />
                <span>Por Escuela</span>
              </button>
            </div>

            {puedeCrearEditar ? (
              <button
                type="button"
                onClick={abrirModalCrear}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#2880C5] px-4 py-2.5 text-xs font-semibold text-white shadow-sm hover:bg-[#1E73BE] transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>Registrar Docente</span>
              </button>
            ) : (
              <span className="px-3 py-1.5 rounded-xl bg-gray-100 border border-gray-200 text-[11px] font-semibold text-gray-600">
                Modo Lectura
              </span>
            )}
          </div>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODO 1: CATÁLOGO GENERAL CON BÚSQUEDA EN VIVO Y FILTROS             */}
      {/* =================================================================== */}
      {modoVista === 'CATALOGO' && (
        <>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              setBusquedaDebounced(busqueda);
              setPaginaActual(1);
              void cargarDocentes({ q: busqueda, page: 1 });
            }}
            className="bg-white rounded-2xl border border-gray-200 p-4 shadow-sm grid grid-cols-1 md:grid-cols-12 gap-3 items-end"
          >
            <div className="md:col-span-4">
              <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">
                Buscar por Nombre, Apellidos o Correo
              </label>
              <div className="relative">
                <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  type="text"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Escribe para filtrar en tiempo real..."
                  className="w-full rounded-lg border border-gray-300 pl-9 pr-8 py-2 text-xs focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/15"
                />
                {busqueda && (
                  <button
                    type="button"
                    onClick={() => setBusqueda('')}
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 text-gray-400 hover:text-gray-700"
                    title="Limpiar búsqueda"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="md:col-span-3">
              <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">
                Escuela Profesional{escuelas.length > 0 ? ` (${escuelas.length})` : ''}
              </label>
              <select
                value={escuelaFiltro}
                onChange={(e) => {
                  setEscuelaFiltro(e.target.value);
                  setPaginaActual(1);
                }}
                className="w-full rounded-lg border border-gray-300 px-2.5 py-2 text-xs bg-white"
              >
                <option value="">Todas las Escuelas</option>
                {escuelas.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre.replace('Escuela Profesional de ', '')}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-2">
              <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">
                Condición
              </label>
              <select
                value={condicionFiltro}
                onChange={(e) => {
                  setCondicionFiltro(e.target.value);
                  setPaginaActual(1);
                }}
                className="w-full rounded-lg border border-gray-300 px-2.5 py-2 text-xs bg-white"
              >
                <option value="">Todas</option>
                {CONDICIONES_DOCENTE.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div className="md:col-span-3 min-w-0">
              <label className="block text-[11px] font-bold uppercase text-gray-600 mb-1">
                Completitud / Estado
              </label>
              <div className="flex items-center gap-1.5 min-w-0">
                <select
                  value={incompletosFiltro}
                  onChange={(e) => {
                    setIncompletosFiltro(e.target.value);
                    setPaginaActual(1);
                  }}
                  className="flex-1 min-w-0 rounded-lg border border-gray-300 px-2 py-2 text-xs bg-white"
                  title="Filtrar por datos completos o incompletos"
                >
                  <option value="">Todos los datos</option>
                  <option value="true">Datos incompletos</option>
                  <option value="false">Datos completos</option>
                </select>
                <select
                  value={estadoFiltro}
                  onChange={(e) => setEstadoFiltro(e.target.value)}
                  className="w-24 rounded-lg border border-gray-300 px-2 py-2 text-xs bg-white"
                  title="Estado del docente"
                >
                  <option value="">Estado</option>
                  <option value="ACTIVO">ACTIVO</option>
                  <option value="INACTIVO">INACTIVO</option>
                  <option value="CESANTE">CESANTE</option>
                </select>
                {hayFiltrosActivos && (
                  <button
                    type="button"
                    onClick={limpiarFiltros}
                    className="p-2 rounded-xl border border-gray-200 bg-gray-50 text-gray-600 hover:bg-gray-100 transition-colors shrink-0"
                    title="Limpiar filtros"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                )}
              </div>
            </div>
          </form>

          <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-sm">
                <thead>
                  <tr className="border-b border-gray-200 bg-gray-50 text-xs font-semibold text-gray-500">
                    <th className="py-3 px-3">Docente</th>
                    <th className="py-3 px-3">Grado / Condición</th>
                    <th className="py-3 px-3">Correo / Teléfono</th>
                    <th className="py-3 px-3">Escuela / Depto.</th>
                    <th className="py-3 px-3">Estado</th>
                    {puedeCrearEditar && (
                      <th className="py-3 px-3 text-right">Acciones</th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {docentesFiltrados.length === 0 ? (
                    <tr>
                      <td
                        colSpan={puedeCrearEditar ? 6 : 5}
                        className="py-10 text-center text-gray-400"
                      >
                        {cargando
                          ? 'Cargando catálogo de docentes...'
                          : 'No se encontraron docentes con los filtros aplicados.'}
                      </td>
                    </tr>
                  ) : (
                    docentesFiltrados.map((persona) => {
                      const doc = persona.docente!;
                      const faltantes = camposFaltantesDocente({
                        prefijoGrado: doc.prefijoGrado,
                        gradoAcademico: doc.gradoAcademico,
                        correo: persona.correo,
                      });
                      const completo = faltantes.length === 0;
                      return (
                        <tr
                          key={persona.id}
                          className="hover:bg-gray-50/80 transition"
                        >
                          <td className="py-3 px-3">
                            <div className="flex flex-wrap items-center gap-2">
                              {doc.prefijoGrado ? (
                                <span className="px-2 py-0.5 rounded-md bg-[#EAF3FB] border border-[#C2DDF2] text-[#123C6A] font-mono font-bold text-xs shrink-0">
                                  {doc.prefijoGrado}
                                </span>
                              ) : (
                                <span
                                  className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-slate-400 font-mono text-xs shrink-0"
                                  title="Grado académico pendiente"
                                >
                                  —
                                </span>
                              )}
                              <span className="font-semibold text-gray-900 text-xs xl:text-sm uppercase">
                                {persona.nombreCompleto}
                              </span>
                            </div>
                            {!completo && (
                              <span
                                className="inline-flex items-center gap-1 mt-1 text-[11px] text-slate-400"
                                title={`Pendiente: ${faltantes.join(', ')}`}
                              >
                                <span className="w-1.5 h-1.5 rounded-full bg-slate-300 shrink-0" />
                                <span>Pendiente: {faltantes.join(', ')}</span>
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex flex-col items-start gap-1">
                              <span
                                className={`text-xs font-medium ${
                                  doc.gradoAcademico
                                    ? 'text-gray-800'
                                    : 'text-slate-400 italic'
                                }`}
                              >
                                {doc.gradoAcademico || 'Sin registrar'}
                              </span>
                              <span
                                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold ${claseBadgeCondicion(doc.condicion)}`}
                              >
                                {doc.condicion || 'Contratado'}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-xs">
                            {persona.correo ? (
                              <span
                                className="font-mono text-gray-700 block truncate max-w-[200px]"
                                title={persona.correo}
                              >
                                {persona.correo}
                              </span>
                            ) : (
                              <span className="text-slate-400 italic text-xs">
                                Sin registrar
                              </span>
                            )}
                            {persona.telefono && (
                              <span className="text-[11px] text-gray-400 block">
                                Tel: {persona.telefono}
                              </span>
                            )}
                          </td>
                          <td className="py-3 px-3 text-xs">
                            <span className="font-semibold text-[#123C6A] block">
                              {doc.escuelaProfesional.nombre.replace(
                                'Escuela Profesional de ',
                                '',
                              )}
                            </span>
                            <span className="text-[11px] text-gray-500">
                              {doc.departamentoAcademico.nombre.replace(
                                'Departamento Académico de ',
                                '',
                              )}
                            </span>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-semibold ${
                                doc.estado === 'ACTIVO'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : doc.estado === 'CESANTE'
                                    ? 'bg-slate-100 text-slate-600 border border-slate-200'
                                    : 'bg-gray-100 text-gray-600 border border-gray-200'
                              }`}
                            >
                              {doc.estado === 'ACTIVO' ? (
                                <CheckCircle2 className="w-3 h-3" />
                              ) : (
                                <XCircle className="w-3 h-3" />
                              )}
                              <span>{doc.estado}</span>
                            </span>
                          </td>
                          {puedeCrearEditar && (
                            <td className="py-3 px-3 text-right space-x-1 whitespace-nowrap">
                              <button
                                type="button"
                                onClick={() => abrirModalEditar(persona)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[#C2DDF2] bg-[#EAF3FB] text-[#123C6A] text-xs font-semibold hover:bg-[#D9E9F7] transition-colors"
                              >
                                <Edit3 className="w-3.5 h-3.5" />
                                <span>Editar</span>
                              </button>
                              {puedeDesactivar && doc.estado === 'ACTIVO' && (
                                <button
                                  type="button"
                                  disabled={desactivandoId === doc.id}
                                  onClick={() =>
                                    handleDesactivarDocente(persona)
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-rose-200 bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100 disabled:opacity-50 transition-colors"
                                >
                                  <UserX className="w-3.5 h-3.5" />
                                  <span>Desactivar</span>
                                </button>
                              )}
                              {puedeDesactivar && doc.estado !== 'ACTIVO' && (
                                <button
                                  type="button"
                                  disabled={desactivandoId === doc.id}
                                  onClick={() =>
                                    handleReactivarDocente(persona)
                                  }
                                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-700 text-xs font-semibold hover:bg-emerald-100 disabled:opacity-50 transition-colors"
                                >
                                  <CheckCircle2 className="w-3.5 h-3.5" />
                                  <span>Reactivar</span>
                                </button>
                              )}
                            </td>
                          )}
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>

            {meta.totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-gray-200 px-4 py-3 text-xs text-gray-600 bg-gray-50/50">
                <span>
                  Página <b>{meta.page}</b> de <b>{meta.totalPages}</b> — Total:{' '}
                  <b>{meta.total}</b> docentes
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    disabled={meta.page <= 1}
                    onClick={() => setPaginaActual((p) => Math.max(1, p - 1))}
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 font-semibold hover:bg-gray-100 disabled:opacity-40"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" />
                    <span>Anterior</span>
                  </button>
                  <button
                    type="button"
                    disabled={meta.page >= meta.totalPages}
                    onClick={() =>
                      setPaginaActual((p) => Math.min(meta.totalPages, p + 1))
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1 font-semibold hover:bg-gray-100 disabled:opacity-40"
                  >
                    <span>Siguiente</span>
                    <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* =================================================================== */}
      {/* MODO 2: DOCENTES POR ESCUELA (TARJETAS CLICABLES CON FICHA)         */}
      {/* =================================================================== */}
      {modoVista === 'EMBUDO' && (
        <div className="bg-white rounded-2xl border border-gray-200 p-5 shadow-sm space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-gray-100 pb-4">
            <div className="space-y-1">
              <div className="flex items-center gap-2 text-[#123C6A]">
                <Sparkles className="w-4 h-4 text-[#2880C5]" />
                <h3 className="text-sm font-bold">
                  Docentes Activos por Escuela Profesional
                </h3>
              </div>
              <p className="text-xs text-gray-500">
                Ordenados por condición (Ordinario, Contratado, Jefe de práctica) y grado académico. Haz clic en cualquier docente para ver su ficha o editarlo.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-3 text-xs">
              <div>
                <label className="block text-xs font-semibold text-gray-600 mb-1">
                  Escuela Profesional:
                </label>
                <select
                  value={escuelaEmbudoId}
                  onChange={(e) => setEscuelaEmbudoId(Number(e.target.value))}
                  className="rounded-xl border border-[#C2DDF2] px-3 py-2 font-semibold text-[#123C6A] bg-[#EAF3FB]"
                >
                  {escuelas.map((esc) => (
                    <option key={esc.id} value={esc.id}>
                      {esc.nombre}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>

          {cargandoEmbudo ? (
            <div className="py-10 text-center text-xs text-gray-400">
              Cargando docentes activos...
            </div>
          ) : (
            <div className="space-y-4">
              <div className="rounded-xl border border-[#C2DDF2] bg-[#F4F9FD]/60 p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-extrabold text-[#123C6A]">
                    Docentes de {escuelaEmbudoObj?.nombre || 'la escuela seleccionada'}
                  </span>
                  <span className="px-2 py-0.5 rounded-full bg-[#EAF3FB] border border-[#C2DDF2] text-[#123C6A] font-mono text-[11px] font-bold">
                    {nivelesEmbudo.nivel1.length}
                  </span>
                </div>
                {nivelesEmbudo.nivel1.length === 0 ? (
                  <p className="text-xs text-gray-500 italic">
                    No hay docentes activos registrados directamente en esta escuela.
                  </p>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {nivelesEmbudo.nivel1.map((d) => {
                      const completo = esDocenteDatosCompletos(d);
                      return (
                        <button
                          key={d.docenteId}
                          type="button"
                          onClick={() => setDocenteDetalle(d)}
                          className="text-left p-3.5 rounded-xl bg-white border border-gray-200 hover:border-[#2880C5] hover:shadow-sm transition-all text-xs space-y-1.5 cursor-pointer group"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="font-bold text-gray-900 uppercase group-hover:text-[#123C6A] transition-colors">
                              {formatearNombreConPrefijo(d.prefijoGrado, d.nombreCompleto)}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${claseBadgeCondicion(d.condicion)}`}
                            >
                              {d.condicion}
                            </span>
                            <span className="text-[11px] text-gray-600">
                              {d.gradoAcademico || 'Grado sin registrar'}
                            </span>
                          </div>
                          <div className="flex items-center justify-between gap-2 pt-0.5">
                            <span className="text-[11px] text-slate-500 truncate">
                              {d.correo || 'Correo sin registrar'}
                            </span>
                            {!completo && (
                              <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-500 text-[10px] font-medium shrink-0">
                                Pendiente
                              </span>
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="space-y-3">
                <button
                  type="button"
                  onClick={() => setIncluirOtrosDeptos((prev) => !prev)}
                  className="inline-flex items-center gap-2 rounded-xl border border-[#C2DDF2] bg-[#EAF3FB] px-4 py-2 text-xs font-semibold text-[#123C6A] hover:bg-[#D9E9F7] transition-colors"
                >
                  <span>
                    {incluirOtrosDeptos
                      ? 'Ocultar otros docentes de la Facultad'
                      : `Otros docentes de la Facultad (${docentesActivos.length - nivelesEmbudo.nivel1.length})`}
                  </span>
                </button>

                {incluirOtrosDeptos && (
                  <div className="rounded-xl border border-gray-200 bg-gray-50/70 p-4 space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-[#123C6A]">
                        Otros docentes de la Facultad
                      </span>
                      <span className="px-2 py-0.5 rounded-full bg-white border border-gray-200 text-[#123C6A] font-mono text-[11px] font-bold">
                        {nivelesEmbudo.nivel2.length + nivelesEmbudo.nivel3.length}
                      </span>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                      {[...nivelesEmbudo.nivel2, ...nivelesEmbudo.nivel3].map((d) => (
                        <button
                          key={d.docenteId}
                          type="button"
                          onClick={() => setDocenteDetalle(d)}
                          className="text-left p-3.5 rounded-xl bg-white border border-gray-200 hover:border-[#2880C5] hover:shadow-sm transition-all text-xs space-y-1.5 cursor-pointer group"
                        >
                          <p className="font-bold text-gray-900 uppercase group-hover:text-[#123C6A] transition-colors">
                            {formatearNombreConPrefijo(d.prefijoGrado, d.nombreCompleto)}
                          </p>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${claseBadgeCondicion(d.condicion)}`}
                            >
                              {d.condicion}
                            </span>
                            <span className="text-[11px] text-[#123C6A] font-semibold">
                              {d.escuelaProfesional.nombre}
                            </span>
                          </div>
                          <p className="text-[11px] text-slate-500">
                            {d.gradoAcademico || 'Grado sin registrar'}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL FICHA DETALLE DEL DOCENTE (DESDE VISTA "POR ESCUELA")         */}
      {/* =================================================================== */}
      {docenteDetalle && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setDocenteDetalle(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-md w-full shadow-xl border border-gray-200 overflow-hidden my-6"
            onClick={(e) => e.stopPropagation()}
          >
            <FranjaTahuantinsuyo />
            <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 bg-[#EAF3FB] border border-[#C2DDF2] rounded-xl flex items-center justify-center shrink-0 mt-0.5">
                  <GraduationCap className="w-5 h-5 text-[#123C6A]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123C6A] uppercase leading-snug">
                    {formatearNombreConPrefijo(
                      docenteDetalle.prefijoGrado,
                      docenteDetalle.nombreCompleto,
                    )}
                  </h3>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span
                      className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${claseBadgeCondicion(docenteDetalle.condicion)}`}
                    >
                      {docenteDetalle.condicion}
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                      {docenteDetalle.estado}
                    </span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setDocenteDetalle(null)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 space-y-3.5 text-xs">
              <div className="flex items-start gap-3">
                <BookOpen className="w-4 h-4 text-[#2880C5] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] text-gray-500">Grado / Título académico</p>
                  <p className="font-semibold text-gray-900">
                    {docenteDetalle.gradoAcademico
                      ? `${docenteDetalle.gradoAcademico}${docenteDetalle.prefijoGrado ? ` (${docenteDetalle.prefijoGrado})` : ''}`
                      : 'Sin registrar'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Building2 className="w-4 h-4 text-[#2880C5] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] text-gray-500">Escuela y Departamento</p>
                  <p className="font-semibold text-[#123C6A]">
                    {docenteDetalle.escuelaProfesional.nombre}
                  </p>
                  <p className="text-[11px] text-gray-500">
                    Depto. Académico de {docenteDetalle.departamentoAcademico.nombre}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Mail className="w-4 h-4 text-[#2880C5] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] text-gray-500">Correo institucional</p>
                  <p
                    className={
                      docenteDetalle.correo
                        ? 'font-mono font-medium text-gray-800'
                        : 'italic text-slate-400'
                    }
                  >
                    {docenteDetalle.correo || 'Sin registrar'}
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Phone className="w-4 h-4 text-[#2880C5] shrink-0 mt-0.5" />
                <div>
                  <p className="text-[11px] text-gray-500">Teléfono</p>
                  <p
                    className={
                      docenteDetalle.telefono
                        ? 'font-medium text-gray-800'
                        : 'italic text-slate-400'
                    }
                  >
                    {docenteDetalle.telefono || 'Sin registrar'}
                  </p>
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setDocenteDetalle(null)}
                  className="px-4 py-2 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Cerrar
                </button>
                {puedeCrearEditar && (
                  <button
                    type="button"
                    onClick={() => abrirEdicionDesdeDetalle(docenteDetalle)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#2880C5] text-white text-xs font-semibold shadow-sm hover:bg-[#1E73BE] transition-colors"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    <span>Editar docente</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL CREAR / EDITAR DOCENTE (UNIFICADO Y SIN CAMPOS REDUNDANTES)   */}
      {/* =================================================================== */}
      {modalAbierto && (
        <div
          className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto"
          onClick={() => setModalAbierto(false)}
        >
          <div
            className="bg-white rounded-2xl max-w-xl w-full shadow-xl border border-gray-200 overflow-hidden my-6"
            onClick={(e) => e.stopPropagation()}
          >
            <FranjaTahuantinsuyo />
            <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-[#EAF3FB] border border-[#C2DDF2] rounded-xl flex items-center justify-center shrink-0">
                  <GraduationCap className="w-5 h-5 text-[#123C6A]" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-[#123C6A]">
                    {personaEditar ? 'Editar docente' : 'Registrar docente'}
                  </h3>
                  <p className="text-xs text-gray-500">
                    El prefijo para resoluciones y el departamento se asignan automáticamente.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setModalAbierto(false)}
                className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleGuardarDocente}
              className="p-6 space-y-4 text-xs max-h-[82vh] overflow-y-auto"
            >
              {personaEditar && (
                <div className="p-3.5 rounded-xl bg-gray-50 border border-gray-100 flex items-start gap-2.5 text-xs text-gray-600">
                  <ShieldCheck className="w-4 h-4 text-[#123C6A] shrink-0 mt-0.5" />
                  <span>
                    Si actualizas el grado académico, se aplicará solo a las nuevas resoluciones sin modificar los documentos ya emitidos.
                  </span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Nombres *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={120}
                    value={nombresForm}
                    onChange={(e) => setNombresForm(e.target.value)}
                    placeholder="Ej. Yanet"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Apellido paterno *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={apellidoPaternoForm}
                    onChange={(e) => setApellidoPaternoForm(e.target.value)}
                    placeholder="Ej. Castro"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Apellido materno *
                  </label>
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={apellidoMaternoForm}
                    onChange={(e) => setApellidoMaternoForm(e.target.value)}
                    placeholder="Ej. Vargas"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Grado / Título académico {!personaEditar ? '*' : ''}
                  </label>
                  <select
                    value={gradoUnificadoForm}
                    required={!personaEditar}
                    onChange={(e) => setGradoUnificadoForm(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm font-medium text-[#123C6A] bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors ${
                      personaEditar && !gradoUnificadoForm
                        ? 'border-[#2880C5]/60 bg-[#F4F9FD]'
                        : 'border-gray-300'
                    }`}
                  >
                    <option value="">Seleccionar grado o título...</option>
                    <optgroup label="Grados de Posgrado">
                      {OPCIONES_GRADO_UNIFICADO.filter(
                        (o) => o.grupo === 'Posgrado',
                      ).map((o) => (
                        <option key={o.clave} value={o.clave}>
                          {o.etiqueta}
                        </option>
                      ))}
                    </optgroup>
                    <optgroup label="Títulos Profesionales">
                      {OPCIONES_GRADO_UNIFICADO.filter(
                        (o) => o.grupo === 'Título profesional',
                      ).map((o) => (
                        <option key={o.clave} value={o.clave}>
                          {o.etiqueta}
                        </option>
                      ))}
                    </optgroup>
                  </select>
                  {!gradoUnificadoForm && gradoBasicoSugeridoForm && (
                    <button
                      type="button"
                      onClick={() =>
                        setGradoUnificadoForm(gradoBasicoSugeridoForm.clave)
                      }
                      className="mt-1.5 text-[11px] font-semibold text-[#2880C5] hover:underline"
                    >
                      Usar título básico de la escuela:{' '}
                      {gradoBasicoSugeridoForm.etiqueta}
                    </button>
                  )}
                  {gradoPreviewForm && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      En resoluciones:{' '}
                      <span className="font-semibold text-[#123C6A]">
                        {gradoPreviewForm.prefijoGrado}{' '}
                        {nombrePreviewForm || 'Nombre del docente'}
                      </span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Condición *
                  </label>
                  <select
                    value={condicionForm}
                    required
                    onChange={(e) =>
                      setCondicionForm(e.target.value as CondicionDocente)
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                  >
                    {CONDICIONES_DOCENTE.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Correo institucional (@uandina.edu.pe) {!personaEditar ? '*' : ''}
                  </label>
                  <input
                    type="email"
                    required={!personaEditar}
                    maxLength={150}
                    value={correoForm}
                    onChange={(e) => setCorreoForm(e.target.value)}
                    placeholder="docente@uandina.edu.pe"
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm font-mono lowercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors ${
                      personaEditar && !correoForm.trim()
                        ? 'border-[#2880C5]/60 bg-[#F4F9FD]'
                        : 'border-gray-300'
                    }`}
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Teléfono (opcional)
                  </label>
                  <input
                    type="text"
                    maxLength={30}
                    value={telefonoForm}
                    onChange={(e) => setTelefonoForm(e.target.value)}
                    placeholder="984123456"
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                  />
                </div>
              </div>

              <div className="space-y-2">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Escuela Profesional *
                  </label>
                  <select
                    value={escuelaFormId}
                    onChange={(e) =>
                      handleCambioEscuelaForm(Number(e.target.value))
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                  >
                    {escuelas.map((esc) => (
                      <option key={esc.id} value={esc.id}>
                        {esc.nombre}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                  <span>
                    Departamento académico asignado automáticamente:{' '}
                    <b className="text-[#123C6A]">
                      {deptoSeleccionadoForm?.nombre || '—'}
                    </b>
                  </span>
                  <button
                    type="button"
                    onClick={() => setMostrarCambioDepto((prev) => !prev)}
                    className="text-[#2880C5] font-semibold hover:underline shrink-0"
                  >
                    {mostrarCambioDepto ? 'Ocultar' : 'Cambiar'}
                  </button>
                </div>

                {mostrarCambioDepto && (
                  <select
                    value={deptoFormId}
                    onChange={(e) => setDeptoFormId(Number(e.target.value))}
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2 text-xs focus:border-[#0B2B5A] focus:outline-none"
                  >
                    {departamentos.map((dep) => (
                      <option key={dep.id} value={dep.id}>
                        {dep.nombre}
                      </option>
                    ))}
                  </select>
                )}
              </div>

              {personaEditar && (
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Estado del docente
                  </label>
                  <select
                    value={estadoForm}
                    onChange={(e) =>
                      setEstadoForm(e.target.value as EstadoDocente)
                    }
                    className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
                  >
                    <option value="ACTIVO">Activo (elegible para nuevas resoluciones)</option>
                    <option value="INACTIVO">Inactivo (conserva historial)</option>
                    <option value="CESANTE">Cesante</option>
                  </select>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:bg-gray-50 transition-colors"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardando}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2880C5] text-white text-xs font-semibold shadow-sm hover:bg-[#1E73BE] disabled:opacity-60 transition-colors"
                >
                  {guardando ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>Guardando...</span>
                    </>
                  ) : (
                    <span>
                      {personaEditar ? 'Guardar cambios' : 'Registrar docente'}
                    </span>
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
