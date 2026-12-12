// Resolves step-local options and the provider and instance semantic layers.
// The mask uses Tour-level styles, while a step can replace the panel slots.
import { inlineStyleText, mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { CSSStyle } from '../style/inline-style.types';
import type {
  TourClosable,
  TourConfig,
  TourContent,
  TourGap,
  TourPanelInfo,
  TourProps,
  TourSemantic,
  TourSlots
} from './tour.types';

const tourSlots = ['root', 'cover', 'close', 'mask', 'section', 'footer', 'actions',
  'indicator', 'indicators', 'header', 'title', 'description'] as const;

export interface TourRect {
  left: number;
  top: number;
  width: number;
  height: number;
}

export interface TourHighlight extends TourRect {
  radius: number;
}

// Expand the target rectangle independently along each axis using the configured gap.
export function getTourHighlight(rect: TourRect, gap?: TourGap): TourHighlight {
  const offset = gap?.offset;
  const x = (typeof offset === 'number' ? offset : offset?.[0]) ?? 6;
  const y = (typeof offset === 'number' ? offset : offset?.[1]) ?? 6;
  return {
    left: rect.left - x,
    top: rect.top - y,
    width: rect.width + x * 2,
    height: rect.height + y * 2,
    radius: typeof gap?.radius === 'number' && !Number.isNaN(gap.radius) ? gap.radius : 2
  };
}

// Resolve the effective close control from step and tour settings.
export function getTourClosable(
  stepClosable: TourClosable | undefined,
  stepIcon: TourContent,
  closable: TourClosable | undefined,
  icon: TourContent
): Exclude<TourClosable, boolean> | null {
  // Normalize boolean and object close settings for precedence resolution.
  function resolve(value: TourClosable | undefined, closeIcon: TourContent) {
    const object = typeof value === 'object' && value !== null;
    if (value === false || closeIcon === false && (!object || !value.closeIcon)) {
      return null;
    }
    const mergedIcon = typeof closeIcon === 'boolean' ? undefined : closeIcon;
    if (object) {
      return { ...value, closeIcon: value.closeIcon ?? mergedIcon };
    }
    return value || closeIcon ? { closeIcon: mergedIcon } : 'empty';
  }

  const step = resolve(stepClosable, stepIcon);
  if (step !== 'empty') {
    return step;
  }
  const root = resolve(closable, icon);
  return root === 'empty' ? { closeIcon: typeof icon === 'boolean' ? undefined : icon } : root;
}

// Distinguish missing content from renderable values such as zero.
export function hasTourContent(value: TourContent) {
  return value !== null && value !== undefined && value !== false && value !== '';
}

// Evaluate and combine semantic slots against the current tour state.
export function getTourSemantics(context: TourConfig | undefined, props: TourProps) {
  // Evaluate a slot callback against the same props as static slots.
  const resolve = <Value>(value: TourSemantic<Value> | undefined) =>
    (typeof value === 'function' ? value({ props }) : value) ?? {};
  const contextClasses = resolve(context?.classNames);
  const localClasses = resolve(props.classNames);
  const contextStyles = resolve(context?.styles);
  const localStyles = resolve(props.styles);
  const classes: TourSlots = {};
  const styles: TourSlots<CSSStyle> = {};

  for (const name of tourSlots) {
    classes[name] = [contextClasses[name], localClasses[name]]
      .filter(Boolean).join(' ') || undefined;
    const mask = name === 'mask';
    styles[name] = mergeInlineStyleLayers(
      mask ? contextStyles.root : undefined,
      contextStyles[name],
      mask ? context?.style : undefined,
      mask ? localStyles.root : undefined,
      localStyles[name],
      mask ? props.style : undefined
    ) || undefined;
  }

  return { classes, styles };
}

// Distinguish ready-to-use CSS text from a style object.
function isTextStyle(style: CSSStyle | undefined): style is string | undefined {
  return style === undefined || typeof style === 'string';
}

/** Serializes a panel style while preserving an omitted DOM style attribute. */
export function tourStyleText(style: CSSStyle | undefined): string | undefined {
  return isTextStyle(style) ? style : inlineStyleText(style);
}

// Check whether every panel slot can pass through unchanged.
function hasTextSlots(styles: TourSlots<CSSStyle>): styles is TourSlots {
  return Object.values(styles).every(isTextStyle);
}

// Check the optional style without copying the surrounding options.
function hasTextStyle<Options extends { style?: CSSStyle; }>(
  options: Options
): options is Options & { style?: string; } {
  return isTextStyle(options.style);
}

// Preserve the options object when its style already contains CSS text.
function serializeStyleOptions<Options extends { style?: CSSStyle; }>(options: Options) {
  return hasTextStyle(options) ? options : { ...options, style: tourStyleText(options.style) };
}

// Avoid copying the panel when slots, mask and buttons already use text.
function hasTextPanelStyles(panel: TourPanelInfo<CSSStyle>): panel is TourPanelInfo {
  const { styles, mask, nextButtonProps, prevButtonProps } = panel;
  return hasTextStyle(panel)
    && (styles === undefined || hasTextSlots(styles))
    && (typeof mask !== 'object' || hasTextStyle(mask))
    && (nextButtonProps === undefined || hasTextStyle(nextButtonProps))
    && (prevButtonProps === undefined || hasTextStyle(prevButtonProps));
}

/** Custom panels continue to receive CSS text suitable for native Svelte style attributes. */
export function getTourPanelSnippetInfo(panel: TourPanelInfo<CSSStyle>): TourPanelInfo {
  if (hasTextPanelStyles(panel)) {
    return panel;
  }

  const { styles, mask, nextButtonProps, prevButtonProps } = panel;
  let textSlots: TourSlots | undefined;
  if (styles && hasTextSlots(styles)) {
    textSlots = styles;
  }
  else if (styles) {
    textSlots = {};
    for (const name of tourSlots) {
      if (name in styles) textSlots[name] = tourStyleText(styles[name]);
    }
  }

  return {
    ...panel,
    style: tourStyleText(panel.style),
    styles: textSlots,
    mask: typeof mask === 'object' ? serializeStyleOptions(mask) : mask,
    nextButtonProps: nextButtonProps && serializeStyleOptions(nextButtonProps),
    prevButtonProps: prevButtonProps && serializeStyleOptions(prevButtonProps)
  };
}
