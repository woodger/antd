import reference from '../../reference/ant-design-tag-rich-content-reference.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeTagRichContent, tagRichContentProfiles } from './tag-rich-content-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const profile of tagRichContentProfiles) {
  const capture = reference.cases.find(entry => entry.profile === profile.id);
  if (!capture) {
    throw new Error(`Missing the published Tag measurement for ${profile.id}`);
  }

  test(`Tag matches composed children, graphics and selections for ${profile.id}`, async ({ page }) => {
    await page.goto(`/tag-rich-content.html?case=${profile.id}`);
    const icon = page.locator('#tag-rich-primary .ant-tag-icon');
    await expect(icon).toHaveAttribute('aria-hidden', 'true');
    await expect(icon).toHaveAttribute('inert', '');
    await expect(page.locator('[data-tag-edge="empty-icon"] .ant-tag-icon')).toHaveCount(0);

    const comparison = await observeTagRichContent(page);
    expect(comparison).toEqual({ frames: capture.frames, sameNodes: capture.sameNodes });
  });
}
