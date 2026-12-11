import type { Page } from '@playwright/test';
import { expect, test } from '../test';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-auto-complete-controlled-query-reference.json'
  with { type: 'json' };
import {
  actOnControlledQuery, controlledQueryProfiles, readControlledQuery, type ControlledQueryProfile
} from './auto-complete-controlled-query-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

/** Mounts the matching controlled profile through the built package. */
async function mountFixture(page: Page, profile: ControlledQueryProfile) {
  await page.goto(`/select-components-hydration.html?profile=${profile}`);
  await page.addScriptTag({ type: 'module', url: '/auto-complete-controlled-query.client.ts' });
}

for (const [profile, steps] of Object.entries(controlledQueryProfiles)) {
  test(`AutoComplete preserves the editor and suggestion query in ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    const id = profile as ControlledQueryProfile;
    const frames = reference.cases[id];
    expect(frames).toHaveLength(steps.length);
    await mountFixture(page, id);

    for (const [index, step] of steps.entries()) {
      await test.step(step, async () => {
        await actOnControlledQuery(page, step);
        const { step: recordedStep, ...frame } = frames[index];
        expect(recordedStep).toBe(step);
        await expect.poll(() => readControlledQuery(page)).toEqual(frame);
      });
    }
  });
}

test('native form reset restores suggestions for the accepted text', async ({ page }) => {
  await mountFixture(page, 'default');
  await actOnControlledQuery(page, 'focus');
  await actOnControlledQuery(page, 'type:be');
  await expect.poll(() => readControlledQuery(page)).toMatchObject({
    value: 'al', options: ['beta', 'beryl']
  });

  await page.locator('#controlled-query-form').evaluate((form: HTMLFormElement) => form.reset());
  await expect.poll(() => readControlledQuery(page)).toMatchObject({ value: 'al', open: false });
  await actOnControlledQuery(page, 'reopen');

  await expect.poll(() => readControlledQuery(page)).toMatchObject({
    value: 'al', open: true, options: ['alpha', 'alpine']
  });
});
