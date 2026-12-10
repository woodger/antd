import observation from '../../reference/ant-design-choice-visibility-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  armChoiceVisibility, choiceVisibilityIds, choiceVisibilityPanelClass, choiceVisibilityProfiles,
  initializeChoiceVisibility, performChoiceVisibilityRequest, readChoiceVisibility
} from './choice-visibility-host-driver';

test.use({
  viewport: observation.reference.viewport,
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone,
  reducedMotion: 'reduce'
});

type Frame = Awaited<ReturnType<typeof readChoiceVisibility>>;

/** Сопоставляет открытый список и редактор, сохраняя нативные правила скрытого DOM. */
function visibleState({ resolvedHosts: _lookups, host, ...frame }: Frame) {
  return { ...frame, visibleHost: frame.popupVisible ? host : null };
}

for (const sample of observation.cases) {
  const profile = choiceVisibilityProfiles.find(candidate => candidate.id === sample.profile.id);
  if (!profile) throw new Error('Unknown choice visibility profile ' + sample.profile.id);

  test(profile.id + ' compares the list after a visibility request', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'choice-visibility-host', profile: profile.id });
    await page.goto('/?' + query);
    await initializeChoiceVisibility(page, profile);

    const editor = page.getByRole('combobox');
    const panel = page.locator('.' + choiceVisibilityPanelClass);
    const initial = await readChoiceVisibility(page);
    const retainsPanel = profile.phase === 'retained' && (profile.family !== 'Select' || profile.custom);
    expect(visibleState(initial)).toEqual(visibleState(sample.initial));
    if (profile.phase === 'lazy') expect(initial.resolvedHosts).toEqual([]);
    if (retainsPanel) {
      await expect(panel).toBeAttached();
      expect(initial.host).toBe(choiceVisibilityIds.first);
    }
    let expectedHiddenHost = initial.host;
    const originalPanel = await panel.count() ? await panel.elementHandle() : null;
    const originalEditor = await editor.elementHandle();
    try {
      for (const [index, request] of sample.requests.entries()) {
        await armChoiceVisibility(page, profile, index);
        expect(visibleState(await readChoiceVisibility(page))).toEqual(visibleState(request.before));

        await performChoiceVisibilityRequest(page, profile.action);
        const after = await readChoiceVisibility(page);
        expect(visibleState(after)).toEqual(visibleState(request.after));
        if (profile.phase === 'lazy') expect(after.resolvedHosts).toEqual([]);
        if (profile.mode === 'unmount') {
          await expect(editor).toHaveCount(0);
          await expect(panel).toHaveCount(0);
        }
        else {
          expect(await editor.evaluate((node, former) => node === former, originalEditor)).toBe(true);
        }
        if (retainsPanel) {
          expectedHiddenHost = request.after.resolvedHosts.at(-1) ?? expectedHiddenHost;
          expect(after.host).toBe(expectedHiddenHost);
        }
        if (retainsPanel || request.after.popupVisible) {
          expect(await panel.evaluate((node, former) => node === former, originalPanel)).toBe(true);
        }
      }
    }
    finally {
      await originalPanel?.dispose();
      await originalEditor.dispose();
    }
  });
}
