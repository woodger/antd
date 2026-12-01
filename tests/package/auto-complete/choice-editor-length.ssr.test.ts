import { render } from 'svelte/server';
import { describe, expect, it } from 'vitest';
import registry from '../../porting-registry';
import Fixture from '../../browser/fixtures/ChoiceEditorLengthFixture.svelte';
import reference from '../../reference/ant-design-choice-editor-length-reference.json';

describe('Selector editor length in the public package', () => {
  it('records the original release and empty diagnostic streams', () => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision
    });
    for (const sample of reference.cases) {
      expect(sample.warnings).toEqual([]);
      expect(sample.errors).toEqual([]);
      expect(sample.ssr.diagnostics).toEqual([]);
    }
  });

  for (const { profile, ssr } of reference.cases) {
    it(`renders the measured editor constraint for ${profile.id}`, () => {
      const { body } = render(Fixture, { props: { profile } });
      const field = body.match(/<(input|textarea)\b[^>]*role="combobox"[^>]*>/);
      const editor = field?.[0] ?? '';
      const limit = /\smaxlength="([^"]*)"/i.exec(editor)?.[1] ?? null;

      expect(body).toContain(`--author-length:${ssr.marker}`);
      expect(body.match(/\smaxlength=/gi) ?? []).toHaveLength(limit === null ? 0 : 1);
      expect(field?.[1]).toBe(ssr.editor);
      expect(limit).toBe(ssr.maxLength);
    });
  }
});
