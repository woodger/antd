// Owns the last sampled anchor dimensions and converts them to the popup's current CSS plane.
import { inlineStyleText } from '../style/inline-style-layers.engine';
import { getInlineStyleDeclarations } from '../style/inline-style.engine';
import type { CSSProperties, CSSStyle } from '../style/inline-style.types';

type BoxSize = Pick<DOMRectReadOnly, 'width' | 'height'>;
const sizingProperties = /^(?:(?:min|max)-)?(?:width|height|inline-size|block-size)$/;
const fixedSize = /^(?:-?(?:\d+(?:\.\d*)?|\.\d+)px|0)$/i;

/** Checks for author dimensions whose used value can depend on the portal's containing block. */
function getAuthorSizing(text: string) {
  let fitsPortal = false;
  let hasMaxWidth = false;
  for (const { property, value } of getInlineStyleDeclarations([text])) {
    if (property === 'max-width' || property === 'max-inline-size') hasMaxWidth = true;
    if (sizingProperties.test(property) && !fixedSize.test(value)) fitsPortal = true;
  }
  return { fitsPortal, hasMaxWidth };
}

/** Keeps stretch below semantic root styles, including explicit property clears. */
export function usePopupStretch(
  getStretch: () => string | undefined,
  getAuthorStyle: () => CSSStyle | undefined,
  refreshStyle: () => void
) {
  const requested = $derived(getStretch());
  const width = $derived(requested?.includes('width') ? 'width'
    : requested?.includes('minWidth') ? 'minWidth' : undefined);
  const height = $derived(requested?.includes('height') ? 'height'
    : requested?.includes('minHeight') ? 'minHeight' : undefined);
  const enabled = $derived(width !== undefined || height !== undefined);
  let anchor = $state.raw<BoxSize>();
  let scale = $state.raw({ x: 1, y: 1 });
  const authored = $derived(inlineStyleText(getAuthorStyle()));
  const authorSizing = $derived(getAuthorSizing(authored));
  const generated = $derived.by<CSSProperties | undefined>(() => {
    if (!enabled) {
      return undefined;
    }

    const size: Partial<Record<'width' | 'height' | 'minWidth' | 'minHeight', number>> = {};
    if (width && anchor?.width) size[width] = anchor.width / scale.x;
    if (height && anchor?.height) size[height] = anchor.height / scale.y;

    return { boxSizing: 'border-box', ...size };
  });
  const style = $derived(generated
    ? inlineStyleText(generated, getAuthorStyle()) || undefined
    : authored || undefined);

  /** Applies phase styles after the measured stretch and before author declarations and clears. */
  function withPhase(phaseStyle?: string) {
    return phaseStyle ? inlineStyleText(generated, phaseStyle, getAuthorStyle()) || undefined : style;
  }

  /** Samples the real trigger before alignment substitutes a coordinate for the anchor. */
  function measure(rect: BoxSize) {
    if (!requested || anchor?.width === rect.width && anchor.height === rect.height) return;

    anchor = { width: rect.width, height: rect.height };
    if (enabled) refreshStyle();
  }

  /** Requests another layout pass when a change of plane affects the painted size. */
  function rescale(x: number, y: number) {
    if (scale.x === x && scale.y === y) return false;

    scale = { x, y };
    if (!anchor || !enabled) return false;

    refreshStyle();
    return true;
  }

  return {
    get enabled() { return enabled; },
    get measured() { return anchor !== undefined; },
    get fitsPortal() { return enabled && authorSizing.fitsPortal; },
    get hasAuthorMaxWidth() { return enabled && authorSizing.hasMaxWidth; },
    get style() { return style; },
    withPhase,
    measure,
    rescale
  };
}
