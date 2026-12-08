import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type {
  DropdownProps, PopconfirmProps, PopoverProps, SliderTooltipConfig, TabsMoreProps, TooltipProps
} from '@woodger/antd';
import PopupMaskFixture from '../../browser/fixtures/PopupMaskFixture.svelte';
import { getMaskCase, popupMaskProfiles } from '../../browser/popup/popup-mask-driver';

describe('Popup masks in the package', () => {
  it('exposes mask options on their public owners', () => {
    type Settings = Pick<TooltipProps, 'mask' | 'maskClosable' | 'maskMotion'>;
    type AppearStart = NonNullable<NonNullable<Settings['maskMotion']>['onAppearStart']>;

    expectTypeOf<Settings['mask']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<Settings['maskClosable']>().toEqualTypeOf<boolean | undefined>();
    expectTypeOf<AppearStart>().parameter(0).toEqualTypeOf<HTMLDivElement>();
    expectTypeOf<Pick<DropdownProps, keyof Settings>>().toEqualTypeOf<Settings>();
    expectTypeOf<Pick<TabsMoreProps, keyof Settings>>().toEqualTypeOf<Settings>();
    expectTypeOf<Pick<PopoverProps, keyof Settings>>().toEqualTypeOf<Settings>();
    expectTypeOf<Pick<PopconfirmProps, keyof Settings>>().toEqualTypeOf<Settings>();
    expectTypeOf<Pick<SliderTooltipConfig, keyof Settings>>().toEqualTypeOf<Settings>();
    expectTypeOf<TabsMoreProps['zIndex']>().toEqualTypeOf<number | undefined>();

    const { body } = render(PopupMaskFixture, { props: { profile: 'dropdown' } });
    expect(body).toContain('id="probe-mask-portal"');
  });

  for (const profile of popupMaskProfiles) {
    it(`defers ${profile} mask and motion until mount`, () => {
      const { body } = render(PopupMaskFixture, { props: { profile, initialOpen: true } });
      const { selector } = getMaskCase(profile);

      expect(body).toContain('id="probe-mask-portal"');
      expect(body).not.toContain(selector.slice(1));
      expect(body).toContain('id="probe-mask-events" hidden="">[]</output>');
    });
  }
});
