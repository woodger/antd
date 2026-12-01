// Resolves Tab styles before their final layout layers. The custom bar receives CSS text.
import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type { TabsBarSlots, TabsTabBarProps } from './tabs-nav.types';
import type { TabsConfig, TabsSemantic, TabsSemanticProps, TabsSlots } from './tabs.types';

const flatSlots = ['root', 'item', 'remove', 'indicator', 'body', 'content', 'header'] as const;
const barSlots = [...flatSlots, 'popup'] as const;

/** Evaluates each semantic callback once with the resolved component props. */
function resolve<Value>(value: TabsSemantic<Value> | undefined, props: TabsSemanticProps) {
  return (typeof value === 'function' ? value({ props }) : value) ?? {};
}

/** Accepts the string shorthand for either classes or styles. */
function popupRoot<Value>(popup: TabsSlots<Value>['popup']) {
  return typeof popup === 'string' ? popup : popup?.root;
}

/** Keeps class order for both ordinary slots and the separate popup root. */
function joinClasses(inherited?: string, local?: string) {
  return [inherited, local].filter(Boolean).join(' ') || undefined;
}

/** Uses the source whole-slot replacement for CSS objects and the existing CSS text cascade. */
function popupStyle(
  inherited: TabsSlots<CSSStyle>['popup'],
  local: TabsSlots<CSSStyle>['popup']
) {
  if (local && typeof local !== 'string' && Object.hasOwn(local, 'root')) {
    const root = local.root;
    if (typeof root !== 'string') return root;
  }

  return mergeInlineStyleLayers(popupRoot(inherited), popupRoot(local)) || undefined;
}

/** Combines authored layers before the header, indicator and panel add their own styles. */
export function tabsSemantics(
  context: TabsConfig | undefined,
  classNames: TabsSemantic | undefined,
  styles: TabsSemantic<CSSStyle> | undefined,
  props: TabsSemanticProps
) {
  const contextClasses = resolve(context?.classNames, props);
  const localClasses = resolve(classNames, props);
  const contextStyles = resolve(context?.styles, props);
  const localStyles = resolve(styles, props);
  const classes: Omit<TabsSlots, 'popup'> = {};
  const mergedStyles: Omit<TabsSlots<CSSStyle>, 'popup'> = {};

  for (const slot of flatSlots) {
    classes[slot] = joinClasses(contextClasses[slot], localClasses[slot]);
    mergedStyles[slot] = mergeInlineStyleLayers(
      contextStyles[slot],
      slot === 'root' ? context?.style : undefined,
      localStyles[slot],
      slot === 'root' ? props.style : undefined
    ) || undefined;
  }

  return {
    classes: {
      ...classes,
      popup: { root: joinClasses(popupRoot(contextClasses.popup), popupRoot(localClasses.popup)) }
    },
    styles: {
      ...mergedStyles,
      popup: { root: popupStyle(contextStyles.popup, localStyles.popup) }
    }
  };
}

/** Preserves authored text and distinguishes an empty CSS object from an absent layer. */
function styleText(style: CSSStyle | undefined) {
  if (typeof style === 'string') return style;

  return style == null ? undefined : inlineStyleText(style);
}

/** Supplies the established CSS text style and styles props to a custom bar snippet. */
export function tabsBarStyleText(bar: TabsTabBarProps<CSSStyle>): TabsTabBarProps {
  const source = bar.styles;
  let styles: TabsBarSlots | undefined;
  if (source) {
    styles = {};
    for (const slot of barSlots) styles[slot] = styleText(source[slot]);
  }

  return { ...bar, style: styleText(bar.style), styles };
}

/** Restores clears for props passed unchanged to DefaultTabBar, including copied slot records. */
export function tabsBarStyleLayers(
  bar: TabsTabBarProps,
  authored: TabsTabBarProps<CSSStyle>
): TabsTabBarProps<CSSStyle> {
  const overrides = bar.styles;
  const layers = authored.styles;
  let styles: TabsBarSlots<CSSStyle> | undefined = overrides;
  if (overrides && layers) {
    styles = {};
    for (const slot of barSlots) {
      if (!(slot in overrides)) continue;

      const value = overrides[slot];
      const layer = layers[slot];
      styles[slot] = value === styleText(layer) ? layer : value;
    }
  }

  const style = bar.style === styleText(authored.style) ? authored.style : bar.style;
  return { ...bar, style, styles };
}
