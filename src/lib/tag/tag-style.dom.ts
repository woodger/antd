// Applies Tag's generated colors and authored declarations without replacing native controls.
import { connectInlineStyle } from '../style/inline-style.dom';
import { resolveInlineStyleLayers, type InlineStyleInput } from '../style/inline-style-layers.engine';

/** Tracks the tag's own declarations for CSS text, objects and generated colors. */
export function connectTagStyle(node: HTMLElement) {
  const update = connectInlineStyle(node);
  let parser: CSSStyleDeclaration | undefined;

  return applyStyles;

  /** Resolves authored property clears before the writer compares successive layers. */
  function applyStyles(layers: readonly InlineStyleInput[]) {
    update(resolveInlineStyleLayers(layers, readText));
  }

  /** Lets the browser resolve text fallbacks and normalize declaration priorities. */
  function readText(text: string) {
    const declarations = parser ??= node.ownerDocument.createElement('span').style;
    declarations.cssText = text;
    return declarations.cssText;
  }
}
