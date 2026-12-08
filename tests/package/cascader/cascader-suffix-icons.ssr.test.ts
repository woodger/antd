import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/CascaderSuffixIconsFixture.svelte';
import reference from '../../reference/ant-design-cascader-suffix-icons-reference.json'
  with { type: 'json' };

const controlClass = /<div\b[^>]*class="([^"]*\bsuffix-probe\b[^"]*)"[^>]*>/;
const suffixTag = /<(?:div|span)\b[^>]*class="([^"]*\bant-select-suffix\b[^"]*)"[^>]*>([\s\S]*?)<\/(?:div|span)>/;

for (const { profile, ssr } of reference.cases) {
  it('retains the measured suffix allocation in server markup for ' + profile.id, () => {
    const { body } = render(Fixture, { props: { profileId: profile.id } });
    const control = body.match(controlClass)?.[1];
    const suffix = body.match(suffixTag);
    const suffixText = suffix?.[2].replace(/<!--[\s\S]*?-->/g, '').trim() ?? null;

    expect(control).toBeDefined();
    expect(control?.includes('ant-select-show-arrow')).toBe(ssr.arrow);
    expect(suffixText).toBe(ssr.suffix);
    expect(Boolean(suffix?.[1].includes('ant-select-suffix-loading'))).toBe(ssr.loading);
  });
}
