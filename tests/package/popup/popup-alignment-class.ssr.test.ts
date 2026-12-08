import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
  AvatarGroupMax, DropdownProps, PopconfirmProps, PopoverProps, SliderTooltipConfig,
  TabsMoreProps, TooltipAlignConfig, TooltipProps, TypographyContent, TypographyEllipsisConfig
} from '@woodger/antd';
import { renderPopupAlignmentClass } from '../../browser/fixtures/popup-alignment-class.server';

describe('Popup alignment classes in the public package', () => {
  it('exposes the resolver on the direct owners and their consumers', () => {
    type Key = 'getPopupClassNameFromAlign';
    type Resolver = ((align: TooltipAlignConfig) => string) | undefined;
    type EllipsisTooltip = Exclude<TypographyEllipsisConfig['tooltip'], TypographyContent>;

    expectTypeOf<TooltipProps[Key]>().toEqualTypeOf<Resolver>();
    expectTypeOf<DropdownProps[Key]>().toEqualTypeOf<Resolver>();
    expectTypeOf<TabsMoreProps[Key]>().toEqualTypeOf<Resolver>();
    expectTypeOf<PopoverProps[Key]>().toEqualTypeOf<Resolver>();
    expectTypeOf<PopconfirmProps[Key]>().toEqualTypeOf<Resolver>();
    expectTypeOf<SliderTooltipConfig[Key]>().toEqualTypeOf<Resolver>();
    expectTypeOf<EllipsisTooltip[Key]>().toEqualTypeOf<Resolver>();
    expectTypeOf<NonNullable<AvatarGroupMax['popover']>[Key]>().toEqualTypeOf<Resolver>();

    const { body } = renderPopupAlignmentClass('tooltip');
    expect(body).toContain('hidden=""');
    expect(body).toContain('ant-tooltip-placement-top probe-resolver-first');
  });

  it('uses the configured placement before any browser measurement', () => {
    const { body } = renderPopupAlignmentClass('tooltip-custom');
    const encoded = body.match(/\bprobe-alignment-([^"\s]+)/)?.[1];
    expect(encoded).toBeDefined();
    expect(encoded && JSON.parse(decodeURIComponent(encoded))).toEqual({
      points: ['bl', 'tl'], offset: [0, -6], targetOffset: [0, 1], overflow: { adjustY: true }
    });
  });

  it('creates the shared surface when its owner opens in the browser', () => {
    const { body } = renderPopupAlignmentClass('tooltip-shared');
    expect(body).toContain('Alignment trigger');
    expect(body).not.toContain('probe-resolver-first');
  });
});
