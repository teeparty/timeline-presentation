import React from 'react';

export interface PresetTheme {
  bg: string;
  text: string;
  border: string;
  accent: string;
  fill: string;
}

export const colorMap: Record<string, PresetTheme> = {
  indigo: {
    bg: 'bg-indigo-50/90',
    text: 'text-indigo-700',
    border: 'border-indigo-200',
    accent: 'bg-indigo-600',
    fill: '#EF103B'
  },
  sky: {
    bg: 'bg-sky-50/90',
    text: 'text-sky-700',
    border: 'border-sky-200',
    accent: 'bg-sky-500',
    fill: '#0ea5e9'
  },
  emerald: {
    bg: 'bg-emerald-50/90',
    text: 'text-emerald-700',
    border: 'border-emerald-200',
    accent: 'bg-emerald-600',
    fill: '#059669'
  },
  amber: {
    bg: 'bg-amber-50/90',
    text: 'text-amber-800',
    border: 'border-amber-200',
    accent: 'bg-amber-500',
    fill: '#d97706'
  },
  rose: {
    bg: 'bg-rose-50/90',
    text: 'text-rose-700',
    border: 'border-rose-200',
    accent: 'bg-rose-600',
    fill: '#e11d48'
  },
  teal: {
    bg: 'bg-teal-50/90',
    text: 'text-teal-700',
    border: 'border-teal-200',
    accent: 'bg-teal-600',
    fill: '#0d9488'
  },
  violet: {
    bg: 'bg-violet-50/90',
    text: 'text-violet-700',
    border: 'border-violet-200',
    accent: 'bg-violet-600',
    fill: '#7c3aed'
  },
  orange: {
    bg: 'bg-orange-50/90',
    text: 'text-orange-700',
    border: 'border-orange-200',
    accent: 'bg-orange-500',
    fill: '#ea580c'
  },
};

export const PRESET_COLORS = [
  { name: 'Indigo Sunset', value: 'indigo' },
  { name: 'Sky Breeze', value: 'sky' },
  { name: 'Emerald Forest', value: 'emerald' },
  { name: 'Amber Glow', value: 'amber' },
  { name: 'Rose Petal', value: 'rose' },
  { name: 'Teal Lagoon', value: 'teal' },
  { name: 'Violet Charm', value: 'violet' },
  { name: 'Orange Zest', value: 'orange' },
];

export interface ResolvedColors {
  bgClass: string;
  bgStyle?: React.CSSProperties;
  textClass: string;
  textStyle?: React.CSSProperties;
  borderClass: string;
  borderStyle?: React.CSSProperties;
  accentClass: string;
  accentStyle?: React.CSSProperties;
  fill: string;
  isCustom: boolean;
}

export function resolveSubTimerColors(subColor: string, subTextColor?: string): ResolvedColors {
  const preset = colorMap[subColor];
  if (preset) {
    return {
      bgClass: preset.bg,
      bgStyle: undefined,
      textClass: subTextColor ? '' : preset.text,
      textStyle: subTextColor ? { color: subTextColor } : undefined,
      borderClass: preset.border,
      borderStyle: undefined,
      accentClass: preset.accent,
      accentStyle: undefined,
      fill: preset.fill,
      isCustom: !!subTextColor,
    };
  }

  // Handle custom dynamic colors (like hex values)
  const hex = subColor && (subColor.startsWith('#') || subColor.startsWith('rgb')) ? subColor : '#EF103B';
  const textColor = subTextColor ? subTextColor : hex;

  return {
    bgClass: '',
    bgStyle: { backgroundColor: `${hex}15`, borderColor: `${hex}30` },
    textClass: '',
    textStyle: { color: textColor },
    borderClass: '',
    borderStyle: { borderColor: `${hex}30` },
    accentClass: '',
    accentStyle: { backgroundColor: hex },
    fill: hex,
    isCustom: true,
  };
}

export interface ResolvedPeriodColors {
  bgClass: string;
  bgStyle?: React.CSSProperties;
  textClass: string;
  textStyle?: React.CSSProperties;
  borderClass: string;
  borderStyle?: React.CSSProperties;
  fill: string;
}

export function resolvePeriodColors(periodColor?: string, periodTextColor?: string): ResolvedPeriodColors {
  if (!periodColor && !periodTextColor) {
    return {
      bgClass: 'bg-white',
      bgStyle: undefined,
      textClass: 'text-slate-900',
      textStyle: undefined,
      borderClass: 'border-slate-200',
      borderStyle: undefined,
      fill: '#0f172a'
    };
  }

  const bgStyle: React.CSSProperties = {};
  const textStyle: React.CSSProperties = {};
  const borderStyle: React.CSSProperties = {};

  if (periodColor) {
    bgStyle.backgroundColor = periodColor;
    borderStyle.borderColor = `${periodColor}40`;
  }

  if (periodTextColor) {
    textStyle.color = periodTextColor;
  } else if (periodColor) {
    textStyle.color = '#1e293b';
  }

  return {
    bgClass: periodColor ? '' : 'bg-white',
    bgStyle: periodColor ? bgStyle : undefined,
    textClass: periodTextColor ? '' : 'text-slate-900',
    textStyle: (periodTextColor || periodColor) ? textStyle : undefined,
    borderClass: periodColor ? '' : 'border-slate-200',
    borderStyle: periodColor ? borderStyle : undefined,
    fill: periodColor || '#0f172a'
  };
}

const CUSTOM_COLORS_KEY = 'bell_schedule_custom_colors_v2';

// Safe check if we are in a browser context
const isBrowser = typeof window !== 'undefined';

export function getSavedCustomColors(): string[] {
  if (!isBrowser) return [];
  try {
    const data = localStorage.getItem(CUSTOM_COLORS_KEY);
    if (!data) return [];
    const parsed = JSON.parse(data);
    if (Array.isArray(parsed)) {
      return parsed.filter(c => typeof c === 'string' && c.startsWith('#'));
    }
  } catch (err) {
    console.error('Error loading custom colors:', err);
  }
  return [];
}

export function saveCustomColor(color: string): string[] {
  if (!isBrowser || !color || !color.startsWith('#')) return getSavedCustomColors();
  const hex = color.toLowerCase();
  const current = getSavedCustomColors();
  if (!current.includes(hex)) {
    const updated = [hex, ...current].slice(0, 24); // Keep top 24 recently saved colors
    localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(updated));
    window.dispatchEvent(new Event('custom-colors-updated'));
    return updated;
  }
  return current;
}

export function removeSavedCustomColor(color: string): string[] {
  if (!isBrowser) return [];
  const hex = color.toLowerCase();
  const current = getSavedCustomColors();
  const updated = current.filter(c => c !== hex);
  localStorage.setItem(CUSTOM_COLORS_KEY, JSON.stringify(updated));
  window.dispatchEvent(new Event('custom-colors-updated'));
  return updated;
}

