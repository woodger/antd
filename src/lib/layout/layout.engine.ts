// Sider widths accept CSS units and pixel counts. Responsive collapse belongs to the component.

import type { GridBreakpoint } from '../grid/grid.types';

// We save dimensionMaxMap from Sider.tsx, including the difference xxxl from Grid/docs.
export const siderMaxWidths: Record<GridBreakpoint, string> = {
  xs: '479.98px',
  sm: '575.98px',
  md: '767.98px',
  lg: '991.98px',
  xl: '1199.98px',
  xxl: '1599.98px',
  xxxl: '1839.98px'
};
// Append px to numeric widths and pass CSS dimensions through unchanged.
export function layoutSiderWidth(value: number | string): string {
  return !Number.isNaN(Number.parseFloat(String(value))) && Number.isFinite(Number(value))
    ? `${value}px`
    : String(value);
}
