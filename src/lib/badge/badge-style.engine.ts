// Keeps generated offset and color values separate from authored CSS declarations.
import {
  getInlineStyleDeclarations as getBadgeStyleDeclarations,
  serializeInlineStyleLayers,
  type InlineStyleLayer as BadgeStyleLayer
} from '../style/inline-style.engine';
import {
  resolveInlineStyleLayers as resolveBadgeStyleLayers,
  type InlineStyleInput as BadgeStyleInput
} from '../style/inline-style-layers.engine';

export { getInlineStyleDeclarations as getBadgeStyleDeclarations } from '../style/inline-style.engine';
export type { InlineStyleLayer as BadgeStyleLayer } from '../style/inline-style.engine';
export { serializeInlineStyleLayers as serializeBadgeStyleLayers } from '../style/inline-style.engine';
export {
  resolveInlineStyleLayers as resolveBadgeStyleLayers,
  type InlineStyleInput as BadgeStyleInput
} from '../style/inline-style-layers.engine';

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
