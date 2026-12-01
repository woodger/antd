import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import Fixture from '../../browser/fixtures/ChoicePopupStyleFixture.svelte';
import reference from '../../reference/ant-design-choice-popup-style-reference.json';

describe('Select popup style in the public package', () => {
  it('pins the measurements to the original release and verifies diagnostics', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision
    });
    for (const sample of reference.cases) {
      expect(sample.errors).toEqual([]);
      expect(sample.warnings).toEqual([]);
    }
  });

  for (const { profile, ssr } of reference.cases) {
    it(`consumes popupStyle in SSR for ${profile.id}`, () => {
      const { body } = render(Fixture, { props: { profile } });

      expect(body).not.toMatch(/\spopupstyle=/i);
      expect(body).not.toMatch(/class="[^"]*ant-select-dropdown(?:\s|")/);
      if (ssr.marker !== null) {
        expect(body).toContain(`--author-popup:${ssr.marker}`);
        expect(body).toContain(`role="combobox"`);
      }
    });
  }
});
