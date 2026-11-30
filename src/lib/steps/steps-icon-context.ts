import { getContext, setContext } from 'svelte';
import type { CSSStyle } from '../style/inline-style.types';

export interface StepsIconContext {
  readonly prefixCls?: string;
  readonly className?: string;
  readonly style?: CSSStyle;
  readonly decorative: boolean;
}
const key = Symbol('ant-steps-icon');
export function setStepsIcon(context: StepsIconContext) {
  setContext(key, context);
}
export function useStepsIcon() {
  return getContext<StepsIconContext | undefined>(key);
}
