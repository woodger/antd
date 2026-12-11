import { expect, expectTypeOf, it } from 'vitest';
import type {
  PopconfirmProps, PopoverProps, SliderTooltipConfig, TooltipProps, TypographyEllipsisConfig
} from '@woodger/antd';
import { renderPopupMotion } from '../../browser/fixtures/popup-motion.server';

it('shares the direct motion type across delegates and leaves the shared trigger static in SSR', () => {
  expectTypeOf<PopoverProps['popupMotion']>().toEqualTypeOf<TooltipProps['popupMotion']>();
  expectTypeOf<PopconfirmProps['popupMotion']>().toEqualTypeOf<TooltipProps['popupMotion']>();
  expectTypeOf<SliderTooltipConfig['popupMotion']>().toEqualTypeOf<TooltipProps['popupMotion']>();
  type EllipsisOptions = Extract<TypographyEllipsisConfig['tooltip'], { popupMotion?: unknown }>;
  expectTypeOf<EllipsisOptions['popupMotion']>().toEqualTypeOf<TooltipProps['popupMotion']>();
  let called = 0;

  const { body } = renderPopupMotion('shared', () => { called += 1; });

  expect(called).toBe(0);
  expect(body).toContain('id="motion-trigger"');
  expect(body).not.toContain('direct-motion-appear');
});

it.each([
  'tooltip', 'popover', 'popconfirm', 'slider', 'typography',
  'force-render', 'override-force-render', 'immediate-leave'
] as const)('does not execute %s direct motion hooks on the server', profile => {
  let called = 0;

  const { body } = renderPopupMotion(profile, () => { called += 1; });

  expect(called).toBe(0);
  expect(body).toContain('id="motion-events"');
});
