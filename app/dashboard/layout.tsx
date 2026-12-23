// Archivo: app/dashboard/layout.tsx
'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import { usePathname, useRouter } from 'next/navigation';
import {
  FolderKanban,
  FileSignature,
  Send,
  Users,
  GraduationCap,
  ShieldAlert,
  LayoutDashboard,
  LogOut,
  Menu,
  X,
  BookOpen,
  BarChart3,
  FileText,
  Settings,
  UserSquare2,
} from 'lucide-react';
import { toast } from 'sonner';
import {
  apiFetch,
  cerrarSesion,
  obtenerUsuarioSesion,
  RolUsuario,
  UsuarioSesion,
} from '@/lib/api';
import { SidebarContext } from './sidebar-context';
import { FranjaTahuantinsuyo, OverlayEsperaGlobal } from '@/components/uac-ui';

interface ItemNavegacion {
  nombre: string;
  href: string;
  icono: React.ElementType;
  rolesPermitidos: RolUsuario[];
  seccion: 'OPERATIVO' | 'ADMIN';
}

const TODOS_LOS_ROLES: RolUsuario[] = [
  'ADMIN',
  'DECANO',
  'SECRETARIA_ACADEMICA',
  'ADMINISTRATIVO',
];

const ROLES_FIRMAS_Y_INICIO: RolUsuario[] = [
  'ADMIN',
  'DECANO',
  'SECRETARIA_ACADEMICA',
  'SECRETARIA_ADMINISTRATIVA',
  'ADMINISTRATIVO',
];

const MENU_ITEMS: ItemNavegacion[] = [
  { nombre: 'Inicio', href: '/dashboard', icono: LayoutDashboard, rolesPermitidos: ROLES_FIRMAS_Y_INICIO, seccion: 'OPERATIVO' },
  { nombre: 'Expedientes', href: '/dashboard/expedientes', icono: FolderKanban, rolesPermitidos: TODOS_LOS_ROLES, seccion: 'OPERATIVO' },
  { nombre: 'Firmas', href: '/dashboard/firmas', icono: FileSignature, rolesPermitidos: ROLES_FIRMAS_Y_INICIO, seccion: 'OPERATIVO' },
  { nombre: 'Envíos', href: '/dashboard/envios', icono: Send, rolesPermitidos: TODOS_LOS_ROLES, seccion: 'OPERATIVO' },
  { nombre: 'Libros Oficiales', href: '/dashboard/libros', icono: BookOpen, rolesPermitidos: ROLES_FIRMAS_Y_INICIO, seccion: 'OPERATIVO' },
  { nombre: 'Docentes', href: '/dashboard/docentes', icono: GraduationCap, rolesPermitidos: TODOS_LOS_ROLES, seccion: 'OPERATIVO' },
  { nombre: 'Estudiantes', href: '/dashboard/estudiantes', icono: UserSquare2, rolesPermitidos: TODOS_LOS_ROLES, seccion: 'OPERATIVO' },
  { nombre: 'Plantillas', href: '/dashboard/plantillas', icono: FileText, rolesPermitidos: TODOS_LOS_ROLES, seccion: 'OPERATIVO' },
  { nombre: 'Reportes', href: '/dashboard/reportes', icono: BarChart3, rolesPermitidos: ['ADMIN', 'DECANO'], seccion: 'ADMIN' },
  { nombre: 'Configuración', href: '/dashboard/configuracion', icono: Settings, rolesPermitidos: TODOS_LOS_ROLES, seccion: 'ADMIN' },
  { nombre: 'Auditoría', href: '/dashboard/auditoria', icono: ShieldAlert, rolesPermitidos: ['ADMIN', 'DECANO', 'SECRETARIA_ACADEMICA'], seccion: 'ADMIN' },
  { nombre: 'Usuarios', href: '/dashboard/usuarios', icono: Users, rolesPermitidos: ['ADMIN', 'DECANO'], seccion: 'ADMIN' },
];

