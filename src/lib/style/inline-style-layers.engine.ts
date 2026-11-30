// Merges provider and local semantic styles by property. Composed components preserve
// explicit empty property values until the final DOM style is serialized.
import {
  cssPropertyName, cssPropertyValueText, getInlineStyleDeclarations,
  serializeCssProperties, serializeInlineStyleLayers, type InlineStyleLayer
} from './inline-style.engine';
import type { CSSProperties, CSSPropertyValue, CSSStyle } from './inline-style.types';

type StyleLayer = string | CSSProperties;

const styleLayers = Symbol('inline-style-layers');
type GroupedStyles = CSSProperties & { [styleLayers]: readonly StyleLayer[] };

interface StyleDeclaration {
  property: string;
  key: string;
  value: CSSPropertyValue;
  fromText: boolean;
  priority?: '' | 'important';
}

type InlineStyleEntries = Exclude<InlineStyleLayer, string | undefined>;

/** Converts a parsed declaration to the same key used by a CSS object. */
function objectKey(property: string): string {
  if (property.startsWith('--')) return property;

  return property.replace(/^-ms-/, 'ms-').replace(/-([a-z])/g, (_, letter: string) =>
    letter.toUpperCase()
  );
}

/** Restores forwarded layers, including CSS fallbacks and property clears. */
function presentLayers(layers: readonly (CSSStyle | undefined)[]): readonly StyleLayer[] {
  const present: StyleLayer[] = [];

  for (const layer of layers) {
    if (layer == null || layer === '') continue;
    if (typeof layer === 'object' && styleLayers in layer) {
      // The private symbol is assigned only by mergeInlineStyleLayers.
      present.push(...(layer as GroupedStyles)[styleLayers]);
    }
    else {
      present.push(layer);
    }
  }

  return present;
}

/** Keeps CSS text declarations in order and combines repeated object keys in place. */
function mixedDeclarations(layers: readonly StyleLayer[]): StyleDeclaration[] {
  const declarations: StyleDeclaration[] = [];
  const objectEntries = new Map<string, StyleDeclaration>();

  for (const layer of layers) {
    if (typeof layer === 'string') {
      for (const { property, value, priority } of getInlineStyleDeclarations([layer])) {
        declarations.push({
          property,
          key: objectKey(property),
          value,
          fromText: true,
          priority: priority === 'important' ? priority : ''
        });
        objectEntries.delete(property);
      }
      continue;
    }

    for (const [key, value] of Object.entries(layer)) {
      const property = cssPropertyName(key);
      if (value == null || value === '') {
        for (const declaration of declarations) {
          if (declaration.property === property) declaration.value = undefined;
        }
      }

      const previous = objectEntries.get(property);
      if (previous) {
        previous.key = key;
        previous.value = value;
      }
      else {
        const declaration = { property, key, value, fromText: false };
        declarations.push(declaration);
        objectEntries.set(property, declaration);
      }
    }
  }

  return declarations;
}

/** Retains authored properties when passing styles to a composed component. */
export function mergeInlineStyleLayers(
  ...layers: readonly (CSSStyle | undefined)[]
): string | CSSProperties {
  const present = presentLayers(layers);
  if (present.every(layer => typeof layer === 'string')) return present.join(';');
  if (present.every(layer => typeof layer !== 'string')) return Object.assign({}, ...present);

  const properties = Object.fromEntries(mixedDeclarations(present).map(
    ({ key, value, priority }) => [key, priority && typeof value === 'string'
      ? `${value} !${priority}` : value]
  ));
  return Object.defineProperty(properties, styleLayers, { value: present });
}

/** Keeps property values separate for consumers that update the native style declaration. */
export function inlineStyleEntries(
  ...layers: readonly (CSSStyle | undefined)[]
): InlineStyleEntries {
  return resolveStyleEntries(presentLayers(layers));
}

/** Serializes CSS objects while preserving the original priority of CSS text. */
function resolveStyleEntries(layers: readonly StyleLayer[]): InlineStyleEntries {
  const entries: (readonly [string, string, ('' | 'important')?])[] = [];

  for (const { property, key, value, fromText, priority } of mixedDeclarations(layers)) {
    if (value == null || value === '') continue;

    const text = fromText ? String(value) : cssPropertyValueText(key, value);
    if (text !== undefined) entries.push([property, text, priority]);
  }

  return entries;
}

/** Produces the DOM style after applying the last authored value for each property. */
export function inlineStyleText(...layers: readonly (CSSStyle | undefined)[]): string {
  const present = presentLayers(layers);
  if (present.every(layer => typeof layer === 'string')) return present.join(';');
  if (present.every(layer => typeof layer !== 'string')) {
    const properties = Object.assign({}, ...present);
    return serializeCssProperties(properties) ?? '';
  }

  return serializeInlineStyleLayers([resolveStyleEntries(present)]) ?? '';
}
