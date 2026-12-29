// Íconos de trazo simple, propios. 24×24, usan currentColor.

export type NombreIcono =
  | 'hoy'
  | 'semana'
  | 'progreso'
  | 'rutinas'
  | 'ajustes'
  | 'atras'
  | 'adelante'
  | 'reloj'
  | 'escudo'
  | 'mas'
  | 'cerrar'
  | 'jugar'
  | 'copiar'
  | 'mover'
  | 'cambiar'
  | 'menu'
  | 'arriba'
  | 'abajo'
  | 'check';

const TRAZOS: Record<NombreIcono, string> = {
  hoy: 'M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z',
  semana: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4M8 14h2M14 14h2',
  progreso: 'M4 20V10M10 20V4M16 20v-7M22 20H2',
  rutinas: 'M3 12h2M19 12h2M5 8v8M19 8v8M7 6v12M17 6v12M7 12h10',
  ajustes:
    'M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
  atras: 'M15 18l-6-6 6-6',
  adelante: 'M9 18l6-6-6-6',
  mas: 'M12 5v14M5 12h14',
  menu: 'M5 12h.01M12 12h.01M19 12h.01',
  arriba: 'M18 15l-6-6-6 6',
  abajo: 'M6 9l6 6 6-6',
  check: 'M5 12l5 5L20 7',
  cerrar: 'M6 6l12 12M18 6 6 18',
  jugar: 'M7 4.5v15l12.5-7.5z',
  copiar: 'M9 9h11v11H9zM5 15H4V4h11v1',
  mover: 'M5 9l-3 3 3 3M19 9l3 3-3 3M2 12h20',
  cambiar: 'M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3',
  reloj: 'M12 7v5l3 2M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z',
  escudo: 'M12 3l8 3v6c0 4.5-3.4 8.3-8 9-4.6-.7-8-4.5-8-9V6z',
};

export function Icono({ nombre, tamano = 24 }: { nombre: NombreIcono; tamano?: number }) {
  return (
    <svg
      width={tamano}
      height={tamano}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={TRAZOS[nombre]} />
    </svg>
  );
}
