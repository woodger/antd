// Combines flat semantic slots and serializes authored styles for the owning DOM elements.
import { inlineStyleText } from './inline-style-layers.engine';
import type { CSSStyle } from './inline-style.types';

type Semantic<Key extends string, Props, Value = string> = Partial<Record<Key, Value>>
  | ((info: { props: Props; }) => Partial<Record<Key, Value>> | undefined);

/** Resolves configuration and local callbacks in order before combining their slot values. */
export function mergeComponentSemantics<Key extends string, Props extends { style?: CSSStyle; }>(
  context: {
    classNames?: Semantic<Key, Props>;
    styles?: Semantic<Key, Props, CSSStyle>;
    style?: CSSStyle;
  } | undefined,
  props: Props & { classNames?: Semantic<Key, Props>; styles?: Semantic<Key, Props, CSSStyle>; },
  keys: readonly Key[]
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
  const styles: Partial<Record<Key, string>> = {};

  for (const key of keys) {
    classes[key] = [contextClasses[key], localClasses[key]].filter(Boolean).join(' ') || undefined;
    styles[key] = inlineStyleText(
      contextStyles[key],
      key === 'root' ? context?.style : undefined,
      localStyles[key],
      key === 'root' ? props.style : undefined
    ) || undefined;
  }

  return { classes, styles };
}
