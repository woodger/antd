// Combines flat semantic slots for DOM owners and components that add their own style layers.
import { inlineStyleText, mergeInlineStyleLayers } from './inline-style-layers.engine';
import type { CSSStyle } from './inline-style.types';

type Semantic<Key extends string, Props, Value = string> = Partial<Record<Key, Value>>
  | ((info: { props: Props; }) => Partial<Record<Key, Value>> | undefined);

interface SemanticConfig<Key extends string, Props> {
  classNames?: Semantic<Key, Props>;
  styles?: Semantic<Key, Props, CSSStyle>;
  style?: CSSStyle;
}

/** Resolves configuration and local callbacks in order before combining their slot values. */
function combineComponentSemantics<
  Key extends string,
  Props extends { style?: CSSStyle; },
  StyleValue extends CSSStyle
>(
  context: SemanticConfig<Key, Props> | undefined,
  props: Props & SemanticConfig<Key, Props>,
  keys: readonly Key[],
  mergeStyles: (...layers: readonly (CSSStyle | undefined)[]) => StyleValue
) {
  /** Uses the same resolved props for each source and treats an omitted result as empty. */
  const resolve = <Value>(
    value: Semantic<Key, Props, Value> | undefined
  ): Partial<Record<Key, Value>> =>
    (typeof value === 'function' ? value({ props }) : value) ?? {};

  const contextClasses = resolve(context?.classNames);
  const localClasses = resolve(props.classNames);
  const contextStyles = resolve(context?.styles);
  const localStyles = resolve(props.styles);

  const classes: Partial<Record<Key, string>> = {};
  const styles: Partial<Record<Key, StyleValue>> = {};

  for (const key of keys) {
    classes[key] = [contextClasses[key], localClasses[key]].filter(Boolean).join(' ') || undefined;
    styles[key] = mergeStyles(
      contextStyles[key],
      key === 'root' ? context?.style : undefined,
      localStyles[key],
      key === 'root' ? props.style : undefined
    ) || undefined;
  }

  return { classes, styles };
}

/** Serializes component styles when the resolved slots go directly to DOM elements. */
export function mergeComponentSemantics<Key extends string, Props extends { style?: CSSStyle; }>(
  context: SemanticConfig<Key, Props> | undefined,
  props: Props & SemanticConfig<Key, Props>,
  keys: readonly Key[]
) {
  return combineComponentSemantics(context, props, keys, inlineStyleText);
}

/** Retains property clears until the component and its children apply their final style layers. */
export function mergeComponentSemanticLayers<
  Key extends string,
  Props extends { style?: CSSStyle; }
>(
  context: SemanticConfig<Key, Props> | undefined,
  props: Props & SemanticConfig<Key, Props>,
  keys: readonly Key[]
) {
  return combineComponentSemantics(context, props, keys, mergeInlineStyleLayers);
}
