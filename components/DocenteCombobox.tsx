// Archivo: components/DocenteCombobox.tsx
'use client';

import React, { useEffect, useMemo, useRef, useState, FormEvent } from 'react';
import { createPortal } from 'react-dom';
import {
  AlertCircle,
  Check,
  ChevronDown,
  Copy,
  GraduationCap,
  Loader2,
  Plus,
  Search,
  Sparkles,
  UserPlus,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { apiFetch, ApiError } from '@/lib/api';
import {
  CONDICIONES_DOCENTE,
  CondicionDocente,
  OPCIONES_GRADO_UNIFICADO,
  PRIORIDAD_CONDICION,
  camposFaltantesDocente,
  claseBadgeCondicion,
  coincideBusquedaTokens,
  dividirApellidos,
  esCorreoInstitucionalUac,
  esDocenteDatosCompletos,
  formatearNombreConPrefijo,
  obtenerClaveGradoUnificado,
  obtenerGradoBasicoPorEscuela,
  prioridadGradoAcademico,
  resolverGradoUnificado,
} from '@/lib/docentes-utils';
import { FranjaTahuantinsuyo } from '@/components/uac-ui';

export interface EscuelaCatalogoLite {
  id: number;
  nombre: string;
  siglasDocumento?: string;
  departamentoDefectoId: number;
}

export interface DepartamentoCatalogoLite {
  id: number;
  nombre: string;
}

export interface DocenteComboboxItem {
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
  nivelPrioridad?: 1 | 2 | 3;
  departamentoAcademico: { id: number; nombre: string };
  escuelaProfesional: { id: number; nombre: string; siglasDocumento?: string };
}

interface PersonaDocenteApiResponse {
  id: string;
  nombres: string;
  apellidoPaterno: string;
  apellidoMaterno: string;
  nombreCompleto: string;
  correo: string | null;
  telefono: string | null;
  docente: {
    id: string;
    prefijoGrado: string | null;
    gradoAcademico: string | null;
    condicion: string;
    estado: 'ACTIVO' | 'INACTIVO' | 'CESANTE';
    departamentoAcademico: { id: number; nombre: string };
    escuelaProfesional: { id: number; nombre: string; siglasDocumento: string };
  } | null;
}

interface DocenteComboboxProps {
  value: string;
  onChange: (docenteId: string) => void;
  docentes: DocenteComboboxItem[];
  excluirIds?: Array<string | null | undefined>;
  escuelaExpedienteId?: number;
  nombreEscuela?: string;
  escuelas?: EscuelaCatalogoLite[];
  departamentos?: DepartamentoCatalogoLite[];
  onDocenteSincronizado?: (docente: DocenteComboboxItem) => void;
  placeholder?: string;
  disabled?: boolean;
}

function mapearApiAComboboxItem(
  resp: PersonaDocenteApiResponse,
): DocenteComboboxItem | null {
  if (!resp.docente) return null;
  return {
    docenteId: resp.docente.id,
    personaId: resp.id,
    nombres: resp.nombres,
    apellidoPaterno: resp.apellidoPaterno,
    apellidoMaterno: resp.apellidoMaterno,
    nombreCompleto: resp.nombreCompleto,
    prefijoGrado: resp.docente.prefijoGrado,
    gradoAcademico: resp.docente.gradoAcademico,
    condicion: resp.docente.condicion,
    correo: resp.correo,
    telefono: resp.telefono,
    estado: resp.docente.estado,
    datosCompletos: esDocenteDatosCompletos({
      prefijoGrado: resp.docente.prefijoGrado,
      gradoAcademico: resp.docente.gradoAcademico,
      correo: resp.correo,
    }),
    departamentoAcademico: resp.docente.departamentoAcademico,
    escuelaProfesional: resp.docente.escuelaProfesional,
  };
}

export function DocenteCombobox({
  value,
  onChange,
  docentes,
  excluirIds = [],
  escuelaExpedienteId,
  nombreEscuela,
  escuelas = [],
  departamentos = [],
  onDocenteSincronizado,
  placeholder = 'Buscar docente por nombre o apellido...',
  disabled = false,
}: DocenteComboboxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  const [abierto, setAbierto] = useState(false);
  const [consulta, setConsulta] = useState('');
  const [soloEscuela, setSoloEscuela] = useState(true);
  const [dropdownPos, setDropdownPos] = useState<{
    top?: number;
    bottom?: number;
    left: number;
    width: number;
    maxHeight: number;
  } | null>(null);

  // Modal A: Agregar nuevo docente
  const [modalCrearAbierto, setModalCrearAbierto] = useState(false);
  const [nuevoNombres, setNuevoNombres] = useState('');
  const [nuevoApellidos, setNuevoApellidos] = useState('');
  const [nuevoGradoUnificado, setNuevoGradoUnificado] = useState('Mg.|Maestría');
  const [nuevoCondicion, setNuevoCondicion] =
    useState<CondicionDocente>('Contratado');
  const [nuevoCorreo, setNuevoCorreo] = useState('');
  const [nuevoTelefono, setNuevoTelefono] = useState('');
  const [nuevoEscuelaId, setNuevoEscuelaId] = useState<number>(0);
  const [nuevoDeptoId, setNuevoDeptoId] = useState<number>(0);
  const [guardandoNuevo, setGuardandoNuevo] = useState(false);

  // Modal B: Completar datos del docente existente
  const [docenteACompletar, setDocenteACompletar] =
    useState<DocenteComboboxItem | null>(null);
  const [compGradoUnificado, setCompGradoUnificado] = useState('');
  const [compCondicion, setCompCondicion] =
    useState<CondicionDocente>('Contratado');
  const [compCorreo, setCompCorreo] = useState('');
  const [compTelefono, setCompTelefono] = useState('');
  const [compEscuelaId, setCompEscuelaId] = useState<number>(0);
  const [compDeptoId, setCompDeptoId] = useState<number>(0);
  const [guardandoCompletar, setGuardandoCompletar] = useState(false);
  const [nombreCopiado, setNombreCopiado] = useState(false);

  const copiarNombreDocente = async (nombre: string) => {
    try {
      await navigator.clipboard.writeText(nombre);
      setNombreCopiado(true);
      toast.success('Nombre copiado al portapapeles.');
      setTimeout(() => setNombreCopiado(false), 2000);
    } catch {
      toast.error('No se pudo copiar automáticamente; selecciona el texto manualmente.');
    }
  };

  const seleccionado = useMemo(
    () => docentes.find((d) => d.docenteId === value) || null,
    [docentes, value],
  );

  const nombreCortoEscuela = (nombreEscuela || 'la escuela').replace(
    /^Escuela Profesional de\s+/i,
    '',
  );

  const deptoNuevoNombre = useMemo(() => {
    const d = departamentos.find((dep) => dep.id === Number(nuevoDeptoId));
    return d?.nombre || '—';
  }, [departamentos, nuevoDeptoId]);

  const gradoBasicoCompletar = useMemo(
    () =>
      obtenerGradoBasicoPorEscuela(
        docenteACompletar?.escuelaProfesional.nombre,
      ),
    [docenteACompletar],
  );

  useEffect(() => {
    const handleClickOutside = (ev: MouseEvent) => {
      const target = ev.target as Node;
      const dentroContainer =
        containerRef.current && containerRef.current.contains(target);
      const dentroDropdown =
        dropdownRef.current && dropdownRef.current.contains(target);
      if (!dentroContainer && !dentroDropdown) {
        setAbierto(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    if (!abierto) return;

    const actualizarPosicion = () => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const margen = 12;
      const espacioAbajo = window.innerHeight - rect.bottom - margen;
      const espacioArriba = rect.top - margen;
      const abrirArriba = espacioAbajo < 280 && espacioArriba > espacioAbajo;

      if (abrirArriba) {
        setDropdownPos({
          bottom: window.innerHeight - rect.top + 6,
          left: rect.left,
          width: rect.width,
          maxHeight: Math.min(380, Math.max(200, espacioArriba - 6)),
        });
      } else {
        setDropdownPos({
          top: rect.bottom + 6,
          left: rect.left,
          width: rect.width,
          maxHeight: Math.min(380, Math.max(200, espacioAbajo - 6)),
        });
      }
    };

    const rafId = window.requestAnimationFrame(actualizarPosicion);
    window.addEventListener('resize', actualizarPosicion);
    window.addEventListener('scroll', actualizarPosicion, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', actualizarPosicion);
      window.removeEventListener('scroll', actualizarPosicion, true);
    };
  }, [abierto]);

  const opcionesFiltradas = useMemo(() => {
    const excluidos = new Set(excluirIds.filter(Boolean));
    const q = consulta.trim();
    const filtrados = docentes.filter((d) => {
      if (excluidos.has(d.docenteId) && d.docenteId !== value) return false;
      if (
        !q &&
        soloEscuela &&
        escuelaExpedienteId &&
        d.escuelaProfesional.id !== escuelaExpedienteId
      ) {
        return false;
      }
      if (!q) return true;
      const textoObjetivo = [
        d.prefijoGrado || '',
        d.nombreCompleto,
        d.correo || '',
        d.escuelaProfesional.nombre,
        d.gradoAcademico || '',
        d.condicion,
      ].join(' ');
      return coincideBusquedaTokens(textoObjetivo, q);
    });

    filtrados.sort((a, b) => {
      const aMismaEsc =
        escuelaExpedienteId && a.escuelaProfesional.id === escuelaExpedienteId
          ? 0
          : 1;
      const bMismaEsc =
        escuelaExpedienteId && b.escuelaProfesional.id === escuelaExpedienteId
          ? 0
          : 1;
      if (!q && aMismaEsc !== bMismaEsc) return aMismaEsc - bMismaEsc;

      const pa = PRIORIDAD_CONDICION[a.condicion] ?? 9;
      const pb = PRIORIDAD_CONDICION[b.condicion] ?? 9;
      if (pa !== pb) return pa - pb;

      const ga = prioridadGradoAcademico(a.gradoAcademico, a.prefijoGrado);
      const gb = prioridadGradoAcademico(b.gradoAcademico, b.prefijoGrado);
      if (ga !== gb) return ga - gb;

      if (q && aMismaEsc !== bMismaEsc) return aMismaEsc - bMismaEsc;

      return a.nombreCompleto.localeCompare(b.nombreCompleto, 'es');
    });

    return filtrados;
  }, [docentes, excluirIds, value, consulta, soloEscuela, escuelaExpedienteId]);

  const abrirModalCrear = () => {
    setAbierto(false);
    const partes = consulta.trim().split(/\s+/).filter(Boolean);
    setNuevoNombres(partes[0] || '');
    setNuevoApellidos(partes.slice(1).join(' ') || '');
    setNuevoGradoUnificado('Mg.|Maestría');
    setNuevoCondicion('Contratado');
    setNuevoCorreo('');
    setNuevoTelefono('');
    const escDef =
      escuelas.find((e) => e.id === escuelaExpedienteId) || escuelas[0];
    setNuevoEscuelaId(escDef?.id || 0);
    setNuevoDeptoId(
      escDef?.departamentoDefectoId || departamentos[0]?.id || 0,
    );
    setModalCrearAbierto(true);
  };

  const abrirModalCompletar = (doc: DocenteComboboxItem) => {
    setAbierto(false);
    setDocenteACompletar(doc);
    setCompGradoUnificado(
      obtenerClaveGradoUnificado(doc.prefijoGrado, doc.gradoAcademico),
    );
    setCompCondicion(
      (CONDICIONES_DOCENTE.includes(doc.condicion as CondicionDocente)
        ? doc.condicion
        : 'Contratado') as CondicionDocente,
    );
    setCompCorreo(doc.correo || '');
    setCompTelefono(doc.telefono || '');
    setCompEscuelaId(doc.escuelaProfesional.id);
    setCompDeptoId(doc.departamentoAcademico.id);
  };

  const handleSeleccionarOpcion = (doc: DocenteComboboxItem) => {
    if (!esDocenteDatosCompletos(doc)) {
      abrirModalCompletar(doc);
      return;
    }
    onChange(doc.docenteId);
    setConsulta('');
    setAbierto(false);
  };

  const handleGuardarNuevoDocente = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    const apellidosSeparados = dividirApellidos(nuevoApellidos);
    if (!nuevoNombres.trim() || !apellidosSeparados) {
      toast.error(
        'Ingrese nombres y ambos apellidos (paterno y materno) del docente.',
      );
      return;
    }
    if (!nuevoEscuelaId || !nuevoDeptoId) {
      toast.error('Seleccione la Escuela Profesional.');
      return;
    }
    const gradoResuelto = resolverGradoUnificado(nuevoGradoUnificado);
    if (!gradoResuelto) {
      toast.error('Seleccione el grado o título académico del docente.');
      return;
    }
    const correoLimpio = nuevoCorreo.trim().toLowerCase();
    if (!esCorreoInstitucionalUac(correoLimpio)) {
      toast.error(
        'El correo institucional debe pertenecer al dominio @uandina.edu.pe.',
      );
      return;
    }

    setGuardandoNuevo(true);
    try {
      const resp = await apiFetch<PersonaDocenteApiResponse>(
        '/personas/docentes',
        {
          servicio: 'titulacion',
          method: 'POST',
          body: JSON.stringify({
            nombres: nuevoNombres.trim(),
            apellidoPaterno: apellidosSeparados.apellidoPaterno,
            apellidoMaterno: apellidosSeparados.apellidoMaterno,
            prefijoGrado: gradoResuelto.prefijoGrado,
            gradoAcademico: gradoResuelto.gradoAcademico,
            condicion: nuevoCondicion,
            correo: correoLimpio,
            ...(nuevoTelefono.trim() ? { telefono: nuevoTelefono.trim() } : {}),
            departamentoAcademicoId: Number(nuevoDeptoId),
            escuelaProfesionalId: Number(nuevoEscuelaId),
          }),
        },
      );

      const nuevoItem = mapearApiAComboboxItem(resp);
      if (nuevoItem) {
        onDocenteSincronizado?.(nuevoItem);
        onChange(nuevoItem.docenteId);
      }
      toast.success(
        `Docente registrado y seleccionado: ${formatearNombreConPrefijo(resp.docente?.prefijoGrado, resp.nombreCompleto)}`,
      );
      setModalCrearAbierto(false);
      setConsulta('');
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudo registrar el nuevo docente.');
    } finally {
      setGuardandoNuevo(false);
    }
  };

  const handleGuardarCompletar = async (e: FormEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (!docenteACompletar) return;

    const gradoResuelto = resolverGradoUnificado(compGradoUnificado);
    if (!gradoResuelto) {
      toast.error('Seleccione el grado o título académico del docente.');
      return;
    }
    const correoLimpio = compCorreo.trim().toLowerCase();
    if (!esCorreoInstitucionalUac(correoLimpio)) {
      toast.error(
        'Ingrese un correo institucional válido con dominio @uandina.edu.pe.',
      );
      return;
    }

    setGuardandoCompletar(true);
    try {
      const resp = await apiFetch<PersonaDocenteApiResponse>(
        `/personas/${docenteACompletar.personaId}`,
        {
          servicio: 'titulacion',
          method: 'PATCH',
          body: JSON.stringify({
            prefijoGrado: gradoResuelto.prefijoGrado,
            gradoAcademico: gradoResuelto.gradoAcademico,
            condicion: compCondicion,
            correo: correoLimpio,
            telefono: compTelefono.trim() || null,
            ...(compEscuelaId ? { escuelaProfesionalId: Number(compEscuelaId) } : {}),
            ...(compDeptoId ? { departamentoAcademicoId: Number(compDeptoId) } : {}),
          }),
        },
      );

      const actualizadoItem = mapearApiAComboboxItem(resp);
      if (actualizadoItem) {
        onDocenteSincronizado?.(actualizadoItem);
        onChange(actualizadoItem.docenteId);
      }
      toast.success(
        `Datos completados y docente seleccionado: ${formatearNombreConPrefijo(resp.docente?.prefijoGrado, resp.nombreCompleto)}`,
      );
      setDocenteACompletar(null);
      setConsulta('');
    } catch (err) {
      if (err instanceof ApiError) toast.error(err.message);
      else toast.error('No se pudieron actualizar los datos del docente.');
    } finally {
      setGuardandoCompletar(false);
    }
  };

  const faltantesSeleccionado = seleccionado
    ? camposFaltantesDocente(seleccionado)
    : [];

  const gradoPreviewNuevo = resolverGradoUnificado(nuevoGradoUnificado);
  const gradoPreviewComp = resolverGradoUnificado(compGradoUnificado);

  return (
    <div ref={containerRef} className="relative space-y-1.5">
      {/* Campo principal del Combobox */}
      {seleccionado && !abierto ? (
        <div
          className={`rounded-xl border px-3 py-2.5 bg-white transition-colors ${
            faltantesSeleccionado.length > 0
              ? 'border-[#2880C5]/70 bg-[#F4F9FD]'
              : 'border-gray-300 hover:border-[#2880C5]'
          }`}
        >
          <div className="flex items-start justify-between gap-2">
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setAbierto(true);
                setTimeout(() => inputRef.current?.focus(), 0);
              }}
              className="text-left flex-1 min-w-0"
            >
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-sm font-semibold text-gray-900 uppercase">
                  {formatearNombreConPrefijo(
                    seleccionado.prefijoGrado,
                    seleccionado.nombreCompleto,
                  )}
                </span>
                <span
                  className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold ${claseBadgeCondicion(seleccionado.condicion)}`}
                >
                  {seleccionado.condicion}
                </span>
              </div>
              <p className="text-xs text-gray-500 mt-0.5 truncate">
                {seleccionado.escuelaProfesional.nombre.replace(
                  /^Escuela Profesional de\s+/i,
                  '',
                )}
                {seleccionado.gradoAcademico
                  ? ` · ${seleccionado.gradoAcademico}`
                  : ''}
                {seleccionado.correo ? ` · ${seleccionado.correo}` : ''}
              </p>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                disabled={disabled}
                onClick={() => {
                  onChange('');
                  setConsulta('');
                  setAbierto(true);
                  setTimeout(() => inputRef.current?.focus(), 0);
                }}
                title="Cambiar docente"
                className="p-1 rounded-lg text-gray-400 hover:text-gray-700 hover:bg-gray-100 transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {faltantesSeleccionado.length > 0 && (
            <div className="mt-2 pt-2 border-t border-[#C2DDF2] flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-medium text-[#123C6A]">
                <AlertCircle className="w-3.5 h-3.5 shrink-0 text-[#2880C5]" />
                <span>Pendiente: {faltantesSeleccionado.join(', ')}</span>
              </span>
              <button
                type="button"
                onClick={() => abrirModalCompletar(seleccionado)}
                className="px-2.5 py-1 rounded-lg bg-[#2880C5] text-white text-[11px] font-semibold hover:bg-[#1E73BE] transition-colors shrink-0"
              >
                Completar datos
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="relative">
          <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            disabled={disabled}
            value={consulta}
            onFocus={() => setAbierto(true)}
            onChange={(e) => {
              setConsulta(e.target.value);
              setAbierto(true);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Escape') {
                setAbierto(false);
              }
            }}
            placeholder={
              seleccionado
                ? formatearNombreConPrefijo(
                    seleccionado.prefijoGrado,
                    seleccionado.nombreCompleto,
                  )
                : placeholder
            }
            className="w-full rounded-xl border border-gray-300 bg-white pl-9 pr-9 py-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 transition-colors"
          />
          <button
            type="button"
            disabled={disabled}
            onClick={() => setAbierto((prev) => !prev)}
            tabIndex={-1}
            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700"
            aria-label="Desplegar lista de docentes"
          >
            <ChevronDown
              className={`w-4 h-4 transition-transform ${abierto ? 'rotate-180' : ''}`}
            />
          </button>
        </div>
      )}

      {/* Desplegable de resultados (Portal fuera del overflow del modal) */}
      {abierto &&
        dropdownPos &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            ref={dropdownRef}
            style={{
              position: 'fixed',
              top: dropdownPos.top,
              bottom: dropdownPos.bottom,
              left: dropdownPos.left,
              width: dropdownPos.width,
              maxHeight: dropdownPos.maxHeight,
            }}
            className="z-[70] rounded-2xl border border-gray-200 bg-white shadow-2xl overflow-hidden flex flex-col"
          >
            <div className="px-3 py-2 bg-gray-50 border-b border-gray-100 flex items-center justify-between gap-2 text-[11px] shrink-0">
              <span className="text-gray-500 font-medium">
                {consulta.trim()
                  ? `${opcionesFiltradas.length} coincidencia(s) en toda la Facultad`
                  : soloEscuela && escuelaExpedienteId
                    ? `${opcionesFiltradas.length} docente(s) de ${nombreCortoEscuela}`
                    : `${opcionesFiltradas.length} docente(s) activos`}
              </span>
              {!consulta.trim() && escuelaExpedienteId ? (
                <button
                  type="button"
                  onClick={() => setSoloEscuela((prev) => !prev)}
                  className="font-semibold text-[#123C6A] hover:underline"
                >
                  {soloEscuela
                    ? 'Ver toda la Facultad'
                    : `Solo ${nombreCortoEscuela}`}
                </button>
              ) : null}
            </div>

            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-gray-100">
            {opcionesFiltradas.length === 0 ? (
              <div className="px-4 py-6 text-center space-y-2">
                <p className="text-xs font-medium text-gray-500">
                  No se encontraron docentes para &ldquo;{consulta.trim()}&rdquo;.
                </p>
                <p className="text-[11px] text-gray-400">
                  Puedes registrar un nuevo docente sin perder tu avance.
                </p>
              </div>
            ) : (
              opcionesFiltradas.slice(0, 80).map((doc) => {
                const completo = esDocenteDatosCompletos(doc);
                const faltantes = completo ? [] : camposFaltantesDocente(doc);
                const esJp = doc.condicion === 'Jefe de práctica';
                const estaSeleccionado = doc.docenteId === value;
                const escCorta = doc.escuelaProfesional.nombre.replace(
                  /^Escuela Profesional de\s+/i,
                  '',
                );
                return (
                  <button
                    key={doc.docenteId}
                    type="button"
                    onClick={() => handleSeleccionarOpcion(doc)}
                    className={`w-full text-left px-3.5 py-2.5 flex items-start justify-between gap-2 transition-colors ${
                      estaSeleccionado
                        ? 'bg-[#EAF3FB]'
                        : esJp
                          ? 'bg-slate-50/60 hover:bg-slate-100/80'
                          : 'bg-white hover:bg-[#F4F9FD]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`text-xs font-semibold uppercase ${
                            esJp ? 'text-slate-600' : 'text-gray-900'
                          }`}
                        >
                          {formatearNombreConPrefijo(
                            doc.prefijoGrado,
                            doc.nombreCompleto,
                          )}
                        </span>
                        {estaSeleccionado && (
                          <Check className="w-3.5 h-3.5 text-[#2880C5] shrink-0" />
                        )}
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[11px] font-medium text-[#123C6A]">
                          {escCorta}
                        </span>
                        <span
                          className={`inline-flex items-center px-1.5 py-0.5 rounded-full text-[10px] font-semibold ${claseBadgeCondicion(doc.condicion)}`}
                        >
                          {doc.condicion}
                        </span>
                        {doc.gradoAcademico && (
                          <span className="text-[10px] text-slate-500">
                            {doc.gradoAcademico}
                          </span>
                        )}
                        {!completo && (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-slate-100 border border-slate-200 text-slate-500 text-[10px] font-medium"
                            title={`Pendiente: ${faltantes.join(', ')}`}
                          >
                            <span className="w-1.5 h-1.5 rounded-full bg-slate-400 shrink-0" />
                            <span>Datos incompletos</span>
                          </span>
                        )}
                      </div>
                    </div>
                  </button>
                );
              })
            )}
            {opcionesFiltradas.length > 80 && (
              <div className="px-3 py-2 text-center text-[11px] text-gray-400 bg-gray-50">
                Mostrando 80 de {opcionesFiltradas.length} resultados. Escribe más letras para acotar.
              </div>
            )}
          </div>

          {escuelas.length > 0 && departamentos.length > 0 && (
            <div className="p-2 border-t border-gray-100 bg-gray-50/80 shrink-0">
              <button
                type="button"
                onClick={abrirModalCrear}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#EAF3FB] border border-[#C2DDF2] px-3 py-2 text-xs font-bold text-[#123C6A] hover:bg-[#D9E9F7] transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Agregar nuevo docente</span>
              </button>
            </div>
          )}
          </div>,
          document.body,
        )}

      {/* =================================================================== */}
      {/* MODAL A — AGREGAR NUEVO DOCENTE (Portal fuera del <form> padre)     */}
      {/* =================================================================== */}
      {modalCrearAbierto &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-xl w-full shadow-2xl border border-gray-200 overflow-hidden my-6">
              <FranjaTahuantinsuyo />
              <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#EAF3FB] border border-[#C2DDF2] rounded-xl flex items-center justify-center shrink-0">
                    <UserPlus className="w-5 h-5 text-[#123C6A]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#123C6A]">
                      Agregar nuevo docente
                    </h3>
                    <p className="text-xs text-gray-500">
                      Al guardar quedará seleccionado automáticamente en esta resolución.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setModalCrearAbierto(false)}
                  className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleGuardarNuevoDocente}
                className="p-6 space-y-4 text-xs max-h-[82vh] overflow-y-auto"
              >
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Nombres *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={nuevoNombres}
                      onChange={(e) => setNuevoNombres(e.target.value)}
                      placeholder="Ej. Yanet"
                      className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Apellidos (paterno y materno) *
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={200}
                      value={nuevoApellidos}
                      onChange={(e) => setNuevoApellidos(e.target.value)}
                      placeholder="Ej. Castro Vargas"
                      className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Grado / Título académico *
                    </label>
                    <select
                      required
                      value={nuevoGradoUnificado}
                      onChange={(e) => setNuevoGradoUnificado(e.target.value)}
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm font-medium text-[#123C6A]"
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
                    {gradoPreviewNuevo && (
                      <p className="mt-1 text-[11px] text-gray-500">
                        En resoluciones:{' '}
                        <b className="text-[#123C6A]">
                          {gradoPreviewNuevo.prefijoGrado}{' '}
                          {[nuevoNombres, nuevoApellidos]
                            .filter(Boolean)
                            .join(' ') || 'Docente'}
                        </b>
                      </p>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Condición *
                    </label>
                    <select
                      required
                      value={nuevoCondicion}
                      onChange={(e) =>
                        setNuevoCondicion(e.target.value as CondicionDocente)
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm"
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
                      Correo institucional (@uandina.edu.pe) *
                    </label>
                    <input
                      type="email"
                      required
                      maxLength={150}
                      value={nuevoCorreo}
                      onChange={(e) => setNuevoCorreo(e.target.value)}
                      placeholder="docente@uandina.edu.pe"
                      className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm font-mono lowercase focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Teléfono (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={nuevoTelefono}
                      onChange={(e) => setNuevoTelefono(e.target.value)}
                      placeholder="984123456"
                      className="w-full rounded-xl border border-gray-300 px-3 py-2.5 text-sm focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Escuela profesional *
                    </label>
                    <select
                      required
                      value={nuevoEscuelaId}
                      onChange={(e) => {
                        const idEsc = Number(e.target.value);
                        setNuevoEscuelaId(idEsc);
                        const escObj = escuelas.find((esc) => esc.id === idEsc);
                        if (escObj) {
                          setNuevoDeptoId(escObj.departamentoDefectoId);
                        }
                      }}
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm"
                    >
                      {escuelas.map((esc) => (
                        <option key={esc.id} value={esc.id}>
                          {esc.nombre}
                        </option>
                      ))}
                    </select>
                  </div>
                  <p className="px-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-600">
                    Departamento académico asignado automáticamente:{' '}
                    <b className="text-[#123C6A]">{deptoNuevoNombre}</b>
                  </p>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setModalCrearAbierto(false)}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoNuevo}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2880C5] text-white text-xs font-semibold shadow-sm hover:bg-[#1E73BE] disabled:opacity-60"
                  >
                    {guardandoNuevo ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Guardando...</span>
                      </>
                    ) : (
                      <span>Guardar y seleccionar</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}

      {/* =================================================================== */}
      {/* MODAL B — COMPLETAR DATOS DEL DOCENTE (Portal fuera del <form> padre)*/}
      {/* =================================================================== */}
      {docenteACompletar &&
        typeof document !== 'undefined' &&
        createPortal(
          <div className="fixed inset-0 z-50 bg-slate-900/45 backdrop-blur-[2px] flex items-center justify-center p-4 overflow-y-auto">
            <div className="bg-white rounded-2xl max-w-lg w-full shadow-2xl border border-gray-200 overflow-hidden my-6">
              <FranjaTahuantinsuyo />
              <div className="px-6 pt-5 pb-4 border-b border-gray-100 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-[#EAF3FB] border border-[#C2DDF2] rounded-xl flex items-center justify-center shrink-0">
                    <GraduationCap className="w-5 h-5 text-[#123C6A]" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-[#123C6A]">
                      Completar datos del docente
                    </h3>
                    <p className="text-xs text-gray-500">
                      Necesarios para emitir la resolución y enviar notificaciones.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setDocenteACompletar(null)}
                  className="p-1.5 rounded-xl text-gray-400 hover:text-gray-700 hover:bg-gray-100"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <form
                onSubmit={handleGuardarCompletar}
                className="p-6 space-y-4 text-xs max-h-[82vh] overflow-y-auto"
              >
                <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-[#123C6A] uppercase select-all">
                      {docenteACompletar.nombreCompleto}
                    </p>
                    <button
                      type="button"
                      onClick={() =>
                        void copiarNombreDocente(docenteACompletar.nombreCompleto)
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-[#C2DDF2] bg-[#EAF3FB] text-[#123C6A] text-[11px] font-semibold hover:bg-[#D9E9F7] transition-colors shrink-0"
                      title="Copiar nombre completo para buscar correo"
                    >
                      {nombreCopiado ? (
                        <>
                          <Check className="w-3 h-3 text-emerald-600" />
                          <span>Copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copiar nombre</span>
                        </>
                      )}
                    </button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-gray-600">
                    <span>{docenteACompletar.escuelaProfesional.nombre}</span>
                    <span>·</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${claseBadgeCondicion(docenteACompletar.condicion)}`}
                    >
                      {docenteACompletar.condicion}
                    </span>
                  </div>
                  <p className="text-[11px] text-[#123C6A] font-medium pt-1 flex items-center gap-1">
                    <Sparkles className="w-3.5 h-3.5 shrink-0 text-[#2880C5]" />
                    <span>
                      Campos requeridos por completar:{' '}
                      {camposFaltantesDocente(docenteACompletar).join(', ')}.
                    </span>
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Grado / Título académico *
                  </label>
                  <select
                    required
                    value={compGradoUnificado}
                    onChange={(e) => setCompGradoUnificado(e.target.value)}
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm font-medium text-[#123C6A] bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 ${
                      !compGradoUnificado
                        ? 'border-[#2880C5] bg-[#F4F9FD] ring-1 ring-[#2880C5]/20'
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
                  {!compGradoUnificado && gradoBasicoCompletar && (
                    <button
                      type="button"
                      onClick={() =>
                        setCompGradoUnificado(gradoBasicoCompletar.clave)
                      }
                      className="mt-1.5 text-[11px] font-semibold text-[#2880C5] hover:underline"
                    >
                      Usar título básico de la escuela:{' '}
                      {gradoBasicoCompletar.etiqueta}
                    </button>
                  )}
                  {gradoPreviewComp && (
                    <p className="mt-1 text-[11px] text-gray-500">
                      En resoluciones aparecerá como:{' '}
                      <b className="text-[#123C6A]">
                        {gradoPreviewComp.prefijoGrado}{' '}
                        {docenteACompletar.nombreCompleto}
                      </b>
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                    Correo institucional (@uandina.edu.pe) *
                  </label>
                  <input
                    type="email"
                    required
                    maxLength={150}
                    value={compCorreo}
                    onChange={(e) => setCompCorreo(e.target.value)}
                    placeholder="docente@uandina.edu.pe"
                    className={`w-full rounded-xl border px-3 py-2.5 text-sm font-mono lowercase bg-white focus:border-[#0B2B5A] focus:outline-none focus:ring-2 focus:ring-[#0B2B5A]/20 ${
                      !compCorreo.trim()
                        ? 'border-[#2880C5] bg-[#F4F9FD] ring-1 ring-[#2880C5]/20'
                        : 'border-gray-300'
                    }`}
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Condición
                    </label>
                    <select
                      value={compCondicion}
                      onChange={(e) =>
                        setCompCondicion(e.target.value as CondicionDocente)
                      }
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm"
                    >
                      {CONDICIONES_DOCENTE.map((c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 mb-1.5">
                      Teléfono (opcional)
                    </label>
                    <input
                      type="text"
                      maxLength={30}
                      value={compTelefono}
                      onChange={(e) => setCompTelefono(e.target.value)}
                      placeholder="984123456"
                      className="w-full rounded-xl border border-gray-300 bg-white px-3 py-2.5 text-sm"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-3 pt-4 border-t border-gray-100">
                  <button
                    type="button"
                    onClick={() => setDocenteACompletar(null)}
                    className="px-4 py-2.5 rounded-xl border border-gray-200 bg-white text-xs font-semibold text-gray-600 hover:bg-gray-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoCompletar}
                    className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#2880C5] text-white text-xs font-semibold shadow-sm hover:bg-[#1E73BE] disabled:opacity-60"
                  >
                    {guardandoCompletar ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Actualizando...</span>
                      </>
                    ) : (
                      <span>Guardar y seleccionar</span>
                    )}
                  </button>
                </div>
              </form>
            </div>
          </div>,
          document.body,
        )}
    </div>
  );
}
