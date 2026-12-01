// Merges the styles shared by date and time pickers. Styles stay in layers across the
// TimePicker wrapper so empty properties can clear inherited declarations at the DOM boundary.
import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type { DatePickerPopupSlots, DatePickerSlots } from './date-picker.types';

const popupParts = ['root', 'header', 'body', 'content', 'item', 'footer', 'container'] as const;

type StyleSlots = DatePickerSlots<CSSStyle>;
type MergedStyles = Omit<StyleSlots, 'popup'> & { popup: DatePickerPopupSlots<CSSStyle>; };

/** Applies whole-slot replacement inside the popup and keeps CSS text in cascade order. */
function mergePopupStyles(layers: readonly (StyleSlots | undefined)[]) {
  const popup: DatePickerPopupSlots<CSSStyle> = {};

  for (const layer of layers) {
    const supplied = typeof layer?.popup === 'string' ? { root: layer.popup } : layer?.popup;
    if (supplied == null) continue;

    for (const part of popupParts) {
      if (!Object.hasOwn(supplied, part)) continue;

      const inherited = popup[part];
      const style = supplied[part];
      if (style === '' || style === undefined && typeof inherited === 'string') continue;

      popup[part] = typeof style === 'string' ? mergeInlineStyleLayers(inherited, style) : style;
    }
  }

  return popup;
}

/** Combines flat slots by property and gives each nested popup slot its own layer. */
export function mergePickerStyleLayers(layers: readonly (StyleSlots | undefined)[]): MergedStyles {
  /** Preserves clears when a merged slot is passed through the standalone TimePicker. */
  function merge(part: 'root' | 'prefix' | 'input' | 'suffix') {
    return mergeInlineStyleLayers(...layers.map(layer => layer?.[part])) || undefined;
  }

  return {
    root: merge('root'),
    prefix: merge('prefix'),
    input: merge('input'),
    suffix: merge('suffix'),
    popup: mergePopupStyles(layers)
  };
}

/** Serializes styles for native elements and editor snippets after applying the direct root style. */
export function pickerStyleText(styles: MergedStyles, direct?: CSSStyle) {
  /** Leaves unstyled slots absent in native attributes. */
  const text = (style: CSSStyle | undefined) => inlineStyleText(style) || undefined;

  return {
    root: inlineStyleText(styles.root, direct) || undefined,
    prefix: text(styles.prefix),
    input: text(styles.input),
    suffix: text(styles.suffix),
    popup: {
      root: text(styles.popup.root),
      header: text(styles.popup.header),
      body: text(styles.popup.body),
      content: text(styles.popup.content),
      item: text(styles.popup.item),
      footer: text(styles.popup.footer),
      container: text(styles.popup.container)
    }
  };
}

/** Places the theme before the resolved field style and retains an empty time-field style. */
export function pickerRootStyle(
  theme: string | undefined,
  resolved: string | undefined,
  direct: CSSStyle | undefined,
  time: boolean
) {
  if (theme || resolved || time) {
    return inlineStyleText(theme, resolved ?? direct);
  }

  return typeof direct === 'string' ? direct : inlineStyleText(direct) || undefined;
}
