import type {
  TimelineConfig, TimelineItem, TimelineProps, TimelineSlots, ThemeConfig
} from '@woodger/antd';

interface TimelineConfigDescriptor {
  className?: string;
  rootClassName?: string;
  style?: TimelineConfig['style'];
  classNames?: TimelineSlots;
  styles?: TimelineSlots<Exclude<TimelineConfig['style'], undefined>>;
}

export interface TimelineConfigSample {
  id: string;
  direction: 'ltr' | 'rtl';
  context?: TimelineConfigDescriptor;
  local?: TimelineConfigDescriptor;
  inner?: TimelineConfigDescriptor;
  contextCallback?: boolean;
  localCallback?: boolean;
  itemStyles?: boolean;
  reverse?: boolean;
  orientation?: TimelineProps['orientation'];
  mode?: TimelineProps['mode'];
  prefixCls?: string;
  titleSpan?: TimelineProps['titleSpan'];
  loading?: boolean;
  width?: number;
  theme?: ThemeConfig;
}

const parts = ['root', 'item', 'itemWrapper', 'itemIcon', 'itemSection', 'itemHeader',
  'itemTitle', 'itemContent', 'itemRail'] as const;

function classes(prefix: string): TimelineSlots {
  return Object.fromEntries(parts.map(key => [key, `${prefix}-${key}`]));
}

export function timelineConfigRecord(descriptor?: TimelineConfigDescriptor): TimelineConfig | undefined {
  if (!descriptor) {
    return;
  }
  return {
    class: descriptor.className,
    style: descriptor.style,
    classNames: descriptor.classNames,
    styles: descriptor.styles ?? {}
  };
}

export function timelineContextConfig(sample: TimelineConfigSample): TimelineConfig {
  const context = timelineConfigRecord(sample.context) ?? {};
  if (!sample.contextCallback) {
    return context;
  }

  return {
    ...context,
    classNames: ({ props }) => classes(
      `ctx-state-${props.mode}-${props.orientation}-${Boolean(props.reverse)}-${props.items?.length}`
    ),
    styles: ({ props }) => ({
      root: {
        borderTopWidth: props.orientation === 'horizontal' ? 5 : 3,
        borderTopStyle: 'solid'
      },
      itemContent: { color: props.reverse ? '#012345' : '#543210' }
    })
  };
}

export function timelineLocalProps(sample: TimelineConfigSample): Partial<TimelineProps> {
  const props: Partial<TimelineProps> = {
    ...timelineConfigRecord(sample.local), rootClassName: sample.local?.rootClassName,
    mode: sample.mode, orientation: sample.orientation, reverse: sample.reverse
  };
  if (!sample.localCallback) {
    return props;
  }

  return {
    ...props,
    classNames: ({ props }) => classes(
      `local-state-${props.mode}-${props.orientation}-${Boolean(props.reverse)}`
    ),
    styles: ({ props }) => ({ itemTitle: { color: props.reverse ? '#112233' : '#332211' } })
  };
}

export function timelineConfigItems(sample: TimelineConfigSample): readonly TimelineItem[] {
  return [
    { key: 'a', title: 'First', content: 'Content A', color: 'green', loading: sample.loading,
      ...(sample.itemStyles ? {
        classNames: { content: 'item-local-content' },
        styles: { content: { color: '#001122' }, title: { fontWeight: 700 } }
      } : {}) },
    { key: 'b', title: 'Second', content: 'Content B' }
  ];
}
