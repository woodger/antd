import { expect, expectTypeOf, it } from 'vitest';
import type {
  AvatarGroupMax, PopconfirmProps, PopoverProps, SliderTooltipConfig, TooltipProps,
  TypographyEllipsisConfig
} from '@woodger/antd';
import { renderDirectDestroy } from '../../browser/fixtures/direct-destroy.server';

it('publishes the same lifetime option on the delegates and omits the destroyed content during SSR', () => {
  type Option = TooltipProps['autoDestroy'];
  type EllipsisOptions = Extract<TypographyEllipsisConfig['tooltip'], { autoDestroy?: unknown }>;
  expectTypeOf<Option>().toEqualTypeOf<boolean | undefined>();
  expectTypeOf<PopoverProps['autoDestroy']>().toEqualTypeOf<Option>();
  expectTypeOf<PopconfirmProps['autoDestroy']>().toEqualTypeOf<Option>();
  expectTypeOf<SliderTooltipConfig['autoDestroy']>().toEqualTypeOf<Option>();
  expectTypeOf<EllipsisOptions['autoDestroy']>().toEqualTypeOf<Option>();
  expectTypeOf<NonNullable<AvatarGroupMax['popover']>['autoDestroy']>().toEqualTypeOf<Option>();

  const { body } = renderDirectDestroy('tooltip-direct-true');

  expect(body).toContain('id="direct-destroy-trigger"');
  expect(body).not.toContain('id="direct-destroy-editor"');
});

it.each([
  'tooltip-direct-false', 'tooltip-direct-undefined', 'popover-direct-false', 'popconfirm-direct-false'
] as const)('renders the retained body during SSR for %s', profile => {
  const { body } = renderDirectDestroy(profile);

  expect(body).toContain('id="direct-destroy-editor"');
});
