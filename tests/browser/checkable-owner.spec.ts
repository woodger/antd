import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';
import reference from '../reference/ant-design-standalone-checkable-owner.json' with { type: 'json' };
import type { renderStandaloneCheckableOwner } from './fixtures/standalone-checkable-owner.server';
import { expect, test } from './test';
import { checkableOwnerProfiles, observeCheckableOwner, type CheckableOwnerProfile }
  from './checkable-owner-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
const clientUrl = '/standalone-checkable-owner.client.ts';

for (const profile of checkableOwnerProfiles) {
  test(`${profile.id} preserves the checked owner, input identity and native form data`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: clientUrl });
    const actual = await observeCheckableOwner(page, profile);

    if (profile.id === 'radio-peers') {
      const { 'local-again': reactLocalClick, ...reactOwnedFrames } = reference.cases[profile.id];
      const { 'local-again': localClick, ...ownedFrames } = actual;
      expect(ownedFrames).toEqual(reactOwnedFrames);

      // Once released, Svelte lets the browser switch the selection between the two local radios.
      expect(localClick).toEqual({ ...reactLocalClick, checked: [true, false], submitted: ['primary'] });
    }
    else {
      expect(actual).toEqual(reference.cases[profile.id]);
    }
  });
}

test('Checkbox reports the next toggle after its owner resets a draft', async ({ page }) => {
  await page.goto('/select-components-hydration.html?profile=checkbox-controlled');
  await page.addScriptTag({ type: 'module', url: clientUrl });
  const control = page.getByRole('checkbox', { name: 'Primary choice', exact: true });
  const owner = page.getByLabel('Checkable owner');

  await control.press('Space');
  await owner.selectOption('on');
  await expect(control).toBeChecked();
  await owner.selectOption('off');
  await expect(control).not.toBeChecked();

  await control.click();

  await expect(page.locator('#checkable-owner-events'))
    .toHaveText('[["primary",true],["primary",true]]');
  await expect(page.locator('#checkable-owner-requests')).toHaveText('[true,true]');
  await expect(control).not.toBeChecked();
});

for (const profile of ['checkbox-controlled', 'radio-controlled', 'radio-button-controlled'] as const) {
  const kind = profile === 'checkbox-controlled' ? 'checkbox' : 'radio';
  test(`${profile} retains a supplied value across reset and restores its default once released`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addScriptTag({ type: 'module', url: clientUrl });
    const control = page.getByRole(kind, { name: 'Primary choice', exact: true });
    const reset = page.getByRole('button', { name: 'Reset checkable form' });
    await expect(control).not.toBeChecked();

    await reset.click();

    await expect(control).not.toBeChecked();
    await page.getByLabel('Checkable owner').selectOption('local');
    await reset.click();

    await expect(control).toBeChecked();
    await expect(page.locator('#checkable-owner-events')).toHaveText('[]');
  });

  test(`${profile} reports a rejected click once and restores the native input`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${profile}&refuse`);
    await page.addScriptTag({ type: 'module', url: clientUrl });
    const control = page.getByRole(kind, { name: 'Primary choice', exact: true });
    await expect(control).not.toBeChecked();

    await page.getByText('Primary choice', { exact: true }).click();

    await expect(control).not.toBeChecked();
    await expect(page.locator('#checkable-owner-requests')).toHaveText('[true]');
    await expect(page.locator('#checkable-owner-events')).toHaveText('[["primary",true]]');
  });
}

/** Compiles the fixture in SSR mode against the same built package as the browser. */
async function serverMarkup(profile: CheckableOwnerProfile, cacheDir: string) {
  const server = await createServer({
    configFile: fileURLToPath(new URL('./vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom', cacheDir
  });

  try {
    const url = new URL('./fixtures/standalone-checkable-owner.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(url));
    const render: typeof renderStandaloneCheckableOwner = fixture.renderStandaloneCheckableOwner;
    return render(profile);
  }
  finally {
    await server.close();
  }
}

test('Checkbox preserves a native click made before strict hydration', async ({ page }, info) => {
  const [profile] = checkableOwnerProfiles;
  const markup = await serverMarkup(profile, info.outputPath('ssr-cache'));
  await page.goto(`/select-components-hydration.html?profile=${profile.id}&hydrate`);
  const root = page.locator('#root');
  await root.evaluate((target, { body, head }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    target.innerHTML = body;
  }, markup);
  const control = page.getByRole('checkbox', { name: 'Primary choice' });
  await expect(control).toBeChecked();
  const original = await control.elementHandle();
  await control.click();

  try {
    await page.addScriptTag({ type: 'module', url: clientUrl });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(control).not.toBeChecked();
    await expect(control).toBeFocused();
    expect(await control.evaluate((node, before) => node === before, original)).toBe(true);
  }
  finally {
    await original.dispose();
  }
});
