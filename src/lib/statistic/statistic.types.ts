import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { RenderEmptyContent } from '../types';

export type StatisticValue = string | number;
export type StatisticContent = RenderEmptyContent;

/** Разрешённые свойства стандартного значения до вызова форматтера. */
export interface StatisticValueNodeProps extends Pick<
  StatisticProps, 'precision' | 'formatter' | 'class' | 'style'
> {
  value: StatisticValue;
  prefixCls: string;
  decimalSeparator: string;
  groupSeparator: string;
}

/** Выводит стандартное значение с заменой указанных свойств. */
export interface StatisticValueOverride {
  valueNode: Partial<StatisticValueNodeProps>;
}

export type StatisticValueRenderResult = Exclude<StatisticContent, readonly StatisticContent[]>
  | StatisticValueOverride | readonly StatisticValueRenderResult[];

export interface StatisticValueRenderer {
  /** Вычисляет результат до форматирования, в том числе при loading. */
  render: (origin: Snippet, props: Readonly<StatisticValueNodeProps>) => StatisticValueRenderResult;
}

export type StatisticSemanticSlots<SlotValue = string> = Partial<
  Record<'root' | 'header' | 'title' | 'content' | 'value' | 'prefix' | 'suffix', SlotValue>
>;
export interface StatisticSemanticInfo {
  props: StatisticProps & {
    value: StatisticValue;
    loading: boolean;
    decimalSeparator: string;
    groupSeparator: string;
  };
}

/** Accurate display of numerical or string value with formatting and units. */
export interface StatisticProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'title' | 'class' | 'style' | 'children' | 'prefix'
> {
  /** Local CSS prefix; blank line inherits ConfigProvider prefix. */
  prefixCls?: string;
  /** @defaultValue 0 */
  value?: StatisticValue;
  precision?: number;
  /** @defaultValue '.' */
  decimalSeparator?: string;
  /** @defaultValue ',' */
  groupSeparator?: string;
  formatter?: false | 'number' | 'countdown' | ((value: StatisticValue) => StatisticContent);
  title?: StatisticContent;
  prefix?: StatisticContent;
  suffix?: StatisticContent;
  /** @defaultValue false */
  loading?: boolean;
  valueRender?: Snippet<[origin: Snippet]> | StatisticValueRenderer;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  classNames?: StatisticSemanticSlots | ((info: StatisticSemanticInfo) => StatisticSemanticSlots);
  styles?: StatisticSemanticSlots<CSSStyle>
    | ((info: StatisticSemanticInfo) => StatisticSemanticSlots<CSSStyle>);
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}

/** Grades and styles Statistic/StatisticTimer; local semantic slots and style priority. */
export type StatisticConfig = Pick<StatisticProps, 'class' | 'style' | 'classNames' | 'styles'>;
