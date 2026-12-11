import type {
  SliderRangeProps, SliderSingleProps, SliderTooltipConfig, TooltipProps
} from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import reference from '../../browser/fixtures/ant-design-slider-tooltip-styles-reference.json';
import Fixture from '../../browser/fixtures/SliderTooltipStylesFixture.svelte';
import registry from '../../porting-registry';

it('exposes the same tooltip style slots in the single and range Slider contracts', () => {
  expectTypeOf<SliderTooltipConfig['styles']>().toEqualTypeOf<TooltipProps['styles']>();
  expectTypeOf<SliderSingleProps['tooltip']>().toEqualTypeOf<false | SliderTooltipConfig | undefined>();
  expectTypeOf<SliderRangeProps['tooltip']>().toEqualTypeOf<false | SliderTooltipConfig | undefined>();
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archives: expect.arrayContaining([expect.objectContaining({
      name: `antd-${registry.upstream.version}.tgz`, sha256: registry.upstream.archiveSha256
    })])
  });
});

it('renders each pinned tooltip with its own resolved style callback input during SSR', () => {
  const { body } = render(Fixture, { props: { profile: 'pinned-range' } });
  const context = 'true|bottom|hover|0|0.35|false|true|ant-tooltip|ant-slider-tooltip';

  expect(body.match(/outline-width:5px;outline-style:solid/g)).toHaveLength(2);
  expect(body.match(/border-left-width:5px;margin-top:8px/g)).toHaveLength(2);
  expect(body).toContain(`--probe-inputs:25|${context}`);
  expect(body).toContain(`--probe-inputs:75|${context}`);
});
