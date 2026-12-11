import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { RenderEmptyContent } from '../types';

/** Атрибуты внутреннего контейнера Modal или секции Drawer. */
export interface DialogPanelNodeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'style'> {
  children?: RenderEmptyContent;
  style?: CSSStyle;
}

/** Выводит копию панели с заменой указанных атрибутов. */
export interface DialogPanelOverride {
  panel: DialogPanelNodeProps;
}

export type DialogPanelRenderResult = Exclude<RenderEmptyContent, readonly RenderEmptyContent[]>
  | DialogPanelOverride | readonly DialogPanelRenderResult[];

export interface DialogPanelRenderer {
  /** Получает исходную панель и её атрибуты. Dialog продолжает управлять открытием и фокусом. */
  render: (original: Snippet, props: Readonly<DialogPanelNodeProps>) => DialogPanelRenderResult;
}

export type DialogPanelRender = Snippet<[original: Snippet]> | DialogPanelRenderer;
