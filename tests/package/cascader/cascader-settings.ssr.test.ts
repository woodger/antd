import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import Fixture from '../../browser/fixtures/CascaderSettingsFixtures.svelte';
import reference from '../../reference/ant-design-cascader-settings-reference.json'
  with { type: 'json' };

const controlTag = /<div\b[^>]*class="[^"]*\bsettings-probe\b[^"]*"[^>]*>/;
const editorTag = /<(?:input|textarea)\b[^>]*role="combobox"[^>]*>/;
const settingsAttributes = /\s(?:maxcount|maxlength|showscrollbar|popupstyle)=/i;

for (const { profile, ssr } of reference.cases) {
  it('keeps the Cascader selector settings at the component boundary for ' + profile.id, () => {
    const { body } = render(Fixture, { props: { profile } });
    const control = body.match(controlTag)?.[0];
    const editor = body.match(editorTag)?.[0];
    const element = ssr.editor.toLowerCase();
    const length = editor?.match(/\smaxlength="([^"]*)"/i)?.[1] ?? null;

    expect(control).toContain('--settings:' + ssr.rootSettings);
    expect(control).not.toMatch(settingsAttributes);
    expect(editor).toContain('<' + element);
    expect(length).toBe(ssr.nativeLength);
    expect(editor).toContain('aria-expanded="' + Boolean(profile.defaultOpen) + '"');
    if (ssr.query) {
      expect(body).toContain(ssr.query);
    }
    if (profile.popupStyle) {
      expect(body).toContain('--semantic-popup:present');
      expect(body).not.toContain('--ignored-popup:inherited');
    }
  });
}
