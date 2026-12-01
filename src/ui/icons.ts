// Stroke icons (24×24 paths) used across the game, plus the station modules' icons.
import { raw, type Raw } from './dom';

export const ICONS = {
  menu: 'M4 6h16M4 12h16M4 18h16',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  warn: 'M12 5v9M12 18.6v.4',
  cross: 'M7 7l10 10M17 7L7 17',
  alert: 'M12 3.5l9.5 17h-19zM12 10v4.5M12 17.6v.4',
  bell: 'M7 18v-6a5 5 0 0 1 10 0v6M5 21h14M5 18h14M12 2v2M4.2 5.2l1.4 1.4M19.8 5.2l-1.4 1.4',
  pr: 'M3.5 6a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M3.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M15.5 18a2.5 2.5 0 1 0 5 0a2.5 2.5 0 1 0-5 0M6 8.5v7M18 15.5V9a3 3 0 0 0-3-3h-4M13 3.5L10.5 6 13 8.5',
  close: 'M6 6l12 12M18 6L6 18',
  folder: 'M3 6.5A1.5 1.5 0 0 1 4.5 5H9l2 2.5h8.5A1.5 1.5 0 0 1 21 9v8.5a1.5 1.5 0 0 1-1.5 1.5h-15A1.5 1.5 0 0 1 3 17.5z',
  copy: 'M9 9h10v10H9zM5 15V5h10',
  soundOn: 'M4 9h4l5-4v14l-5-4H4zM16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12',
  soundOff: 'M4 9h4l5-4v14l-5-4H4zM17 9.5l5 5M22 9.5l-5 5',
  book: 'M4 5.5A1.5 1.5 0 0 1 5.5 4H11v16H5.5A1.5 1.5 0 0 1 4 18.5zM13 4h5.5A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5H13z',
  home: 'M4 11l8-7 8 7M6 9.5V20h12V9.5',
  back: 'M19 12H5M11 6l-6 6 6 6',
  flag: 'M5 21V4M5 4h11l-2 4 2 4H5',
  orbit: 'M12 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0-4 0M3 12c0-2.5 4-4.5 9-4.5s9 2 9 4.5-4 4.5-9 4.5-9-2-9-4.5z',
  spinner: 'M12 3a9 9 0 1 0 9 9',
  restart: 'M4 12a8 8 0 1 0 2.4-5.7M4 4v4.5h4.5',
  undo: 'M9 14L4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11',
} as const;

export const MODULE_ICONS = {
  life: 'M3 8h10.5a2.5 2.5 0 1 0-2.5-2.5M3 12h15.5a2.5 2.5 0 1 1-2.5 2.5M3 16h8',
  water: 'M12 3c3 3.6 6 7.4 6 10.6a6 6 0 0 1-12 0C6 10.4 9 6.6 12 3z',
  nav: 'M3 12a9 9 0 1 0 18 0a9 9 0 1 0-18 0zM15.5 8.5l-2 5-5 2 2-5z',
  comms: 'M10.4 10a1.6 1.6 0 1 0 3.2 0a1.6 1.6 0 1 0-3.2 0M8.5 6.5a5 5 0 0 0 0 7M15.5 6.5a5 5 0 0 1 0 7M5.6 3.6a9 9 0 0 0 0 12.8M18.4 3.6a9 9 0 0 1 0 12.8M12 12v9M9 21h6',
  power: 'M13 2L4 14h7l-1 8 9-12h-7z',
  airlock: 'M4 12a8 8 0 1 0 16 0a8 8 0 1 0-16 0zM9 12a3 3 0 1 0 6 0a3 3 0 1 0-6 0zM12 4v5M12 15v5M4 12h5M15 12h5',
  crew: 'M3 12h4l2-4 4 8 2-4h6',
  cargo: 'M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10',
} as const;

export type IconName = keyof typeof ICONS;

export function iconPath(path: string, size = 20, strokeWidth = 2, className = ''): Raw {
  return raw(
    '<svg' + (className ? ' class="' + className + '"' : '') + ' width="' + size + '" height="' + size +
      '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="' + strokeWidth +
      '" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="' + path + '"></path></svg>',
  );
}

export const icon = (name: IconName, size = 20, strokeWidth = 2, className = ''): Raw =>
  iconPath(ICONS[name], size, strokeWidth, className);
