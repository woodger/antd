import { getContext, setContext } from 'svelte';
import type { Snippet } from 'svelte';
import type { CssMotionConfig } from '../motion/css-motion.types';
import type { CSSStyle } from '../style/inline-style.types';
import type {
  CollapseExpandIconInfo, CollapseItem, CollapseProps, CollapseSemanticSlots, CollapseTrigger
} from './collapse.types';

export interface CollapseContext {
  readonly prefix: string;
  readonly direction: 'ltr' | 'rtl';
  readonly headingLevel: NonNullable<CollapseProps['headingLevel']>;
  readonly collapsible?: CollapseTrigger;
  readonly destroyOnHidden: boolean;
  readonly motion: CssMotionConfig;
  readonly motionEnabled: boolean;
  readonly region: boolean;
  readonly classes: CollapseSemanticSlots;
  readonly styles: CollapseSemanticSlots<CSSStyle>;
  readonly openKeys: readonly string[];
  readonly expandIcon?: Snippet<[CollapseExpandIconInfo]>;
  itemId(key: string, kind: 'header' | 'panel' | 'label'): string;
  toggle(key: string, event?: MouseEvent, item?: CollapseItem): void;
  iconInfo(
    item: CollapseItem & { key: string },
    open: boolean,
    classes: CollapseSemanticSlots,
    styles: CollapseSemanticSlots
  ): CollapseExpandIconInfo;
}

const key = Symbol('ant-collapse');
export function provideCollapse(context: CollapseContext) {
  setContext(key, context);
}
export function useCollapse(): CollapseContext | undefined {
  return getContext(key);
}
