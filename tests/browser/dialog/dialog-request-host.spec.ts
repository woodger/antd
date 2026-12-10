import observation from '../../reference/ant-design-dialog-request-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  armDialogRequest, dialogRequestHostClass, dialogRequestIds as ids, dialogRequestProfiles,
  isImageRequest, openRequestPanel, performDialogRequest, readDialogRequest,
  type DialogRequestProfile
} from './dialog-request-host-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

type Frame = Awaited<ReturnType<typeof readDialogRequest>>;
type Sample = (typeof observation.cases)[number]['samples'][number];

/** Сравнивает переезд, DOM-состояние и callback с учётом нативной модальности. */
function expectRequest(profile: DialogRequestProfile, before: Frame, after: Frame, sample: Sample) {
  expect(after.events).toEqual(sample.after.events);
  expect(after.lifecycle.slice(before.lifecycle.length)).toEqual(
    sample.after.lifecycle.slice(sample.before.lifecycle.length)
  );
  const wantsBinding = !isImageRequest(profile) && profile.action !== 'ok';
  expect(after.binding.slice(before.binding.length)).toEqual(wantsBinding ? [false] : []);
  expect(after.visible).toBe(sample.after.visible);

  if (!sample.after.visible) return;
  expect(after.host).toBe(sample.after.host);
  expect(after.same).toBe(sample.after.same);
  expect(after.transform).toEqual(sample.after.transform);
  expect(after.draft?.text).toBe(sample.after.draft?.text);
  if (sample.after.same) expect(after.draft?.selection).toEqual(sample.after.draft?.selection);

  // Нативный диалог удерживает фокус, даже если React оставляет его вне нового окна.
  if (isImageRequest(profile) || !sample.after.same) {
    expect(after.focus).toMatch(/^(dialog|draft)$/);
  }
  else {
    expect(after.focus).toBe(sample.after.focus);
  }

  const body = profile.family === 'Drawer' && profile.setting === 'provider';
  for (const [, arity, argumentIsBody] of after.lookups) {
    expect([arity, argumentIsBody]).toEqual(body ? [1, true] : [0, false]);
  }
  if (!sample.after.same && profile.setting !== 'selector') {
    expect(after.lookups.at(-1)?.[0]).toBe(sample.after.host);
  }
}

for (const entry of observation.cases) {
  const profile = dialogRequestProfiles.find(candidate => candidate.id === entry.profile.id);
  if (!profile) throw new Error('Unknown dialog request profile ' + entry.profile.id);

  test(profile.id + ' resolves the destination after a dialog request', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'dialog-request-host', profile: profile.id });
    await page.goto('/?' + query);
    await openRequestPanel(page, profile);

    const panel = page.locator('dialog.' + dialogRequestHostClass);
    const opener = page.locator('#' + ids.open);
    const lifecycle = page.locator('#' + ids.lifecycle);
    await expect(panel).toBeVisible();
    await expect(lifecycle).toHaveText('[true]');
    for (const [index, sample] of entry.samples.entries()) {
      const original = await armDialogRequest(page, profile, index);
      try {
        const before = await readDialogRequest(page, original);
        expect(before.host).toBe(sample.before.host);
        expect(before.visible).toBe(true);
        expect(before.same).toBe(true);
        expect(before.focus).toBe(isImageRequest(profile) ? 'dialog' : 'draft');
        expect(before.transform).toEqual(sample.before.transform);
        expect(before.draft).toEqual(sample.before.draft);
        expect(before.events).toEqual(sample.before.events);

        await performDialogRequest(page, profile.action);
        const after = await readDialogRequest(page, original);
        expectRequest(profile, before, after, sample);
      }
      finally {
        await original.dispose();
      }
    }

    if (profile.update === 'unmount') {
      await expect(panel).toHaveCount(0);
    }
    else if (profile.update === 'accept') {
      await expect(panel).toBeHidden();
      await expect(opener).toBeFocused();
    }
    else if (!profile.initiallyOpen) {
      const opened = JSON.parse(await lifecycle.innerText());
      await page.locator('#' + ids.close).evaluate((button: HTMLButtonElement) => button.click());
      await expect(panel).toBeHidden();
      await expect(opener).toBeFocused();
      await expect(lifecycle).toHaveText(JSON.stringify([...opened, false]));
    }
  });
}
