import registry from '../../porting-registry';
import reference from '../../reference/ant-design-image-open-owner-reference.json'
  with { type: 'json' };
import { imageOne, imageTwo } from '../fixtures/image-data';
import { expect, test } from '../test';

test.use({ locale: reference.reference.locale, timezoneId: reference.reference.timeZone });

const batchedGroup = reference.cases.find(sample => sample.component === 'group'
  && sample.owner === 'batched');
if (!batchedGroup) {
  throw new Error('Missing the batched React PreviewGroup reference');
}

for (const sample of reference.cases) {
  const { component, owner } = sample;
  const name = component === 'group' ? 'Image.PreviewGroup' : 'Image';
  // React 6.6.8 resets the clicked index when its owner flushes open synchronously.
  // The batched capture records the intended selection and its matching close index.
  const { opened, closed, reopened } = component === 'group' && owner === 'sync'
    ? batchedGroup : sample;

  test(`${name} preserves thumbnail activation with a ${owner} owner update`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/?fixture=image-open-owner&component=${component}&owner=${owner}`);
    const fixture = page.locator('#image-open-owner-fixture');
    const trigger = fixture.getByRole('button', { name: 'Second photo', exact: true });
    const viewer = page.getByRole('dialog');
    const image = viewer.locator('img.ant-image-preview-img');
    const counter = viewer.locator('.ant-image-preview-progress');
    const events = fixture.locator('#image-open-owner-events');

    await trigger.click();

    await expect(fixture).toHaveAttribute('data-revision', '1');
    await expect(events).toHaveText(JSON.stringify(opened.events));
    if (!opened.selection) {
      await expect(trigger).toHaveCount(0);
      await expect(viewer).toHaveCount(0);
      return;
    }

    await expect(viewer).toBeVisible();
    await expect(image).toHaveAttribute('src', opened.selection.image === 'first' ? imageOne : imageTwo);
    if (opened.selection.count === null) {
      await expect(counter).toHaveCount(0);
    }
    else {
      await expect(counter).toHaveText(opened.selection.count);
    }

    await viewer.getByRole('button', { name: 'Close', exact: true }).click();

    await expect(viewer).toBeHidden();
    await expect(trigger).toBeFocused();
    await expect(events).toHaveText(JSON.stringify(closed));
    if (!reopened) {
      return;
    }

    await fixture.getByRole('button', { name: 'Open preview', exact: true }).click();

    await expect(viewer).toBeVisible();
    const { selection } = reopened;
    await expect(image).toHaveAttribute('src', selection.image === 'first' ? imageOne : imageTwo);
    await expect(counter).toHaveText(selection.count);
    await expect(events).toHaveText(JSON.stringify(reopened.events));
  });
}
