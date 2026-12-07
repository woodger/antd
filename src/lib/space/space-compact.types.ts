import type { HTMLAttributes } from 'svelte/elements';
import type { FormValidateStatus } from '../form/form-error-list.types';
import type { CSSStyle } from '../style/inline-style.types';
import type { ComponentSize } from '../types';
import type { SpaceContent, SpaceOrientation, SpaceProps } from './space.types';

export type SpaceCompactSize = ComponentSize | 'medium';
/** Knocks the boundaries and controls gives them a total size through the context of Compact. */
export interface SpaceCompactProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'class' | 'style'
> {
  /** Local CSS prefix; does not change its own prefixes of daughter numbers. */
  prefixCls?: string;
  items?: SpaceProps['items'];
  children?: SpaceContent;
  size?: SpaceCompactSize;
  orientation?: SpaceOrientation;
  vertical?: boolean;
  /** @defaultValue false */
  block?: boolean;
  class?: string;
  rootClassName?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}
/** Native addon for the composition in SpaceCompact. */
export interface SpaceAddonProps extends Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'class' | 'style'
> {
  /** Local CSS prefix; namespace of service variables sets the general provider prefix. */
  prefixCls?: string;
  children?: SpaceContent;
  /** @defaultValue 'outlined' */
  variant?: 'outlined' | 'filled' | 'borderless' | 'underlined';
  disabled?: boolean;
  status?: FormValidateStatus;
  class?: string;
  style?: CSSStyle;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLDivElement;
}
