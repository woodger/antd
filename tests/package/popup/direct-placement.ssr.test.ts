import { expect, expectTypeOf, it } from 'vitest';
import type {
  AvatarGroupMax, PopconfirmProps, PopoverProps, SliderTooltipConfig, TooltipAlignConfig, TooltipProps
} from '@woodger/antd';
import { renderDirectPlacement } from '../../browser/fixtures/direct-placement.server';

it('exposes the direct Trigger alignment through the same public delegate types', () => {
  type Keys = 'popupPlacement' | 'popupAlign';
  type Options = Pick<TooltipProps, Keys>;
  expectTypeOf<Options['popupPlacement']>().toEqualTypeOf<string | undefined>();
  expectTypeOf<Options['popupAlign']>().toEqualTypeOf<TooltipAlignConfig | undefined>();
  expectTypeOf<Pick<PopoverProps, Keys>>().toEqualTypeOf<Options>();
  expectTypeOf<Pick<PopconfirmProps, Keys>>().toEqualTypeOf<Options>();
  expectTypeOf<Pick<SliderTooltipConfig, Keys>>().toEqualTypeOf<Options>();
  expectTypeOf<Pick<NonNullable<AvatarGroupMax['popover']>, Keys>>().toEqualTypeOf<Options>();

  const { body } = renderDirectPlacement('placement-only');

  expect(body).toContain('id="direct-placement-anchor"');
  expect(body).not.toContain('popupPlacement=');
  expect(body).not.toContain('popupAlign=');
});
