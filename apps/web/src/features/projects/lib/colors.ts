import type { ProjectColor } from '@wysp/shared';

export interface ProjectColorMeta {
  key: ProjectColor;
  label: string;
  hex: string;
  bgClass: string;
  textClass: string;
}

export const PROJECT_COLOR_MAP: Record<ProjectColor, ProjectColorMeta> = {
  LAVENDER: {
    key: 'LAVENDER',
    label: 'Lavender',
    hex: '#b8a5ff',
    bgClass: 'bg-lavender',
    textClass: 'text-lavender',
  },
  CYAN: {
    key: 'CYAN',
    label: 'Cyan',
    hex: '#8debff',
    bgClass: 'bg-primary',
    textClass: 'text-link',
  },
  AMBER: {
    key: 'AMBER',
    label: 'Amber',
    hex: '#ffd98a',
    bgClass: 'bg-amber',
    textClass: 'text-amber',
  },
  MINT: {
    key: 'MINT',
    label: 'Mint',
    hex: '#7ee7c5',
    bgClass: 'bg-mint',
    textClass: 'text-mint',
  },
  ROSE: {
    key: 'ROSE',
    label: 'Rose',
    hex: '#f43f5e',
    bgClass: 'bg-[#f43f5e]',
    textClass: 'text-[#f43f5e]',
  },
  INDIGO: {
    key: 'INDIGO',
    label: 'Indigo',
    hex: '#6366f1',
    bgClass: 'bg-[#6366f1]',
    textClass: 'text-[#818cf8]',
  },
  EMERALD: {
    key: 'EMERALD',
    label: 'Emerald',
    hex: '#059669',
    bgClass: 'bg-[#059669]',
    textClass: 'text-[#10b981]',
  },
  CORAL: {
    key: 'CORAL',
    label: 'Coral',
    hex: '#f97316',
    bgClass: 'bg-[#f97316]',
    textClass: 'text-[#fb923c]',
  },
  SKY: {
    key: 'SKY',
    label: 'Sky',
    hex: '#0284c7',
    bgClass: 'bg-[#0284c7]',
    textClass: 'text-[#38bdf8]',
  },
  VIOLET: {
    key: 'VIOLET',
    label: 'Violet',
    hex: '#8b5cf6',
    bgClass: 'bg-[#8b5cf6]',
    textClass: 'text-[#a78bfa]',
  },
  SLATE: {
    key: 'SLATE',
    label: 'Slate',
    hex: '#64748b',
    bgClass: 'bg-[#64748b]',
    textClass: 'text-[#94a3b8]',
  },
  GOLD: {
    key: 'GOLD',
    label: 'Gold',
    hex: '#eab308',
    bgClass: 'bg-[#eab308]',
    textClass: 'text-[#facc15]',
  },
};

export const swatchBg: Record<ProjectColor, string> = {
  LAVENDER: PROJECT_COLOR_MAP.LAVENDER.bgClass,
  CYAN: PROJECT_COLOR_MAP.CYAN.bgClass,
  AMBER: PROJECT_COLOR_MAP.AMBER.bgClass,
  MINT: PROJECT_COLOR_MAP.MINT.bgClass,
  ROSE: PROJECT_COLOR_MAP.ROSE.bgClass,
  INDIGO: PROJECT_COLOR_MAP.INDIGO.bgClass,
  EMERALD: PROJECT_COLOR_MAP.EMERALD.bgClass,
  CORAL: PROJECT_COLOR_MAP.CORAL.bgClass,
  SKY: PROJECT_COLOR_MAP.SKY.bgClass,
  VIOLET: PROJECT_COLOR_MAP.VIOLET.bgClass,
  SLATE: PROJECT_COLOR_MAP.SLATE.bgClass,
  GOLD: PROJECT_COLOR_MAP.GOLD.bgClass,
};

export const projectTone: Record<ProjectColor, string> = {
  LAVENDER: PROJECT_COLOR_MAP.LAVENDER.textClass,
  CYAN: PROJECT_COLOR_MAP.CYAN.textClass,
  AMBER: PROJECT_COLOR_MAP.AMBER.textClass,
  MINT: PROJECT_COLOR_MAP.MINT.textClass,
  ROSE: PROJECT_COLOR_MAP.ROSE.textClass,
  INDIGO: PROJECT_COLOR_MAP.INDIGO.textClass,
  EMERALD: PROJECT_COLOR_MAP.EMERALD.textClass,
  CORAL: PROJECT_COLOR_MAP.CORAL.textClass,
  SKY: PROJECT_COLOR_MAP.SKY.textClass,
  VIOLET: PROJECT_COLOR_MAP.VIOLET.textClass,
  SLATE: PROJECT_COLOR_MAP.SLATE.textClass,
  GOLD: PROJECT_COLOR_MAP.GOLD.textClass,
};

export function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean,
    16,
  );
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

export function findClosestProjectColor(hex: string): ProjectColor {
  const [r1, g1, b1] = hexToRgb(hex);
  let closest: ProjectColor = 'LAVENDER';
  let minDistance = Infinity;

  const entries = Object.values(PROJECT_COLOR_MAP);
  for (const item of entries) {
    const [r2, g2, b2] = hexToRgb(item.hex);
    const dist = (r1 - r2) ** 2 + (g1 - g2) ** 2 + (b1 - b2) ** 2;
    if (dist < minDistance) {
      minDistance = dist;
      closest = item.key;
    }
  }

  return closest;
}
