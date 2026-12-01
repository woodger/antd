// Merges authored classes and styles before a popup renders or forwards its slots.
import { mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';

interface OverlaySlots<Value = string> {
  root?: Value;
  container?: Value;
  arrow?: Value;
  title?: Value;
  content?: Value;
  icon?: Value;
}

type Semantic<Props, Value = string> = OverlaySlots<Value>
  | ((info: { props: Props }) => OverlaySlots<Value>);

/** Retains authored clears when Popconfirm forwards its styles to Popover. */
export function getOverlaySemantics<Props>(
  context: {
    classNames?: Semantic<Props>;
    styles?: Semantic<Props, CSSStyle>;
    style?: CSSStyle;
  } | undefined,
  classNames: Semantic<Props> | undefined,
  styles: Semantic<Props, CSSStyle> | undefined,
  props: Props
) {
  /** Evaluates each callback against the same resolved props. */
  const resolve = <Value>(value: Semantic<Props, Value> | undefined): OverlaySlots<Value> =>
    (typeof value === 'function' ? value({ props }) : value) ?? {};
  const contextClasses = resolve(context?.classNames);
  const localClasses = resolve(classNames);
  const contextStyles = resolve(context?.styles);
  const localStyles = resolve(styles);
  const classes: OverlaySlots = {};
  const mergedStyles: OverlaySlots<CSSStyle> = {};

  for (const slot of ['root', 'container', 'arrow', 'title', 'content', 'icon'] as const) {
    classes[slot] = [contextClasses[slot], localClasses[slot]].filter(Boolean).join(' ') || undefined;
    mergedStyles[slot] = mergeInlineStyleLayers(
      contextStyles[slot],
      slot === 'root' ? context?.style : undefined,
      localStyles[slot]
    ) || undefined;
  }

  return { classNames: classes, styles: mergedStyles };
}
