import { expect, expectTypeOf, it } from 'vitest';
import type {
  AvatarGroupMax, PopconfirmProps, PopoverProps, SliderTooltipConfig, TooltipProps
} from '@woodger/antd';
import { renderUniqueBackground } from '../../browser/fixtures/unique-background.server';

it('shares the background override types across the popup delegates', () => {
  type Keys = 'uniqueContainerClassName' | 'uniqueContainerStyle';
  type Background = Pick<TooltipProps, Keys>;
  expectTypeOf<Pick<PopoverProps, Keys>>().toEqualTypeOf<Background>();
  expectTypeOf<Pick<PopconfirmProps, Keys>>().toEqualTypeOf<Background>();
  expectTypeOf<Pick<SliderTooltipConfig, Keys>>().toEqualTypeOf<Background>();
  expectTypeOf<Pick<NonNullable<AvatarGroupMax['popover']>, Keys>>().toEqualTypeOf<Background>();

  const { body } = renderUniqueBackground('priority');

  expect(body).toContain('id="unique-background-trigger"');
  expect(body).not.toContain('data-ant-tooltip-unique-sizing');
  expect(body).not.toContain('unique-background-priority');
});

it('does not serialize standalone background overrides onto the trigger or panel', () => {
  const { body } = renderUniqueBackground('standalone');

  expect(body).toContain('id="unique-background-trigger"');
  expect(body).not.toContain('replacement-background');
});
