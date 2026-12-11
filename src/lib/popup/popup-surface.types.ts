import type { CssMotionConfig } from '../motion/css-motion.types';
import type { CSSStyle } from '../style/inline-style.types';
import type { ContentRenderer, RenderEmptyContent } from '../types';
import type { PopupSourceAlign } from './popup-position.engine';

/** Phase hooks and retention settings for the popup's CSS motion. */
export interface PopupMotionConfig extends CssMotionConfig {
  /** Retains hidden content when the trigger has mounted its surface. */
  forceRender?: boolean;
  /** Releases the body after leave, keeping the native popup ref and ID available. */
  removeOnLeave?: boolean;
  /** Class on the retained closed surface. An empty value clears the default. */
  leavedClassName?: string;
}

/** Direct trigger overrides for the popup surface and its placement. */
export interface PopupSurfaceOverrides {
  /** Replaces the composed root classes when supplied, including an empty value. */
  popupClassName?: string | undefined;
  /** Replaces the composed root styles when supplied, including an empty value. */
  popupStyle?: CSSStyle | undefined;
  /** Replaces the authored classes on the background in Tooltip.UniqueProvider. */
  uniqueContainerClassName?: string | undefined;
  /** Replaces author styles on the shared background above measured size and phase styles. */
  uniqueContainerStyle?: CSSStyle | undefined;
  /** Replaces the default body and its container. An own empty value clears the body. */
  popup?: RenderEmptyContent | ContentRenderer;
  /** Replaces the derived motion. An own undefined value clears it. */
  popupMotion?: PopupMotionConfig | undefined;
  /** Selects a built-in or authored placement. An own undefined uses alignment without a preset. */
  popupPlacement?: string | undefined;
  /** Replaces the owner's align options before applying them over the selected placement. */
  popupAlign?: PopupSourceAlign | undefined;
  /** Overrides destroyOnHidden for a standalone popup. An explicit undefined disables disposal. */
  autoDestroy?: boolean | undefined;
}
