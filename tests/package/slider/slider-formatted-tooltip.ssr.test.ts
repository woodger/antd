import type { SliderTooltipConfig, TooltipContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/SliderFormattedTooltipFixtures.svelte';

it('renders formatted content and authored tooltip classes in the public package', () => {
  expectTypeOf<NonNullable<SliderTooltipConfig['formatter']>>()
    .toEqualTypeOf<(value: number) => TooltipContent>();
  expectTypeOf<SliderTooltipConfig['rootClassName']>().toEqualTypeOf<string | undefined>();

  const { body } = render(Fixture, { props: { profile: 'pinned-range', initialPhase: 1 } });
  expect(body).toContain('probe-slider-popup');
  expect(body).toContain('ant-slider-tooltip');
  expect(body).toContain('data-probe-value="25">25</strong>');
  expect(body).toContain('data-probe-value="75">75</strong>');
});
