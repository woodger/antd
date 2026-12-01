import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import CascaderPathIdentityFixture from '../../browser/fixtures/CascaderPathIdentityFixture.svelte';

describe('Cascader path identity in the public package', () => {
  it.each([
    { profile: 'mixed', value: '0', labels: ['Numeric zero', 'Text zero'] },
    { profile: 'empty', value: '', labels: ['Null value', 'Empty value'] }
  ] as const)('renders both $profile rows and preserves the tag values', ({ profile, value, labels }) => {
    const visible = render(CascaderPathIdentityFixture, { props: { profile, selected: true } }).body;
    const compact = render(CascaderPathIdentityFixture, { props: {
      profile, selected: true, maxTagCount: 0
    } }).body;

    const rows = visible.match(/<button\b[^>]*role="menuitemcheckbox"[^>]*>/g) ?? [];
    const ids = rows.map(row => row.match(/\sid="([^"]+)"/)?.[1]);
    const uniqueIds = new Set(ids);
    expect(rows).toHaveLength(2);
    expect(uniqueIds.size).toBe(2);
    expect(ids.every(Boolean)).toBe(true);
    expect(rows.every(row => row.includes('aria-checked="true"'))).toBe(true);
    expect(visible.split(`data-identity-tag="${value}"`)).toHaveLength(3);
    for (const label of labels) {
      expect(compact).toContain(`data-identity-omitted="${value}">${label}`);
    }
  });
});
