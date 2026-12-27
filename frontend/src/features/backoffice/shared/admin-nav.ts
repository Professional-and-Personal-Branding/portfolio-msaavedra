import {
  Briefcase,
  FolderGit2,
  GraduationCap,
  IdCard,
  LayoutDashboard,
  ListChecks,
  Palette,
  Sparkles,
  UserCog,
  Wrench,
  type LucideIcon,
} from 'lucide-react';

export interface AdminNavItem {
  to: string;
  label: string;
  icon: LucideIcon;
  /** `true` para que `/admin` no quede activo en todas las rutas hijas. */
  end: boolean;
}

export interface AdminNavGroup {
  id: string;
  /** Encabezado visible del grupo; `null` para Dashboard, que va suelto arriba. */
  label: string | null;
  items: readonly AdminNavItem[];
}

/**
 * Árbol de la barra lateral y del menú móvil (D3 de `restyle-admin-shell-and-components`).
 * Integraciones no suma ítem (D25 de `add-integrations-foundation`, P3 = A): se llega desde Cuenta
 * y desde el aviso del Dashboard. Cuenta vive en **Sistema** y lleva a `/admin/cuenta`.
 */
export const ADMIN_NAV: readonly AdminNavGroup[] = [
  {
    id: 'inicio',
    label: null,
    items: [{ to: '/admin', label: 'Dashboard', icon: LayoutDashboard, end: true }],
  },
  {
    id: 'contenido',
    label: 'Contenido',
    items: [
      { to: '/admin/portada', label: 'Portada', icon: IdCard, end: false },
      { to: '/admin/experiencias', label: 'Experiencias', icon: Wrench, end: false },
      { to: '/admin/skills', label: 'Skills', icon: Sparkles, end: false },
      { to: '/admin/formacion', label: 'Formación', icon: GraduationCap, end: false },
      { to: '/admin/proyectos', label: 'Proyectos', icon: FolderGit2, end: false },
    ],
  },
  {
    id: 'distribucion',
    label: 'Distribución',
    items: [
      { to: '/admin/perfiles', label: 'Perfiles curados', icon: Palette, end: false },
      { to: '/admin/postulaciones', label: 'Postulaciones', icon: Briefcase, end: false },
    ],
  },
  {
    id: 'calidad',
    label: 'Calidad',
    items: [{ to: '/admin/revision', label: 'Revisión', icon: ListChecks, end: false }],
  },
  {
    id: 'sistema',
    label: 'Sistema',
    items: [{ to: '/admin/cuenta', label: 'Cuenta', icon: UserCog, end: false }],
  },
];

export const REVIEW_PATH = '/admin/revision';
