export type OverlayContainerDelegate = 'avatar-group' | 'float-button' | 'form-item' | 'menu-item'
  | 'rate' | 'segmented' | 'table-sorter' | 'table-sorter-icon';

export interface OverlayContainerCase {
  name: string;
  component: 'tooltip' | 'popover' | 'popconfirm' | 'dropdown'
    | 'slider' | 'slider-range' | 'typography' | OverlayContainerDelegate;
  parent?: 'none' | 'parent' | 'shadow';
  child?: 'undefined' | 'child';
  local?: 'undefined' | 'local';
  tooltip?: 'undefined' | 'tooltip';
  alias?: boolean;
  formDefaults?: boolean;
  svg?: boolean;
  resetTheme?: boolean;
}
