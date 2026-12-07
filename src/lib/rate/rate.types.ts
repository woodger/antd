import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLLiAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { ComponentSize, RenderEmptyContent } from '../types';
import type { TooltipProps } from '../tooltip/tooltip.types';

export interface RateCharacterInfo {
  index: number;
  count: number;
  value?: number;
  allowHalf: boolean;
  disabled: boolean;
  focused: boolean;
  prefixCls: string;
  onHover: (event: MouseEvent, index: number) => void;
  onClick: (event: MouseEvent | KeyboardEvent, index: number) => void;
}

export interface RateCharacterRenderer {
  /** Вычисляет содержимое символа один раз для обоих слоёв звезды. */
  render: (info: RateCharacterInfo) => RenderEmptyContent;
}

/** Атрибуты исходного элемента звезды, содержащего кнопку оценки. */
export interface RateStarNodeProps extends Omit<HTMLLiAttributes, 'children' | 'style'> {
  style?: CSSStyle;
}

/** Описывает исходную звезду или её копию с авторскими атрибутами. */
export interface RateStarNode {
  readonly star: Readonly<RateStarNodeProps>;
}

export type RateStarRenderResult = Exclude<RenderEmptyContent, readonly RenderEmptyContent[]>
  | { wrap: Snippet<[original: Snippet]>; star?: RateStarNodeProps; }
  | RateStarNode
  | readonly RateStarRenderResult[];

export interface RateStarRenderer {
  /** Получает исходную звезду с её атрибутами и данные оценки. */
  render: (original: RateStarNode, info: RateCharacterInfo) => RateStarRenderResult;
}

/** Styles ConfigProvider.rate; class and component style complement provider settings. */
export interface RateConfig {
  class?: string;
  style?: CSSStyle;
}

/** Estimation with stars, halves of choice, hover and controlled or local value. */
export interface RateProps extends Omit<
  HTMLAttributes<HTMLUListElement>,
  'children' | 'class' | 'style' | 'onchange'
> {
  /** Local CSS prefix; empty/undefined inherited ConfigProvider. */
  prefixCls?: string;
  /** Managed value; the owner accepts a new choice through onChange. */
  value?: number;
  /** Initial local assessment in the absence of value; default 0. */
  defaultValue?: number;
  /** @defaultValue 5 */
  count?: number;
  /** @defaultValue false */
  allowHalf?: boolean;
  /** @defaultValue true */
  allowClear?: boolean;
  /** @defaultValue true */
  keyboard?: boolean;
  disabled?: boolean;
  size?: ComponentSize | 'medium';
  character?: Exclude<RenderEmptyContent, Snippet> | Snippet<[RateCharacterInfo]>
    | RateCharacterRenderer;
  /** Оборачивает, копирует или заменяет исходную звезду. */
  characterRender?: Snippet<[Snippet, RateCharacterInfo]> | RateStarRenderer;
  tooltips?: readonly (string | Omit<TooltipProps, 'children'>)[];
  /** @defaultValue false */
  autoFocus?: boolean;
  tabIndex?: number;
  onChange?: (value: number) => void;
  /** Hover-evaluation; undefined means the departure of the pointer with control. */
  onHoverChange?: (value: number | undefined) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  onMouseLeave?: (event: MouseEvent) => void;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLUListElement;
}
