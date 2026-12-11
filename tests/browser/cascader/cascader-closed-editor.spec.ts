import registry from '../../porting-registry';
import reference from '../../reference/ant-design-cascader-closed-editor-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  actOnClosedEditor, closedEditorCases, readClosedEditor, type ClosedEditorProfile
} from '../choice-closed-editor-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const [profile, { steps }] of Object.entries(closedEditorCases)) {
  test(`Cascader handles closed editor keys in ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const frames = reference.cases[profile as ClosedEditorProfile];
    expect(frames.map(frame => frame.step)).toEqual(steps);

    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: '/cascader-closed-editor.client.ts' });

    for (const [index, step] of steps.entries()) {
      await test.step(step, async () => {
        await actOnClosedEditor(page, step);
        const { step: _step, ...frame } = frames[index];
        // The native input prevents caret movement during a handled opening arrow.
        if (step === 'ArrowDown' && (profile === 'default' || profile === 'readonly')) {
          expect(frame.events.at(-1)).toEqual(['selector', step, false]);
          frame.events = [...frame.events.slice(0, -1), ['selector', step, true]];
        }
        await expect.poll(() => readClosedEditor(page, 'Cascader')).toEqual(frame);
      });
    }
  });
}
