import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-select-option-producer-reference.json'
  with { type: 'json' };
import type { renderOptionProducer } from '../fixtures/select-option-producer.server';
import { expect, test } from '../test';
import { observeOptionProducer, optionProducerProfiles, type OptionProducerProfile }
  from './select-option-producer-driver';

const { viewport, locale, timeZone } = reference.reference;
test.use({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });

/** Selects the known content, option metadata and selection behavior of one profile. */
function expectedOptionProducer(profile: OptionProducerProfile) {
  const entry = reference.cases.find(sample => sample.profile === profile.id);
  if (!entry) {
    throw new Error('Missing the upstream option producer capture for ' + profile.id);
  }

  const { profile: _, ...states } = entry;
  return states;
}

for (const profile of optionProducerProfiles) {
  test(`matches the source option producer during search and selection in ${profile.id}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?case=${profile.id}`);
    await page.addScriptTag({ type: 'module', url: '/select-option-producer.client.ts' });

    expect(await observeOptionProducer(page, profile)).toEqual(expectedOptionProducer(profile));
  });
}

/** Compiles the fixture on the server against the built package in an isolated cache. */
async function serverMarkup(profile: OptionProducerProfile) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-option-producer-'));
  let server: ViteDevServer | undefined;

  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const path = fileURLToPath(new URL('../fixtures/select-option-producer.server.ts', import.meta.url));
    const fixture = await server.ssrLoadModule(path);
    const render: typeof renderOptionProducer = fixture.renderOptionProducer;
    const { body, head } = render(profile);
    return { body, head };
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true });
  }
}

test('hydrates the AutoComplete editor before it runs the option producer', async ({ page }) => {
  const profile = optionProducerProfiles[3];
  const markup = await serverMarkup(profile);
  await page.goto(`/select-components-hydration.html?case=${profile.id}&hydrate`);
  await page.evaluate(({ body, head }) => {
    const host = document.getElementById('root');
    if (!host) throw new Error('Missing the option producer hydration host');
    document.head.insertAdjacentHTML('beforeend', head);
    host.innerHTML = body;
  }, markup);

  const input = page.getByRole('combobox', { name: 'Computed option', exact: true });
  const original = await input.elementHandle();
  await input.focus();

  try {
    await page.addScriptTag({ type: 'module', url: '/select-option-producer.client.ts' });
    await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');
    await expect(input).toBeFocused();
    expect(await input.evaluate((node, before) => node === before, original)).toBe(true);
    await expect(page.locator('[data-produced-option]')).toHaveCount(0);

    expect(await observeOptionProducer(page, profile)).toEqual(expectedOptionProducer(profile));
  }
  finally {
    await original.dispose();
  }
});
