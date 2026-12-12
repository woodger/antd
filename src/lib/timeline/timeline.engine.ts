// Timeline maps its layout and items into the shared Steps representation before rendering.

import type { StepsDataItem } from '../steps/steps-data.engine';
import { mergeInlineStyleLayers } from '../style/inline-style-layers.engine';
import type { TimelineContent, TimelineItem, TimelineMode } from './timeline.types';
// Fall back to the start side for omitted or unsupported timeline modes.
export function timelineMode(mode?: TimelineMode): 'start' | 'end' | 'alternate' {
  return mode === 'alternate' || mode === 'end' ? mode : 'start';
}
// Translate timeline items into step data while retaining their side and marker content.
export function timelineItems(
  items: readonly TimelineItem[],
  mode: 'start' | 'end' | 'alternate',
  loadingIcon: TimelineContent,
  reverse?: boolean,
  prefix = 'ant-timeline'
): StepsDataItem[] {
  const result: StepsDataItem[] = items.map((item, index) => {
    const {
      color,
      placement,
      loading,
      icon,
      title,
      content,
      class: className,
      style,
      ...rest
    } = item;
    const actualPlacement = placement
      ?? (mode === 'alternate'
        ? index % 2 === 0 ? 'start' : 'end'
        : mode);
    const preset = color && ['blue', 'red', 'green', 'gray'].includes(color);
    const actualIcon = icon ?? undefined;
    const dotStyle = color && !preset ? `--ant-cmp-steps-item-icon-dot-color:${color}` : undefined;

    return {
      ...rest,
      title: title ?? undefined,
      content: content ?? undefined,
      icon: !actualIcon && loading ? loadingIcon : actualIcon,
      status: loading ? 'process' : 'finish',
      class: [
        className,
        preset && `${prefix}-item-color-${color}`,
        `${prefix}-item-placement-${actualPlacement}`
      ].filter(
        Boolean
      ).join(
        ' '
      ),
      style: mergeInlineStyleLayers(dotStyle, style)
    };
  });
  return reverse ? result.reverse() : result;
}
// Reserve both sides for alternating entries or vertical timelines with titles.
export function timelineLayoutAlternate(
  mode: 'start' | 'end' | 'alternate',
  orientation: 'horizontal' | 'vertical',
  items: readonly StepsDataItem[]
) {
  return mode === 'alternate'
    || orientation === 'vertical'
    && items.some(
      item => Boolean(item.title)
    );
}
