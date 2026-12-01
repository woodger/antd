import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import Fixture from '../../browser/fixtures/ChoiceFocusActionFixture.svelte';
import reference from '../../reference/ant-design-choice-focus-action-reference.json';

describe('Selector focus action in the public package', () => {
  it('records the pinned source and browser diagnostics', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision
    });
    for (const sample of reference.cases) {
      expect(sample.warnings).toEqual([]);
      expect(sample.errors).toEqual([]);
    }
  });

  for (const { profile, ssr } of reference.cases) {
    it(`keeps focus-driven opening browser-only for ${profile.id}`, () => {
      const { body } = render(Fixture, { props: { profile } });
      const expanded = /aria-expanded="([^"]+)"/.exec(body)?.[1] ?? null;
      const marker = /--focus-action:([^";]+)/.exec(body)?.[1] ?? null;

      expect(body).not.toMatch(/\sshowaction=/i);
      expect(body).not.toMatch(/class="[^"]*ant-select-dropdown(?:\s|")/);
      expect(body).toMatch(/id="focus-events"[^>]*>\[\]<\/output>/);
      expect(expanded).toBe(ssr.expanded);
      expect(marker).toBe(ssr.marker);
    });
  }
});
