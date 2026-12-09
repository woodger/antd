import { captureRenderContent, isContentRenderer } from '../render-content.engine';
import type { PopupSurfaceOverrides } from './popup-surface.types';
import type { RenderEmptyContent } from '../types';
import type { PopupSourceAlign } from './popup-position.engine';

/** An authored body can be present even when it renders no content. */
export interface PopupBodyOverride {
  content: RenderEmptyContent;
}

/** Distinguishes a supplied empty body from an omitted override. */
export function hasPopupBodyOverride(
  props?: PopupSurfaceOverrides
): props is PopupSurfaceOverrides & { popup: PopupSurfaceOverrides['popup'] } {
  return props !== undefined && Object.hasOwn(props, 'popup');
}

/** Resolves direct content after the popup reaches its producer lifecycle. */
export function resolvePopupBodyOverride(
  props: PopupSurfaceOverrides | undefined,
  ready: boolean
): PopupBodyOverride | undefined {
  if (!hasPopupBodyOverride(props)) {
    return undefined;
  }

  const source = props.popup;
  if (isContentRenderer(source)) {
    return { content: ready ? source.render() : undefined };
  }

  return { content: source };
}

/** Copies the retained body data while preserving the chosen Snippet. */
export function capturePopupBodyOverride(body: PopupBodyOverride | undefined) {
  return body && { content: captureRenderContent(body.content) };
}

/** Selects the trigger's placement and alignment independently of the component defaults. */
export function resolvePopupAlignmentOverrides(
  props: PopupSurfaceOverrides | undefined,
  align: PopupSourceAlign | undefined
) {
  const placementOverride = props !== undefined && Object.hasOwn(props, 'popupPlacement');
  const alignOverride = props !== undefined && Object.hasOwn(props, 'popupAlign');
  return {
    placementName: placementOverride ? props.popupPlacement ?? null : undefined,
    align: alignOverride ? props.popupAlign : align,
    direct: placementOverride || alignOverride
  };
}

/** Resolves the standalone Trigger lifetime, including an explicit reset to retention. */
export function resolvePopupAutoDestroy(
  props: Pick<PopupSurfaceOverrides, 'autoDestroy'> | undefined,
  destroyOnHidden = false
) {
  return props && Object.hasOwn(props, 'autoDestroy') ? Boolean(props.autoDestroy) : destroyOnHidden;
}

/** Copies authored overrides so a delegate preserves the difference between a clear and omission. */
export function getPopupSurfaceOverrides(props?: PopupSurfaceOverrides): PopupSurfaceOverrides {
  if (!props) {
    return {};
  }

  return {
    ...(Object.hasOwn(props, 'popupClassName') ? { popupClassName: props.popupClassName } : {}),
    ...(Object.hasOwn(props, 'popupStyle') ? { popupStyle: props.popupStyle } : {}),
    ...(Object.hasOwn(props, 'uniqueContainerClassName')
      ? { uniqueContainerClassName: props.uniqueContainerClassName } : {}),
    ...(Object.hasOwn(props, 'uniqueContainerStyle')
      ? { uniqueContainerStyle: props.uniqueContainerStyle } : {}),
    ...(hasPopupBodyOverride(props) ? { popup: props.popup } : {}),
    ...(Object.hasOwn(props, 'popupMotion') ? { popupMotion: props.popupMotion } : {}),
    ...(Object.hasOwn(props, 'popupPlacement') ? { popupPlacement: props.popupPlacement } : {}),
    ...(Object.hasOwn(props, 'popupAlign') ? { popupAlign: props.popupAlign } : {}),
    ...(Object.hasOwn(props, 'autoDestroy') ? { autoDestroy: props.autoDestroy } : {})
  };
}
