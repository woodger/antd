import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import OverlaySemanticFixture from '../../browser/fixtures/OverlaySemanticFixture.svelte';
import { createOverlaySemanticProbe } from '../../browser/fixtures/overlay-semantic-probe';
import { semanticCases } from '../../browser/popup/overlay-semantic-reference';

for (const { name, calls } of semanticCases) {
  test(`${name} shares semantic callback inputs during each server render`, () => {
    const probe = createOverlaySemanticProbe();

    const initial = render(OverlaySemanticFixture, { props: { name, probe } }).body;
    const updated = render(OverlaySemanticFixture, {
      props: { name, probe, initialLocal: true }
    }).body;

    expect(initial).toContain('Open');
    expect(updated).toContain('Open');
    expect(probe.calls).toEqual(calls);
  });
}
