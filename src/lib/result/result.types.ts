import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';

export type ResultStatus =
  'success'
  | 'error'
  | 'info'
  | 'warning'
  | 403
  | 404
  | 500
  | '403'
  | '404'
  | '500';
export type ResultContent = string | number | boolean | null | Snippet
  | readonly (ResultContent | undefined)[];
export interface ResultSemanticSlots<Value = string> {
  root?: Value;
  title?: Value;
  subTitle?: Value;
  body?: Value;
  extra?: Value;
  icon?: Value;
}
export interface ResultSemanticInfo {
  props: ResultProps & { status: ResultStatus; };
}
export type ResultSemantic<Value = string> = ResultSemanticSlots<Value>
  | ((info: ResultSemanticInfo) => ResultSemanticSlots<Value> | undefined);
export interface ResultRef {
  readonly nativeElement: HTMLDivElement;
}
/** Design settings; local semantic styles and style priority. */
export type ResultConfig = Pick<ResultProps, 'class' | 'style' | 'classNames' | 'styles'>;

/** Result page with status, illustration, title/subTitle and actions. */
export interface ResultProps {
  /** @defaultValue 'info' */
  status?: ResultStatus;
  title?: ResultContent;
  subTitle?: ResultContent;
  /** Null/false hides the usual icon; exception illustrations take precedence. */
  icon?: ResultContent;
  extra?: ResultContent;
  children?: ResultContent;
  /** @defaultValue 2 */
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  id?: string;
  /** A clear role is more priority than the native group created by aria-label/labelledby. */
  role?: HTMLAttributes<HTMLDivElement>['role'];
  'aria-label'?: string;
  'aria-labelledby'?: string;
  'aria-describedby'?: string;
  class?: string;
  style?: CSSStyle;
  /** Local CSS prefix. Omission and an empty string inherit ConfigProvider. */
  prefixCls?: string;
  rootClassName?: string;
  /** Object/function slots; callbacks receive input props with authorized status. */
  classNames?: ResultSemantic;
  styles?: ResultSemantic<CSSStyle>;
  /** Assigned after mount and cleaned at unmount. */
  nativeElement?: HTMLDivElement;
  ref?: ResultRef;
  [attribute: `aria-${string}`]: unknown;
  [attribute: `data-${string}`]: unknown;
}
