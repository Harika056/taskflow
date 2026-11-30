import { useColorScheme } from 'react-native';
import type { Priority, TaskStatus } from '../api/types';

const light = {
  bg: '#F6F7FB',
  card: '#FFFFFF',
  text: '#141826',
  muted: '#6B7280',
  border: '#E4E7EE',
  primary: '#4F46E5',
  primaryText: '#FFFFFF',
  danger: '#DC2626',
  dangerBg: '#FEF2F2',
  inputBg: '#FFFFFF',
};

const dark: typeof light = {
  bg: '#0E1117',
  card: '#171B24',
  text: '#F3F4F6',
  muted: '#9CA3AF',
  border: '#272D3A',
  primary: '#818CF8',
  primaryText: '#0E1117',
  danger: '#F87171',
  dangerBg: '#2A1517',
  inputBg: '#11151D',
};

export type Colors = typeof light;

export function useColors(): Colors {
  return useColorScheme() === 'dark' ? dark : light;
}

// Status and priority colours: [foreground, background] for light and dark.
export const STATUS_COLORS: Record<TaskStatus, { light: [string, string]; dark: [string, string] }> = {
  TODO: { light: ['#374151', '#EEF0F4'], dark: ['#D1D5DB', '#252A35'] },
  IN_PROGRESS: { light: ['#1D4ED8', '#E6EEFF'], dark: ['#93C5FD', '#172440'] },
  IN_REVIEW: { light: ['#A16207', '#FEF6DC'], dark: ['#FCD34D', '#33290F'] },
  DONE: { light: ['#047857', '#E3F7EF'], dark: ['#6EE7B7', '#0F2D24'] },
};

export const PRIORITY_COLORS: Record<Priority, string> = {
  HIGH: '#DC2626',
  MEDIUM: '#D97706',
  LOW: '#6B7280',
};

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24 };
export const radius = { sm: 8, md: 12, lg: 16, pill: 999 };
