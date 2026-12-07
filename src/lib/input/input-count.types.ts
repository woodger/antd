import type { Snippet } from 'svelte';
import type { RenderEmptyContent } from '../types';

export interface InputCountInfo {
  value: string;
  count: number;
  maxLength?: number;
}

export type InputCountContent =
  | string
  | number
  | boolean
  | null
  | undefined
  | Snippet<[InputCountInfo]>
  | readonly InputCountContent[];
export type InputCountFormatter = (info: InputCountInfo) => InputCountContent;

/** Input, TextArea, and Mentions share this counter. It counts UTF-16 code units by default. */
export interface InputCountConfig {
  /** Soft limit with exceedance indication; 0 removes the limit. In itself, the input does not trim. */
  max?: number;
  strategy?: (value: string) => number;
  /** Takes precedence over showCount. Every formatter snippet receives the current InputCountInfo. */
  show?: boolean | InputCountFormatter;
  /** Converts user input when max is exceeded after completion of composition. */
  exceedFormatter?: (value: string, info: { max: number; }) => string;
}

/** Clear button settings; disabled hides the button by saving it in DOM. */
export interface InputAllowClear {
  disabled?: boolean;
  clearIcon?: Exclude<RenderEmptyContent, true | undefined>;
}

export type InputShowCount = boolean | { formatter: InputCountFormatter; };
