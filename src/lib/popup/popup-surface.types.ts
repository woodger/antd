import type { CSSStyle } from '../style/inline-style.types';
import type { ContentRenderer, RenderEmptyContent } from '../types';

/** Direct trigger overrides for the popup root and its body. */
export interface PopupSurfaceOverrides {
  /** Replaces the composed root classes when supplied, including an empty value. */
  popupClassName?: string | undefined;
  /** Replaces the composed root styles when supplied, including an empty value. */
  popupStyle?: CSSStyle | undefined;
  /** Replaces the default body and its container. An own empty value clears the body. */
  popup?: RenderEmptyContent | ContentRenderer;
}
