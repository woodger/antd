import reference from '../../reference/ant-design-tabs-focus-announcement-reference.json'
  with { type: 'json' };
import registry from '../../porting-registry';
import { expect, test } from '../test';
import { observeTabsFocus, tabsFocusProfiles, type TabsFocusProfile }
  from './tabs-focus-announcement-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

type Frames = Awaited<ReturnType<typeof observeTabsFocus>>;
const sourceFrames: Record<string, Frames> = reference.cases;

/** Applies the native tab stop and keeps ordinal text outside the tab's accessible name. */
function expectedFrames(profile: TabsFocusProfile) {
  const frames = sourceFrames[profile.id];
  if (profile.disabled) {
    expect(frames.find(frame => frame.action === 'End')?.announcement).toBe('Tab 5 of 3');
  }

  return frames.map(frame => {
    const position = frame.enabled.indexOf(frame.focus) + 1;
    const announcement = profile.disabled && frame.announcement
      ? `Tab ${position} of ${frame.enabled.length}`
      : frame.announcement;
    return {
      ...frame, announcement, regionInsideTab: false, tabStop: position ? frame.focus : frame.selected
    };
  });
}

for (const profile of tabsFocusProfiles) {
  test(`Tabs announces keyboard focus for ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/tabs-focus-announcement.client.ts' });

    const root = page.locator('#focus-study');
    const status = root.getByRole('status');
    await expect(status).toBeEmpty();
    await expect(status).toHaveAttribute('aria-atomic', 'true');
    await expect(root.getByRole('tablist').getByRole('status')).toHaveCount(0);
    const original = await status.elementHandle();

    const frames = await observeTabsFocus(page, profile);
    expect(frames).toEqual(expectedFrames(profile));
    expect(await status.evaluate((node, before) => node === before, original)).toBe(true);

    const final = frames.at(-1);
    if (final?.announcement) {
      const focused = root.locator(`[role="tab"][data-tabs-key="${final.focus}"]`);
      await expect(focused).toHaveAccessibleName(`Section ${final.focus.slice(1)}`);
      expect(await status.ariaSnapshot()).toContain(final.announcement);
    }
  });
}
