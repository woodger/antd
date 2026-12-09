import { expect, test } from '../test';
import source from '../../reference/ant-design-table-ordinary-scroll-reference.json' with {
  type: 'json'
};
import {
  ordinaryScrollCases, ordinaryScrollObservation, ordinaryScrollProfiles
} from './table-ordinary-scroll-driver';

test.use({ viewport: source.reference.viewport, locale: 'en-US' });

for (const profile of ordinaryScrollProfiles) {
  test(`ordinary Table scrolls to a row in the ${profile} profile`, async ({ page }) => {
    await page.goto(`/table-ordinary-scroll.html?profile=${profile}`);
    const { key, clip, edge, measureBody } = ordinaryScrollCases[profile];
    const { before, after } = source.cases[profile];
    const observation = { rootId: 'table-ordinary-scroll-fixture', key, clip, edge, measureBody };
    const button = page.getByRole('button', { name: 'Scroll to record', exact: true });
    await expect(page.locator(`[data-row-key="${key}"]`)).toHaveCount(1);
    expect(await page.evaluate(ordinaryScrollObservation, observation)).toEqual(before);

    await button.click();

    await expect.poll(() => page.evaluate(ordinaryScrollObservation, observation)).toEqual(after);
    await expect(button).toBeFocused();
  });
}
