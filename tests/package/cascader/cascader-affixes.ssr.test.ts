import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/CascaderAffixFixtures.svelte';
import reference from '../../reference/ant-design-cascader-affix-reference.json'
  with { type: 'json' };

const controlClass = /<div\b[^>]*class="([^"]*\baffix-probe\b[^"]*)"[^>]*>/;
const affixTag = /<(?:div|span)\b[^>]*class="[^"]*\baffix-slot\b[^"]*"[^>]*>/;
const clearButton = /(<button\b[^>]*class="[^"]*\bant-select-clear\b[^"]*"[^>]*>)([\s\S]*?)<\/button>/;

for (const { profile, dom, ssr } of reference.matrix) {
  it('renders the Cascader affix server contract for ' + profile.id, () => {
    const { body } = render(Fixture, { props: { profile } });
    const expected = ssr ?? dom;
    const classes = body.match(controlClass)?.[1]?.split(/\s+/) ?? [];
    const suffix = body.match(affixTag)?.[0];
    const clear = body.match(clearButton);
    const legacy = profile.variant === 'default' || profile.variant === 'null';

    expect(classes).toContain('affix-probe');
    expect(classes.includes('ant-select-show-arrow')).toBe(expected.arrow);
    if (expected.suffix) {
      expect(suffix).toMatch(legacy ? /^<span\b/ : /^<div\b/);
      expect(suffix).toContain('--affix-slot:applied');
      expect(suffix?.includes('ant-select-suffix-loading')).toBe(expected.suffix.loadingClass);
    }
    else {
      expect(suffix).toBeUndefined();
    }
    if (expected.suffix?.info) {
      const payload = encodeURIComponent(JSON.stringify(expected.suffix.info));
      expect(body).toContain('data-affix-info="' + payload + '"');
    }
    if (expected.suffix?.part) expect(body).toContain('data-affix-part');
    expect(body.includes('data-affix-feedback')).toBe(Boolean(expected.suffix?.feedback));
    if (expected.clear) {
      const text = clear?.[2]?.replace(/<!--[\s\S]*?-->/g, '').trim();
      expect(clear?.[1]).toContain('aria-label="' + expected.clear.label + '"');
      expect(text).toBe(expected.clear.text);
    }
    else {
      expect(clear).toBeNull();
    }
  });
}
