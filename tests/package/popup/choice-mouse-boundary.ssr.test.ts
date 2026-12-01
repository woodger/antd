import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import Fixture from '../../browser/fixtures/ChoiceMouseBoundaryFixture.svelte';
import reference from '../../reference/ant-design-choice-mouse-events-observation.json';
import cascaderReference from '../../reference/ant-design-cascader-mouse-events-reference.json';

describe('Selector hover callbacks in the public package', () => {
  it('records the pinned React source and empty browser diagnostics', () => {
    const source = {
      version: registry.upstream.version, revision: registry.upstream.revision
    };
    expect(reference.reference).toMatchObject(source);
    expect(cascaderReference.reference).toMatchObject(source);
    for (const sample of [...reference.react, ...reference.additionalReact.cases, ...cascaderReference.react]) {
      expect(sample.diagnostics).toEqual([]);
    }
  });

  for (const family of ['select', 'auto-complete', 'pagination', 'cascader']) {
    it(`exposes ${family} mouse callbacks to SSR semantic styles without emitting event attributes`, () => {
      const { body } = render(Fixture, { props: { profile: { family, kind: 'default' } } });

      expect(body).toContain('--hover-handlers:both');
      expect(body).not.toMatch(/\sonmouse(?:enter|leave|over|out)\s*=/i);
    });
  }
});
