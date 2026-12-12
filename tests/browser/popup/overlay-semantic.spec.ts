import { expect, test } from '../test';
import { semanticCases } from './overlay-semantic-reference';

for (const { name, calls } of semanticCases) {
  test(`${name} shares callback inputs until the owner adds local slots`, async ({ page }) => {
    await page.goto(`/?fixture=overlay-semantic&name=${name}`);
    const inspect = page.getByRole('button', { name: 'Inspect calls' });
    const log = page.getByLabel('Semantic calls');

    await inspect.click();
    expect(JSON.parse(await log.innerText())).toEqual(calls.slice(0, 2));

    await page.getByLabel('Use local slots').check();
    await inspect.click();

    expect(JSON.parse(await log.innerText())).toEqual(calls);
  });
}
