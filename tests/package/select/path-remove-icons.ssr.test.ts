import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/PathRemoveIconsFixture.svelte';
import reference from '../../reference/ant-design-path-remove-icons-reference.json' with { type: 'json' };

/** Reads the generated tag markup inside each owner without relying on a browser DOM. */
function readTags(body: string) {
  return Array.from(body.matchAll(/data-path-owner="([^"]+)"([\s\S]*?)(?=data-path-owner="|$)/g),
    ([, owner, html]) => ({
      owner,
      custom: [...html.matchAll(/<span\b[^>]*\bdata-path-custom\b/g)].length,
      remove: Array.from(html.matchAll(
        /(<button\b[^>]*data-ant-(?:path|tree)-choice-selection-item-remove[^>]*>)([\s\S]*?)<\/button>/g
      ), ([, attributes, icon]) => ({
        label: attributes.match(/aria-label="Remove ([^"]+)"/)?.[1],
        text: icon.replace(/<!--[\s\S]*?-->|<[^>]*>/g, '').trim(),
        builtin: /<path\b[^>]*\bd="m6 6 12 12M6 18 18 6"/.test(icon),
        authored: icon.includes('data-path-remove-authored'),
        fallback: icon.includes('ant-select-selection-item-remove-icon')
          && icon.includes('probe-remove-icon')
      }))
    }));
}

for (const source of reference.cases) {
  it('matches tag removal content and callbacks during SSR for ' + source.profile, () => {
    const calls = new Set<string>();
    const { body } = render(Fixture, { props: { profile: source.profile, calls } });

    expect(readTags(body)).toEqual(source.ssr);
    expect([...calls].sort()).toEqual(source.ssrCalls);
  });
}
