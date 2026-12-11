import observation from '../../reference/ant-design-mentions-request-host-observation.json'
  with { type: 'json' };
import { expect, test } from '../test';
import {
  armMentionRequest,
  mentionRequestProfiles,
  performMentionRequest,
  prepareMentionRequest,
  readMentionRequest,
  releaseMentionRequest
} from './mentions-request-host-driver';

test.use({
  viewport: observation.reference.viewport,
  reducedMotion: 'reduce',
  locale: observation.reference.locale,
  timezoneId: observation.reference.timeZone
});

for (const sample of observation.cases) {
  const profile = mentionRequestProfiles.find(profile => profile.id === sample.profile.id);
  if (!profile) throw new Error('Unknown Mentions request profile ' + sample.profile.id);

  test(sample.profile.id + ' resolves the Mentions host and keeps the editor', async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'mentions-request-host', case: profile.id });
    await page.goto('/?' + query);

    const nodes = await prepareMentionRequest(page);
    try {
      if (profile.prime) await performMentionRequest(page, profile);
      await expect.poll(() => readMentionRequest(page, nodes)).toEqual(sample.before);
      await armMentionRequest(page, profile);
      await expect.poll(() => readMentionRequest(page, nodes)).toEqual(sample.before);

      await performMentionRequest(page, profile);
      await expect.poll(() => readMentionRequest(page, nodes)).toEqual(sample.after);
      if (!sample.after.same) {
        expect(await nodes.popup.evaluate(node => node.isConnected)).toBe(false);
      }
    }
    finally {
      await releaseMentionRequest(nodes);
    }
  });
}
