import reference from '../../reference/ant-design-form-merge-metadata-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';
import { formMergeCases, observeFormMerge } from './form-merge-metadata-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone });

for (const sample of formMergeCases) {
  test(`Form setFieldsValue metadata matches Ant Design after the ${sample.id} merge`, async ({
    page
  }) => {
    await page.goto('/?fixture=form-merge-metadata');

    const observation = await observeFormMerge(page, sample);

    expect({ id: sample.id, ...observation }).toEqual(
      reference.samples.find(({ id }) => id === sample.id)
    );
  });
}
