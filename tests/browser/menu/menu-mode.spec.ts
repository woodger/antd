import { expect, test } from '../test';
import {
  menuModeProfiles, menuModeViewport, performMenuModeStep, readMenuModeFrame, settleMenuMode,
  trackMenuModePopups
} from '../fixtures/menu-mode-cases';
import source from '../../reference/ant-design-menu-mode-reference.json' with { type: 'json' };

test.use({ viewport: menuModeViewport });

const cases: Record<string, unknown[]> = source.cases;

for (const profile of menuModeProfiles) {
  test(`Menu commits mode and disclosure together for ${profile.id}`, async ({ page }) => {
    await page.addInitScript(trackMenuModePopups);
    await page.goto(`/?fixture=menu-mode&profile=${profile.id}`);

    const frames = cases[profile.id];
    expect(frames).toHaveLength(profile.steps.length + 1);
    await expect(page.locator('#mode-menu')).toBeVisible();
    await settleMenuMode(page);
    const readFrame = () => readMenuModeFrame(page);
    await expect.poll(readFrame).toEqual(frames[0]);

    for (const [index, step] of profile.steps.entries()) {
      await performMenuModeStep(page, step);
      await settleMenuMode(page);
      await expect.poll(readFrame, { message: step }).toEqual(frames[index + 1]);
    }
  });
}
