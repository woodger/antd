// Progress normalizes sizes, status and percentages before the line and circle renderers consume
// them.

import type { ProgressCircleSize, ProgressLineSize, ProgressStatus } from './progress.types';

// Restrict the painted percentage to the interval from zero to one hundred.
export function normalizeProgressPercent(percent: number | undefined): number {
  return typeof percent === 'number' && Number.isFinite(percent)
    ? Math.max(0, Math.min(100, percent))
    : 0;
}

// Honor an explicit status before deriving one from completion.
export function resolveProgressStatus(percent: number, status?: ProgressStatus): ProgressStatus {
  return status && ['normal', 'active', 'exception', 'success'].includes(status)
    ? status
    : normalizeProgressPercent(percent) === 100 ? 'success' : 'normal';
}

// Reject non-finite and nonpositive dimensions before computing geometry.
function positive(value: number | undefined, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0 ? value : fallback;
}

// Resolve line dimensions with size-specific defaults for the stroke.
export function resolveProgressLineSize(size?: ProgressLineSize) {
  const fallback = size === 'small' ? 6 : 8;
  const width = typeof size === 'number'
    ? size
    : Array.isArray(size) ? size[0] : typeof size === 'object' ? size.width : undefined;
  const height = typeof size === 'number'
    ? size
    : Array.isArray(size) ? size[1] : typeof size === 'object' ? size.height : undefined;
  return {
    width: typeof width === 'string'
      ? width.trim() || '100%'
      : width !== undefined && Number.isFinite(width) && width > 0 ? `${width}px` : '100%',
    height: positive(height, fallback)
  };
}

// Choose a single diameter from a named, scalar or paired size.
export function resolveProgressCircleSize(size?: ProgressCircleSize): number {
  if (Array.isArray(size)) {
    const value = size[0] ?? size[1];
    return typeof value === 'number' ? positive(value, 120) : 120;
  }
  return typeof size === 'number' ? positive(size, 120) : size === 'small' ? 60 : 120;
}

// Keep the stroke within the circle when deriving radius and path lengths.
export function getProgressCircleGeometry(percent: number, diameter: number, strokeWidth?: number) {
  const width = Math.min(
    99.9,
    positive(strokeWidth, Math.max(6, 3 / positive(diameter, 120) * 100))
  );
  const radius = (100 - width) / 2;
  const circumference = 2 * Math.PI * radius;
  return {
    strokeWidth: width,
    radius,
    circumference,
    offset: circumference * (1 - normalizeProgressPercent(percent) / 100)
  };
}