function DashboardLayoutContent({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();

  const [usuario, setUsuario] = useState<UsuarioSesion | null>(null);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [sidebarAbierto, setSidebarAbierto] = useState(true);

  useEffect(() => {
    const sesionLocal = obtenerUsuarioSesion();
    if (!sesionLocal) {
      router.replace('/login');
      return;
    }
    let cancelado = false;
    setTimeout(() => {
      if (!cancelado) setUsuario(sesionLocal);
    }, 0);

    // Verifica en vivo contra identidad-service que la cuenta siga ACTIVA y sincroniza el rol real
    void apiFetch<{ id?: string; sub?: string; rol: RolUsuario; iniciales?: string }>('/auth/me', {
      servicio: 'identidad',
    })
      .then((perfilServidor) => {
        if (cancelado || !perfilServidor?.rol) return;
        if (
          perfilServidor.rol !== sesionLocal.rol ||
          (perfilServidor.iniciales && perfilServidor.iniciales !== sesionLocal.iniciales)
        ) {
          const actualizado: UsuarioSesion = {
            ...sesionLocal,
            rol: perfilServidor.rol,
            iniciales: perfilServidor.iniciales || sesionLocal.iniciales,
          };
          localStorage.setItem('usuario', JSON.stringify(actualizado));
          setUsuario(actualizado);
        }
      })
      .catch(() => {
        // Si es 401 (cuenta desactivada o token revocado), apiFetch cierra sesión y redirige a /login
      });

    return () => {
      cancelado = true;
    };
  }, [router]);

  const handleCerrarSesion = () => {
    cerrarSesion();
    toast.info('Sesión cerrada.');
    router.replace('/login');
  };

  const toggleSidebar = () => setSidebarAbierto(!sidebarAbierto);

  if (!usuario) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
        <div className="text-sm text-gray-500">Cargando...</div>
      </div>
    );
  }

  const itemsOperativos = MENU_ITEMS.filter(
    (item) => item.seccion === 'OPERATIVO' && item.rolesPermitidos.includes(usuario.rol),
  );
  const itemsAdmin = MENU_ITEMS.filter(
    (item) => item.seccion === 'ADMIN' && item.rolesPermitidos.includes(usuario.rol),
  );

  const formatearEtiquetaRol = (rol: RolUsuario) => {
    if (rol === 'ADMIN') return 'Administrador';
    if (rol === 'DECANO') return 'Decano';
    if (rol === 'SECRETARIA_ACADEMICA') return 'Secretaría Académica';
    if (rol === 'SECRETARIA_ADMINISTRATIVA') return 'Secretaría Administrativa';
    return 'Administrativo';
  };

  const obtenerNombreLimpio = (nombreCrudo: string) => {
    const nombre = nombreCrudo.replace(/^(Ing\.|Dr\.|Dra\.|Mg\.|Lic\.|Mtro\.|Mtra\.)\s+/i, '');
    const partes = nombre.split(' ');
    if (partes.length > 3) {
      return `${partes[0]} ${partes.slice(2).join(' ')}`;
    }
    return nombre;
  };

  const nombreMostrar = obtenerNombreLimpio(usuario.nombresCompletos);

  return (
    <SidebarContext.Provider value={{ sidebarAbierto, toggleSidebar }}>
      <div className="h-screen bg-[#F8FAFC] flex flex-col font-sans overflow-hidden">
        {/* Franja superior de los 7 colores del arcoíris / Tahuantinsuyo (UAC) */}
        <FranjaTahuantinsuyo altura="h-1" />
        <OverlayEsperaGlobal />

        <div className="flex-1 flex min-h-0 overflow-hidden relative">
          {/* Backdrop móvil para cerrar menú lateral */}
          {menuMovilAbierto && (
            <div
              onClick={() => setMenuMovilAbierto(false)}
              className="fixed inset-0 top-1 z-30 bg-slate-900/40 backdrop-blur-[1px] lg:hidden"
              aria-hidden="true"
            />
          )}

          {/* BARRA LATERAL */}
          <aside
            className={`fixed top-1 bottom-0 left-0 z-40 bg-white border-r border-gray-200 flex flex-col justify-between transition-all duration-300 ease-in-out
              ${menuMovilAbierto ? 'translate-x-0 w-64' : '-translate-x-full w-64'}
              ${sidebarAbierto ? 'lg:static lg:translate-x-0 lg:w-64' : 'lg:w-0 lg:opacity-0 lg:overflow-hidden lg:border-none'}
            `}
          >
            <div className="flex flex-col h-full min-w-[256px]">
              {/* Cabecera del Sidebar con Logo Amplio */}
              <div className="px-5 pt-6 pb-5 flex flex-col items-center text-center border-b border-gray-100 relative">
              <div className="relative w-24 h-24 mb-2.5 shrink-0">
                <Image
                  src="/logo-fcsa.png"
                  alt="Logo Facultad de Ciencias de la Salud - UAC"
                  fill
                  sizes="96px"
                  className="object-contain"
                  priority
                />
              </div>
              <p className="text-xs font-bold text-[#123C6A] leading-snug">
                Facultad de Ciencias de la Salud
              </p>
              <p className="text-[11px] text-gray-500 mt-0.5">
                Universidad Andina del Cusco
              </p>

              <button
                type="button"
                onClick={() => setMenuMovilAbierto(false)}
                className="lg:hidden absolute top-4 right-4 text-gray-500 hover:text-gray-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Navegación */}
            <nav className="flex-1 px-3 py-4 space-y-0.5 overflow-y-auto custom-scrollbar">
              <p className="px-3 pb-1.5 text-[11px] font-medium text-gray-400">
                Trámites
              </p>
              {itemsOperativos.map((item) => {
                const Icono = item.icono;
                const activo =
                  item.href === '/dashboard'
                    ? pathname === '/dashboard'
                    : pathname.startsWith(item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMenuMovilAbierto(false)}
                    className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] transition-colors ${
                      activo
                        ? 'bg-[#EAF3FB] text-[#0B2B5A] font-semibold'
                        : 'text-gray-600 font-medium hover:bg-gray-100/80 hover:text-[#0B2B5A]'
                    }`}
                  >
                    <Icono
                      className={`w-4 h-4 shrink-0 ${
                        activo ? 'text-[#2880C5]' : 'text-gray-400'
                      }`}
                    />
                    <span>{item.nombre}</span>
                  </Link>
                );
              })}

              {itemsAdmin.length > 0 && (
                <div className="pt-4 mt-4 border-t border-gray-100 space-y-0.5">
                  <p className="px-3 pb-1.5 text-[11px] font-medium text-gray-400">
                    Administración
                  </p>
                  {itemsAdmin.map((item) => {
                    const Icono = item.icono;
                    const activo = pathname.startsWith(item.href);
                    return (
                      <Link
                        key={item.href}
                        href={item.href}
                        onClick={() => setMenuMovilAbierto(false)}
                        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-[13px] transition-colors ${
                          activo
                            ? 'bg-[#EAF3FB] text-[#0B2B5A] font-semibold'
                            : 'text-gray-600 font-medium hover:bg-gray-100/80 hover:text-[#0B2B5A]'
                        }`}
                      >
                        <Icono
                          className={`w-4 h-4 shrink-0 ${
                            activo ? 'text-[#2880C5]' : 'text-gray-400'
                          }`}
                        />
                        <span>{item.nombre}</span>
                      </Link>
                    );
                  })}
                </div>
              )}
            </nav>

            {/* Perfil */}
            <div className="p-3 border-t border-gray-100 bg-white">
              <div className="flex items-center justify-between px-2 py-1.5 rounded-xl">
                <div className="flex items-center gap-2.5 overflow-hidden">
                  <div className="w-8 h-8 rounded-full bg-[#123C6A] text-white flex items-center justify-center font-semibold text-xs shrink-0 uppercase">
                    {nombreMostrar.trim().charAt(0)}
                  </div>
                  <div className="flex flex-col overflow-hidden">
                    <span className="text-xs font-semibold text-gray-900 truncate">
                      {nombreMostrar}
                    </span>
                    <span className="text-[11px] text-gray-500 truncate">
                      {formatearEtiquetaRol(usuario.rol)}
                    </span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCerrarSesion}
                  title="Cerrar sesión"
                  className="p-1.5 text-gray-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </aside>

        {/* CONTENEDOR PRINCIPAL */}
        <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden relative bg-[#F8FAFC]">
          {/* Barra superior móvil/tablet (evita solapar el breadcrumb "Inicio") */}
          <div className="lg:hidden flex items-center gap-3 px-4 py-2.5 bg-white border-b border-gray-200 shrink-0">
            <button
              type="button"
              onClick={() => setMenuMovilAbierto(true)}
              aria-label="Abrir menú de navegación"
              className="p-2 bg-white border border-gray-200 rounded-lg shadow-xs text-gray-700 hover:bg-gray-50 transition-colors"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="min-w-0">
              <p className="text-xs font-bold text-[#123C6A] truncate">
                Sistema de Titulación FCSa
              </p>
              <p className="text-[11px] text-gray-500 truncate">
                Universidad Andina del Cusco
              </p>
            </div>
          </div>

          <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8 w-full">
            <div className="w-full">{children}</div>
          </main>
        </div>
        </div>
      </div>
    </SidebarContext.Provider>
  );
}

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#F8FAFC] flex items-center justify-center">
          <div className="text-sm text-gray-500">Cargando...</div>
        </div>
      }
    >
      <DashboardLayoutContent>{children}</DashboardLayoutContent>
    </Suspense>
  );
}
