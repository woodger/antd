import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
  AvatarGroupMax, DropdownProps, PopconfirmProps, PopoverProps, SliderTooltipConfig, TabsMoreProps,
  TooltipProps, TypographyContent, TypographyEllipsisConfig
} from '@woodger/antd';
import { renderPopupStretch } from '../../browser/fixtures/popup-stretch.server';

describe('Popup stretch in the package', () => {
  it('exposes standalone stretch on the Tooltip and Popover owners', () => {
    type TypographyTooltip = Exclude<TypographyEllipsisConfig['tooltip'], TypographyContent>;
    type Stretch = string | undefined;
    expectTypeOf<TooltipProps['stretch']>().toEqualTypeOf<Stretch>();
    expectTypeOf<PopoverProps['stretch']>().toEqualTypeOf<Stretch>();
    expectTypeOf<PopconfirmProps['stretch']>().toEqualTypeOf<Stretch>();
    expectTypeOf<SliderTooltipConfig['stretch']>().toEqualTypeOf<Stretch>();
    expectTypeOf<TypographyTooltip['stretch']>().toEqualTypeOf<Stretch>();
    expectTypeOf<NonNullable<AvatarGroupMax['popover']>['stretch']>().toEqualTypeOf<Stretch>();
    expectTypeOf<'stretch' extends keyof DropdownProps ? true : false>().toEqualTypeOf<false>();
    expectTypeOf<'stretch' extends keyof TabsMoreProps ? true : false>().toEqualTypeOf<false>();

    const { body } = renderPopupStretch('tooltip');
    expect(body).toContain('id="probe-stretch-trigger"');
    expect(body).toContain('width: 144.25px');
  });

  for (const profile of ['tooltip', 'popover', 'popconfirm'] as const) {
    it(`leaves the ${profile} stretch dimensions unset before hydration`, () => {
      const { body } = renderPopupStretch(profile, true);
      const shell = body.match(/<[^>]+class="[^"]*\bprobe-stretch-popup\b[^"]*"[^>]*>/)?.[0];

      expect(shell).toContain('hidden=""');
      expect(shell).not.toMatch(/(?:^|[;" ])(?:min-)?(?:width|height):\d/);
    });
  }
});
