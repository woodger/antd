import registry from '../../porting-registry';
import reference from '../../reference/ant-design-card-action-icons.json' with { type: 'json' };
import {
  cardActionProfiles, observeCardActionIcons, setCardActionNamespace, snapshotCardActions
} from './card-action-icon-driver';
import { expect, test } from '../test';

const { viewport, locale, timeZone: timezoneId } = reference.reference;
test.use({ viewport, locale, timezoneId });

for (const profile of cardActionProfiles) {
  test(`matches React Card action icons in ${profile.id}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision,
      profiles: cardActionProfiles, repeat: 2
    });
    await page.goto(`/?fixture=card-action-icons&profile=${profile.id}`);

    const { freshDestination, ...live } = reference.samples[profile.id];
    // The previous class keeps styles in React's live cache. A fresh provider shows the active rules.
    expect(live.after.actions.find(action => action.kind === 'previous')?.fillsCell).toBe(true);
    expect(freshDestination.actions.find(action => action.kind === 'previous')?.fillsCell).toBe(false);
    expect(await observeCardActionIcons(page)).toEqual({ ...live, after: freshDestination });

    const stylesheet = page.locator('style[data-ant-svelte-theme^="card-action-icons:"]');
    await expect(stylesheet).toHaveCount(1);
    await expect(stylesheet).toHaveJSProperty('nonce', 'card-action-nonce');
    await setCardActionNamespace(page, 'anticon');

    const card = page.locator('#card-action-surface');
    const { actions } = await snapshotCardActions(card, 'anticon');
    expect(actions.find(action => action.kind === 'standard')).toMatchObject({
      inlineBlock: true, fillsCell: true
    });
    await expect(stylesheet).toHaveCount(0);
    await expect(card.getByRole('button', { name: 'Apply action' })).toBeFocused();
  });
}

test('uses the packaged action selectors with zeroRuntime', async ({ page }) => {
  await page.goto('/?fixture=card-action-icons&zero-runtime');
  const card = page.locator('#card-action-surface');
  const action = card.locator('[data-card-action-kind="current"]');
  const link = card.locator('[data-card-action-kind="link"]');
  await expect(action).toHaveCSS('display', 'inline-block');

  await setCardActionNamespace(page, 'glyph');

  await expect(action).toHaveClass('glyph');
  const { actions } = await snapshotCardActions(card, 'glyph');
  expect(actions.find(action => action.kind === 'standard')).toMatchObject({
    inlineBlock: false, fillsCell: false
  });
  await expect(link).toHaveCSS('display', 'inline-block');
  await expect(page.locator('style[data-ant-svelte-theme^="card-action-icons:"]')).toHaveCount(0);
  await expect(page.locator('style[data-ant-svelte-theme="icon-prefix:glyph"]')).toHaveCount(0);
});

test('applies action styles within the owning Card and provider', async ({ page }) => {
  await page.goto('/?fixture=card-action-icons&nested');
  const nested = page.locator('#card-action-nested');
  const { actions } = await snapshotCardActions(nested, 'inner-glyph');

  expect(actions.find(action => action.kind === 'nested')).toMatchObject({
    inlineBlock: true, fillsCell: true
  });
  expect(actions.find(action => action.kind === 'previous')).toMatchObject({
    inlineBlock: false, fillsCell: false
  });

  await setCardActionNamespace(page, 'anticon');

  await expect(nested.locator('[data-card-action-kind="standard"]'))
    .toHaveCSS('color', 'rgb(82, 100, 119)');
});
