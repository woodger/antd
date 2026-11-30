// Configures Menu's upstream CSSMotion defaults and hook override order.
import { getCollapseHeightMotion } from '../motion/collapse-motion.engine';
import type { MenuMotion } from './menu-motion.types';

/** Collapse begins to grow from scratch, maintains the current height during care and waits for its completion. */
export function getMenuInlineMotion(
  name: string,
  custom: MenuMotion | undefined,
  nested: boolean
): MenuMotion {
  if (custom) {
    return nested ? { ...custom, motionAppear: false } : custom;
  }

  return getCollapseHeightMotion(name, !nested);
}

/** Popup prepares a position before the appearance; leave can use the custom preparation. */
export function getMenuPopupMotion(
  name: string,
  custom: MenuMotion | undefined,
  prepare: NonNullable<MenuMotion['onEnterPrepare']>
): MenuMotion {
  return {
    ...(custom ?? { motionName: name }),
    motionAppear: true,
    onAppearPrepare: prepare,
    onEnterPrepare: prepare
  };
}
