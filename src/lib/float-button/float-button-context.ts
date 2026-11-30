import { getContext, setContext } from 'svelte';
import type { ButtonSlots } from '../button/button.types';
import type { CSSStyle } from '../style/inline-style.types';
import type { FloatButtonShape } from './float-button.types';
export interface FloatButtonContext {
  readonly prefixCls?: string;
  readonly shape: FloatButtonShape;
  readonly individual: boolean;
  readonly classNames: ButtonSlots;
  readonly styles: ButtonSlots<CSSStyle>;
}
const key = Symbol('ant-float-button');
export function provideFloatButton(context: FloatButtonContext) {
  setContext(key, context);
}
export function useFloatButton() {
  return getContext<FloatButtonContext | undefined>(key);
}
