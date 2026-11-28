import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import type { SliderTooltipConfig } from '@woodger/antd';
import SliderTooltipFixtures from '../../browser/fixtures/SliderTooltipFixtures.svelte';
import reference from '../../browser/fixtures/ant-design-slider-tooltip-reference.json';
import registry from '../../porting-registry';

it('exports the Slider tooltip motion and visibility request contracts', () => {
  expectTypeOf<SliderTooltipConfig['onOpenChange']>()
    .toEqualTypeOf<((open: boolean) => void) | undefined>();
  expectTypeOf<SliderTooltipConfig['afterOpenChange']>()
    .toEqualTypeOf<((open: boolean) => void) | undefined>();
  expectTypeOf<SliderTooltipConfig['motion']>()
    .toEqualTypeOf<{ motionName?: string } | undefined>();
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256
  });
});

it('renders both pinned tooltips without requests, motion events, or timers on the server', () => {
  vi.useFakeTimers();
  try {
    const { body } = render(SliderTooltipFixtures, {
      props: { initialCase: 'pinned-range-custom' }
    });
    const tooltip = /<span\b[^>]*role="tooltip"[^>]*\shidden(?:\s|=|>)/g;

    expect(body.match(tooltip)).toHaveLength(2);
    expect(body).toMatch(/data-testid="slider-tooltip-events"[^>]*>\[\]<\/output>/);
    expect(vi.getTimerCount()).toBe(0);
  }
  finally {
    vi.useRealTimers();
  }
});
