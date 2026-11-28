import { render } from 'svelte/server';
import { expect, expectTypeOf, it, vi } from 'vitest';
import type { SliderTooltipConfig } from '@woodger/antd';
import reference from '../../browser/fixtures/ant-design-slider-point-reference.json';
import SliderPointFixtures from '../../browser/fixtures/SliderPointFixtures.svelte';
import registry from '../../porting-registry';

it('publishes the Slider alignPoint option and identifies the independent reference', () => {
  expectTypeOf<SliderTooltipConfig['alignPoint']>().toEqualTypeOf<boolean | undefined>();
  expect(reference.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256
  });
});

it('server renders the initially pinned point tooltips without scheduling browser work', () => {
  vi.useFakeTimers();
  try {
    const single = render(SliderPointFixtures, { props: { initialCase: 'single-touch' } });
    const range = render(SliderPointFixtures, { props: { initialCase: 'range-pinned' } });
    const hiddenTooltip = /<span\b[^>]*role="tooltip"[^>]*\shidden(?:\s|=|>)/g;

    expect(single.body.match(hiddenTooltip)).toHaveLength(1);
    expect(range.body.match(hiddenTooltip)).toHaveLength(2);
    expect(range.body).toContain('aria-label="End point"');
    expect(vi.getTimerCount()).toBe(0);
  }
  finally {
    vi.useRealTimers();
  }
});
