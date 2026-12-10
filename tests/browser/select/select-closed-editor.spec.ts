import type { Page } from '@playwright/test';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-select-closed-editor-reference.json'
  with { type: 'json' };
import {
  actOnClosedEditor, readClosedEditor, selectClosedEditorCases, type SelectClosedEditorProfile
} from '../choice-closed-editor-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Mounts the packaged Select in the requested editor and opening mode. */
async function mountEditor(page: Page, profile: SelectClosedEditorProfile) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await page.addScriptTag({ type: 'module', url: '/select-closed-editor.client.ts' });
}

for (const [profile, { steps }] of Object.entries(selectClosedEditorCases)) {
  test(`Select honors arrow modifiers in ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const name = profile as SelectClosedEditorProfile;
    const frames = reference.cases[name];
    expect(frames.map(frame => frame.step)).toEqual(steps);

    await mountEditor(page, name);

    for (const [index, step] of steps.entries()) {
      await test.step(step, async () => {
        await actOnClosedEditor(page, step);
        const { step: _step, ...frame } = frames[index];
        await expect.poll(() => readClosedEditor(page, 'Select')).toEqual(frame);
      });
    }
  });
}

for (const [key, active] of [['ArrowUp', 'Cedar'], ['ArrowDown', 'Alpha']] as const) {
  test(`Select opens on ${active} with the plain ${key} shortcut`, async ({ page }) => {
    await mountEditor(page, 'default');
    await actOnClosedEditor(page, 'focus');
    await actOnClosedEditor(page, key);

    await expect.poll(() => readClosedEditor(page, 'Select')).toEqual({
      active, open: true, focused: true, value: '', selection: [0, 0],
      events: [['input', key, false], ['open', true], ['selector', key, true]]
    });
  });
}
