import type { CssMotionConfig } from '../motion/css-motion.types';
import type { CSSStyle } from '../style/inline-style.types';
import type { ContentRenderer, RenderEmptyContent } from '../types';

/** Phase hooks and retention settings for the popup's CSS motion. */
export interface PopupMotionConfig extends CssMotionConfig {
  /** Retains hidden content when the trigger has mounted its surface. */
  forceRender?: boolean;
  /** Releases the body after leave, keeping the native popup ref and ID available. */
  removeOnLeave?: boolean;
  /** Class on the retained closed surface. An empty value clears the default. */
  leavedClassName?: string;
}

/** Direct trigger overrides for the popup root, body, shared background and motion. */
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
}
