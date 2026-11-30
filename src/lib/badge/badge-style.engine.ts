// Keeps generated offset and color values separate from authored CSS declarations.
import {
  getInlineStyleDeclarations as getBadgeStyleDeclarations,
  serializeInlineStyleLayers,
  type InlineStyleLayer as BadgeStyleLayer
} from '../style/inline-style.engine';
import { inlineStyleEntries } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';

export { getInlineStyleDeclarations as getBadgeStyleDeclarations } from '../style/inline-style.engine';
export type { InlineStyleLayer as BadgeStyleLayer } from '../style/inline-style.engine';
export { serializeInlineStyleLayers as serializeBadgeStyleLayers } from '../style/inline-style.engine';

type BadgeComputedStyle = readonly (readonly [string, string])[];
export type BadgeStyleInput = CSSStyle | BadgeComputedStyle | undefined;

/** Generated offsets and colors are already pairs of CSS names and values. */
function isComputedStyle(style: BadgeStyleInput): style is BadgeComputedStyle {
  return Array.isArray(style);
}

/** Existing CSS text and generated pairs can go directly to the native style updater. */
function isDeclarationLayer(
  style: BadgeStyleInput
): style is string | BadgeComputedStyle | null | undefined {
  return style == null || typeof style === 'string' || isComputedStyle(style);
}

/** Resolves object clears before serialization or before diffing on the native CSS declaration. */
export function resolveBadgeStyleLayers(
  layers: readonly BadgeStyleInput[],
  readText?: (style: string) => string
): readonly BadgeStyleLayer[] {
  if (layers.every(isDeclarationLayer)) {
    return layers.map(layer => layer ?? undefined);
  }

  const styles = layers.map(layer => {
    if (isComputedStyle(layer)) return Object.fromEntries(layer);
    return typeof layer === 'string' && readText ? readText(layer) : layer;
  });

  return [inlineStyleEntries(...styles)];
}

/** Produces CSS text for a Badge element or a count Snippet's style attribute. */
export function badgeStyleText(layers: readonly BadgeStyleInput[]) {
  return serializeInlineStyleLayers(resolveBadgeStyleLayers(layers));
}

/** Finds the winning CSS property value. Later declarations win at equal priority. */
export function getBadgeStyleValue(layers: readonly BadgeStyleLayer[], property: string) {
  let result: string | undefined;
  let important = false;

  for (const declaration of getBadgeStyleDeclarations(layers)) {
    if (declaration.property === property && (!important || declaration.priority)) {
      result = declaration.value;
      important = Boolean(declaration.priority);
    }
  }

  return result;
}
