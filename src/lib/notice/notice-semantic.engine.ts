// Combines notifications on slots. Inline style of the provider refers to the card, and the list
// and card settings can be calculated separately.
import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';

type Slots<Name extends string, Value = string> = Partial<Record<Name, Value>>;
type Semantic<Name extends string, Props, Value = string> = Slots<Name, Value>
  | ((info: { props: Props; }) => Slots<Name, Value> | undefined);

interface Appearance<Name extends string, Props> {
  style?: CSSStyle;
  classNames?: Semantic<Name, Props>;
  styles?: Semantic<Name, Props, CSSStyle>;
}

/** The function receives props of the area whose slots it designs. */
export function resolveNoticeSemantic<Name extends string, Props, Value = string>(
  value: Semantic<Name, Props, Value> | undefined, props: Props
) {
  return typeof value === 'function' ? value({ props }) : value;
}

/** The classes are folded, the inline holder layer follows after the provider. */
export function resolveNoticeAppearance<Name extends string, Props>(
  slots: readonly Name[],
  props: Props,
  holder: Appearance<Name, Props>,
  provider: Appearance<Name, Props> | undefined
) {
  const providerClasses = resolveNoticeSemantic(provider?.classNames, props);
  const holderClasses = resolveNoticeSemantic(holder.classNames, props);
  const providerStyles = resolveNoticeSemantic(provider?.styles, props);
  const holderStyles = resolveNoticeSemantic(holder.styles, props);
  const classes: Slots<Name> = {};
  const styles: Slots<Name, CSSStyle> = {};

  for (const slot of slots) {
    const slotClasses = [providerClasses?.[slot], holderClasses?.[slot]];
    classes[slot] = slotClasses.filter(Boolean).join(' ') || undefined;
    styles[slot] = mergeInlineStyleLayers(
      providerStyles?.[slot], slot === 'root' ? provider?.style : undefined, holderStyles?.[slot]
    ) || undefined;
  }

  return { classes, styles };
}

/** Resolves object property clears before the portal manages the resulting surface declarations. */
export function noticeSurfaceStyleLayers(...styles: readonly (CSSStyle | undefined)[]): string[] {
  if (styles.some(style => style !== null && typeof style === 'object')) {
    return [inlineStyleText(...styles)];
  }

  return styles.filter((style): style is string => typeof style === 'string');
}
