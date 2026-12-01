import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import PickerStyleFixtures from '../../browser/fixtures/PickerStyleFixtures.svelte';

describe('picker CSS object styles in the public package', () => {
  it.each([
    ['date', 'date', 2, 4],
    ['date-range', 'range', 2, 4],
    ['time', 'clock', 3, 5],
    ['time-range', 'range', 3, 5],
    ['generated-time', 'clock', 3, 5],
    ['date-clock', 'date', 2, 4]
  ] as const)('renders %s provider, local, and direct styles', (owner, source, rootPadding, inputPadding) => {
    const { body } = render(PickerStyleFixtures, { props: { owner } });

    expect(body).toContain('min-height:39px');
    expect(body).toContain(`--picker-owner:${source}`);
    expect(body).toContain('--picker-local:direct');
    expect(body).toContain(`padding-inline-start:${rootPadding}px`);
    expect(body).toContain(`padding-inline-start:${inputPadding}px`);
    expect(body).toContain('font-weight:650');
    expect(body).not.toContain('[object Object]');
  });
});
