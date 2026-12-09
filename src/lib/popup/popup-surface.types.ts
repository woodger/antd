import type { CSSStyle } from '../style/inline-style.types';

/** Direct trigger overrides for the authored popup root layer. */
export interface PopupSurfaceOverrides {
  /** Replaces the composed root classes when supplied, including an empty value. */
  popupClassName?: string | undefined;
  /** Replaces the composed root styles when supplied, including an empty value. */
  popupStyle?: CSSStyle | undefined;
}
