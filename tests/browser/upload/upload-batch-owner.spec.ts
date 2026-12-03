import reference from '../../reference/ant-design-upload-batch-owner-observation.json' with { type: 'json' };
import { expect, test } from '../test';
import { observeUploadBatchOwner, uploadBatchOwnerCases } from './upload-batch-owner-driver';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const sample of uploadBatchOwnerCases) {
  test(`Upload reads owner props at the source boundaries for ${sample.id}`, async ({ page }) => {
    const source = reference.samples.find(entry => entry.sample.id === sample.id);
    if (!source) throw new Error('Missing the source upload batch observation');
    await page.goto(`/upload-batch-owner.html?sample=${encodeURIComponent(sample.id)}`);

    const steps = await observeUploadBatchOwner(page, sample);

    expect(steps).toEqual(source.steps);
  });
}
