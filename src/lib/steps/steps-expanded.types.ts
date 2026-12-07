import type { ComponentProps, Snippet } from 'svelte';
import type StepIcon from './StepIcon.svelte';
import type { StepsStatus } from './steps.types';
import type { CSSStyle } from '../style/inline-style.types';
import type {
  NormalizedStepsDataItem,
  StepsDataContent,
  StepsDataItem,
  StepsSemanticSlots
} from './steps-data.engine';
export type { StepsDataItem, StepsDataContent, StepsItemSlots, StepsSemanticSlots } from './steps-data.engine';
export type StepsType = 'default' | 'dot' | 'inline' | 'navigation' | 'panel';
export interface StepsIconInfo {
  index: number;
  active: boolean;
  item: StepsDataItem & { status: StepsStatus; };
  components: { Icon: typeof StepIcon; };
}
export type StepsIconRender = Snippet<[Snippet, StepsIconInfo]>;

/** Props for a standard icon returned as part of value-producing content. */
export type StepsIconProps = Omit<ComponentProps<typeof StepIcon>, 'children'> & {
  children?: StepsIconContent;
};

export interface StepsIconNode {
  readonly iconProps: StepsIconProps;
}

export type StepsIconContent = StepsDataContent | StepsIconNode | readonly StepsIconContent[];

export interface StepsIconRendererInfo extends Omit<StepsIconInfo, 'components'> {
  components: { Icon: (props?: StepsIconProps) => StepsIconNode; };
}

/** Produces an icon slot with the original icon and the current step metadata. */
export interface StepsIconRenderer {
  render(original: Snippet, info: StepsIconRendererInfo): StepsIconContent;
}

/** The internal display parameters of one Steps element. */
export interface StepItemViewProps {
  prefixCls?: string;
  item: NormalizedStepsDataItem;
  index: number;
  status: StepsStatus;
  active: boolean;
  blocked: boolean;
  nextStatus?: StepsStatus;
  rootId: string;
  statusText?: string;
  composed?: boolean;
  classes: StepsSemanticSlots;
  slots: StepsSemanticSlots<CSSStyle>;
  dot?: boolean;
  panel?: boolean;
  inline?: boolean;
  percent?: number;
  iconRender?: StepsIconRender | StepsIconRenderer;
  ellipsis?: boolean;
  sourceKey?: string | number;
  onChoose?: (event: MouseEvent) => void;
  waveDisabled?: boolean;
  waveColorSource?: 'color' | null;
}
