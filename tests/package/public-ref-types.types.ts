import { expectTypeOf } from 'vitest';
import type {
  AffixRef, AffixUpdatePosition, AvatarGroupRef, BreadcrumbRef, CardGridRef, CardMetaRef,
  CascaderRef, DescriptionsRef, DividerRef, FloatButtonGroupRef, FloatButtonRef, GetRef,
  InputRef, MasonryRef, MentionsRef, MenuRef, QRCodeRef, RefSelectProps, RibbonRef,
  Select, SelectRef, SplitterRef, StatisticRef, TabsRef, TransferRef, WatermarkRef
} from '@woodger/antd';

expectTypeOf<AvatarGroupRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<BreadcrumbRef>().toEqualTypeOf<HTMLElement>();
expectTypeOf<CardGridRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<CardMetaRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<DescriptionsRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<DividerRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<FloatButtonGroupRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<FloatButtonRef>().toEqualTypeOf<HTMLButtonElement | HTMLAnchorElement>();
expectTypeOf<MasonryRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<QRCodeRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<RibbonRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<SplitterRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<StatisticRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<TabsRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<TransferRef>().toEqualTypeOf<HTMLDivElement>();
expectTypeOf<WatermarkRef>().toEqualTypeOf<HTMLDivElement>();

type FocusRef = {
  focus(options?: FocusOptions): void;
  blur(): void;
};
type InputMethods = {
  focus(options?: FocusOptions & { cursor?: 'start' | 'end' | 'all' }): void;
  blur(): void;
  select(): void;
  setSelectionRange(start: number, end: number, direction?: 'forward' | 'backward' | 'none'): void;
};
type MenuMethods = {
  focus(options?: FocusOptions): void;
  findItem(params: { key: string }): HTMLElement | null;
};

expectTypeOf<AffixRef>().toEqualTypeOf<{ updatePosition: AffixUpdatePosition }>();
expectTypeOf<AffixRef['updatePosition']['cancel']>().toEqualTypeOf<() => void>();
expectTypeOf<CascaderRef>().toEqualTypeOf<FocusRef>();
expectTypeOf<InputRef>().toEqualTypeOf<InputMethods>();
expectTypeOf<MentionsRef>().toEqualTypeOf<FocusRef>();
expectTypeOf<MenuRef>().toEqualTypeOf<MenuMethods>();
expectTypeOf<RefSelectProps>().toEqualTypeOf<SelectRef>();
expectTypeOf<RefSelectProps>().toEqualTypeOf<GetRef<typeof Select<number, 'multiple'>>>();
