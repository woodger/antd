// Resolves shared and directional styles while preserving property clears until serialization.
import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type { TransferSectionSlots, TransferSlots } from './transfer.types';

export const transferSectionKeys = [
  'section', 'header', 'title', 'body', 'list', 'item', 'itemIcon', 'itemContent', 'footer'
] as const;

/** Applies common properties first. A local directional object replaces that provider slot. */
export function resolveTransferSectionStyles(
  provider: TransferSlots<CSSStyle>,
  local: TransferSlots<CSSStyle>,
  side: 'source' | 'target'
): TransferSectionSlots<CSSStyle> {
  const providerSide = provider[side];
  const localSide = local[side];
  const styles: TransferSectionSlots<CSSStyle> = {};

  for (const key of transferSectionKeys) {
    const providerStyle = providerSide?.[key];
    const localStyle = localSide?.[key];
    // CSS text participates in the existing cascade across directional layers.
    const replacesProviderSlot = localSide != null && Object.hasOwn(localSide, key)
      && typeof providerStyle !== 'string' && typeof localStyle !== 'string';

    styles[key] = mergeInlineStyleLayers(
      provider[key],
      local[key],
      replacesProviderSlot ? undefined : providerStyle,
      localStyle
    ) || undefined;
  }

  return styles;
}

/** Identifies style records already suitable for native attributes and snippet metadata. */
function hasTextStyles(
  styles: TransferSectionSlots<CSSStyle>
): styles is TransferSectionSlots<string> {
  return Object.values(styles).every(value => value === undefined || typeof value === 'string');
}

/** Keeps the public body and footer metadata usable as native Svelte style attributes. */
export function transferSectionStyleText(
  styles: TransferSectionSlots<CSSStyle>
): TransferSectionSlots<string> {
  if (hasTextStyles(styles)) {
    return styles;
  }

  return Object.fromEntries(Object.entries(styles).map(([key, value]) => [
    key, value == null ? undefined : inlineStyleText(value)
  ]));
}
