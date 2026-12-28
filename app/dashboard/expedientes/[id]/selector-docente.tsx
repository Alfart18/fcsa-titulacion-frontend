'use client';

import React from 'react';
import {
  DepartamentoCatalogoLite,
  DocenteCombobox,
  DocenteComboboxItem,
  EscuelaCatalogoLite,
} from '@/components/DocenteCombobox';

export interface DocenteSelectorOption extends DocenteComboboxItem {
  nombreParaResolucion: string;
  nivelPrioridad: 1 | 2 | 3;
}

interface SelectorDocenteProps {
  value: string;
  onChange: (docenteId: string) => void;
  docentes: DocenteSelectorOption[];
  excluirIds?: Array<string | null | undefined>;
  escuelaExpedienteId?: number;
  nombreEscuela?: string;
  escuelas?: EscuelaCatalogoLite[];
  departamentos?: DepartamentoCatalogoLite[];
  onDocenteSincronizado?: (docente: DocenteComboboxItem) => void;
  placeholder?: string;
}

export function SelectorDocente({
  value,
  onChange,
  docentes,
  excluirIds = [],
  escuelaExpedienteId,
  nombreEscuela,
  escuelas = [],
  departamentos = [],
  onDocenteSincronizado,
  placeholder,
}: SelectorDocenteProps) {
  return (
    <DocenteCombobox
      value={value}
      onChange={onChange}
      docentes={docentes}
      excluirIds={excluirIds}
      escuelaExpedienteId={escuelaExpedienteId}
      nombreEscuela={nombreEscuela}
      escuelas={escuelas}
      departamentos={departamentos}
      onDocenteSincronizado={onDocenteSincronizado}
      placeholder={placeholder}
    />
  );
}
