import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import Fixture from '../../browser/fixtures/ChoiceEditorFocusFixture.svelte';
import reference from '../../reference/ant-design-choice-editor-focus-settings-observation.json';

describe('Selector editor focus settings in the public package', () => {
  it('records the pinned source and original browser diagnostic streams', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision
    });
    for (const sample of reference.react) {
      expect(sample.warnings).toEqual([]);
      expect(sample.errors).toEqual([]);
    }
    expect(reference.additionalReact.diagnostics).toEqual([]);
  });

  const profiles = [
    ...reference.react.map(({ profile, ssr, frames }) => ({ profile, ssr, tag: frames[0]?.tag })),
    ...reference.additionalReact.captures.filter(result => !result.sameAfterHydrate)
      .map(({ profile, ssr, mount }) => ({ profile, ssr, tag: mount.tag }))
  ];
  for (const { profile, ssr, tag } of profiles) {
    it(`renders the original editor's focus attributes for ${profile.family}-${profile.kind}`, () => {
      const { body } = render(Fixture, { props: { profile } });
      const editor = /<(input|textarea)\b[^>]*\bid="settings-field"[^>]*>/i.exec(body);

      expect(editor?.[1]).toBe(tag);
      expect(/\sautofocus(?:[=\s>])/.test(editor?.[0] ?? '')).toBe(ssr.autofocus);
      expect(/\stabindex="([^"]*)"/.exec(editor?.[0] ?? '')?.[1]).toBe(ssr.tabindex);
    });
  }
});
