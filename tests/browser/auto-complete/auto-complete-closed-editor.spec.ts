import registry from '../../porting-registry';
import reference from '../../reference/ant-design-auto-complete-closed-editor-reference.json'
  with { type: 'json' };
import {
  actOnClosedEditor, autoCompleteClosedEditorCases, readClosedEditor,
  type AutoCompleteClosedEditorProfile
} from '../choice-closed-editor-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const [profile, { steps }] of Object.entries(autoCompleteClosedEditorCases)) {
  test(`AutoComplete handles closed editor keys in ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const frames = reference.cases[profile as AutoCompleteClosedEditorProfile];
    expect(frames.map(frame => frame.step)).toEqual(steps);

    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/auto-complete-closed-editor.client.ts' });

    for (const [index, step] of steps.entries()) {
      await test.step(step, async () => {
        await actOnClosedEditor(page, step);
        const { step: _step, ...frame } = frames[index];
        await expect.poll(() => readClosedEditor(page, 'AutoComplete')).toEqual(frame);
      });
    }
  });
}
