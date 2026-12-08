import type { CssMotionConfig } from '../motion/css-motion.types';

/** Mask settings forwarded to the popup trigger. */
export interface PopupMaskOptions {
  /** Renders a sibling mask through the same popup container. @defaultValue false */
  mask?: boolean;
  /** Lets an outside press dismiss a masked popup. @defaultValue true */
  maskClosable?: boolean;
  /** CSS motion for the mask, independent of the popup surface's motion. */
  maskMotion?: CssMotionConfig<HTMLDivElement>;
}
