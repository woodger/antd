import type { PopupSurfaceOverrides } from './popup-surface.types';

/** Copies authored overrides so a delegate preserves the difference between a clear and omission. */
export function getPopupSurfaceOverrides(props?: PopupSurfaceOverrides): PopupSurfaceOverrides {
  if (!props) {
    return {};
  }

  return {
    ...(Object.hasOwn(props, 'popupClassName') ? { popupClassName: props.popupClassName } : {}),
    ...(Object.hasOwn(props, 'popupStyle') ? { popupStyle: props.popupStyle } : {})
  };
}
