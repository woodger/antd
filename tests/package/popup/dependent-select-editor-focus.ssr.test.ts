import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import Fixture from '../../browser/fixtures/DependentSelectEditorFocusFixture.svelte';
import reference from '../../reference/ant-design-dependent-select-editor-focus-observation.json';
import focusEvents from '../../reference/ant-design-cascader-focus-events-reference.json';

describe('Selector editor focus in the public package', () => {
  it('records the pinned original package and empty diagnostics', () => {
    const source = { version: registry.upstream.version, revision: registry.upstream.revision };

    expect(reference.reference).toMatchObject(source);
    expect(focusEvents.reference).toMatchObject(source);
    for (const sample of [...reference.react, ...focusEvents.cases]) {
      expect(sample.diagnostics).toEqual([]);
    }
  });

  for (const { profile, ssr, frames } of reference.react) {
    it(`renders the original focus attributes for ${profile.family}/${profile.kind}`, () => {
      const { body } = render(Fixture, { props: { profile } });
      const editor = /<(input|textarea|button)\b[^>]*\bid="focus-owner-field"[^>]*>/i.exec(body);

      expect(editor?.[1]).toBe(frames[0]?.tag);
      expect(/\sautofocus(?:[=\s>])/.test(editor?.[0] ?? '')).toBe(ssr.autofocus);
      expect(/\stabindex="([^"]*)"/.exec(editor?.[0] ?? '')?.[1]).toBe(ssr.tabindex);
      if (profile.kind === 'default-open') {
        expect(body).toMatch(/<div\b(?=[^>]*popover="manual")(?=[^>]*\bhidden(?:\s|=|>))[^>]*>/);
      }
    });
  }
});
