import { render } from 'svelte/server';
import { expect, it, vi } from 'vitest';
import NativeTooltipSemanticFixture from '../../browser/fixtures/NativeTooltipSemanticFixture.svelte';
import { nativeTooltipProfiles } from '../../browser/tooltip/native-tooltip-semantics-driver';
import reference from '../../reference/ant-design-native-tooltip-semantics.json';
import registry from '../../porting-registry';

it.each(nativeTooltipProfiles)('prepares the %s Tooltip callbacks during SSR', profile => {
  expect(reference.reference.revision).toBe(registry.upstream.revision);
  expect(reference.reference.archives.at(-1)?.sha256).toBe(registry.upstream.archiveSha256);

  vi.useFakeTimers();
  try {
    const onSemantic = vi.fn();
    const { body } = render(NativeTooltipSemanticFixture, { props: { profile, onSemantic } });

    expect(Object.fromEntries(onSemantic.mock.calls)).toEqual(reference.server[profile].calls);
    expect(body).toContain('id="native-tooltip-owner"');
    expect(body.includes('role="tooltip"')).toBe(reference.server[profile].hasPopup);
    expect(vi.getTimerCount()).toBe(0);
  }
  finally {
    vi.useRealTimers();
  }
});
