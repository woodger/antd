import { expect, expectTypeOf, it } from 'vitest';
import type { PopconfirmProps, PopoverProps, SliderTooltipConfig, TooltipProps } from '@woodger/antd';
import { renderPopupSurface } from '../../browser/fixtures/popup-surface.server';

type SurfaceKeys = 'popupClassName' | 'popupStyle';

it('publishes direct root overrides and the Slider overlay with their shared types', () => {
  expectTypeOf<Pick<PopoverProps, SurfaceKeys>>().toEqualTypeOf<Pick<TooltipProps, SurfaceKeys>>();
  expectTypeOf<Pick<PopconfirmProps, SurfaceKeys>>().toEqualTypeOf<Pick<TooltipProps, SurfaceKeys>>();
  expectTypeOf<Pick<SliderTooltipConfig, SurfaceKeys>>()
    .toEqualTypeOf<Pick<TooltipProps, SurfaceKeys>>();
  expectTypeOf<SliderTooltipConfig['overlay']>().toEqualTypeOf<TooltipProps['overlay']>();
  const overrides = { popupClassName: undefined, popupStyle: undefined } satisfies Pick<
    TooltipProps, SurfaceKeys
  >;

  expect(Object.keys(overrides)).toEqual(['popupClassName', 'popupStyle']);
});

it('renders native Slider triggers without emitting an overlay visibility request on the server', () => {
  const pinned = renderPopupSurface('pinned-range').body;
  const { body } = renderPopupSurface('requests');

  expect(pinned.match(/<input\b[^>]*type="range"/g)).toHaveLength(2);
  expect(body).toMatch(/<input\b[^>]*type="range"/);
  expect(body).toMatch(/<output\b[^>]*id="popup-surface-requests"[^>]*>\[\]<\/output>/);
});
