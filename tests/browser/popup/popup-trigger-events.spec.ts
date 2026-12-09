import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-popup-trigger-events-reference.json' with { type: 'json' };
import type { renderPopupTriggerEvents } from '../fixtures/popup-trigger-events.server';
import registry from '../../porting-registry';
import {
  observePopupTriggerEvents, popupTriggerEventProfiles, type PopupTriggerEventProfile
} from './popup-trigger-events-driver';

type EventFrame = (string | boolean)[][];

/** Preserves the DOM bubble order for the authored Svelte child. */
function childBeforeRequest(frame: EventFrame) {
  const [request, child, ...observers] = frame;
  return [child, request, ...observers];
}

/** Applies the measured Svelte trigger-boundary rules to the pinned event journal. */
function expectedEvents(profile: PopupTriggerEventProfile) {
  if (profile === 'context-replace' || profile === 'typography') return reference.cases[profile];
  if (profile === 'replace' || profile === 'anchor-replace') {
    const source = reference.cases[profile];
    const first = childBeforeRequest(source.replace);
    first[0][5] = true;
    return { replace: first, next: childBeforeRequest(source.next) };
  }
  if (profile === 'remove') {
    const source = reference.cases.remove;
    const [child, request, observer] = childBeforeRequest(source.remove);
    const beforeRemoval = [...child];
    beforeRemoval[5] = true;
    const nativeBlur = source.focus.map(([owner, , ...rest]) => [owner, 'blur', ...rest]);
    return { ...source, remove: [beforeRemoval, request, ...nativeBlur, observer] };
  }

  const source = reference.cases[profile];
  let context = source.context;
  if (profile !== 'dropdown' && profile !== 'nested') {
    const [child, request, ...observers] = childBeforeRequest(context);
    const beforePrevention = [...child];
    beforePrevention[4] = false;
    context = [beforePrevention, request, ...observers];
  }
  return {
    ...source,
    focus: childBeforeRequest(source.focus),
    click: childBeforeRequest(source.click),
    context,
    // Native before-bubble cancellation still reaches the observers and suppresses opening.
    cancel: source.cancel.filter(([, kind]) => kind !== 'request')
  };
}

test.use({
  viewport: reference.reference.viewport,
  locale: reference.reference.locale,
  timezoneId: reference.reference.timeZone
});

for (const profile of popupTriggerEventProfiles) {
  test(`delegates trigger events for ${profile}`, async ({ page }) => {
    expect(reference.reference).toMatchObject({
      version: registry.upstream.version, revision: registry.upstream.revision, repeat: 2
    });
    await page.goto(`/select-components-hydration.html?profile=${profile}`);
    await page.addStyleTag({ content: '#trigger-events-button span + span { margin-left: 8px; }' });
    await page.addScriptTag({ type: 'module', url: '/popup-trigger-events.client.ts' });

    expect(await observePopupTriggerEvents(page, profile)).toEqual(expectedEvents(profile));
    if (profile === 'anchor-replace') {
      await expect(page.locator('#trigger-events-button')).toHaveJSProperty('tagName', 'A');
    }
  });
}

for (const [target, anchor] of [['table-header', 'div'], ['table-icon', 'span']]) {
  test(`runs the existing sort action with a Tooltip listener on ${target}`, async ({ page }) => {
    await page.goto(`/select-components-hydration.html?profile=${target}`);
    await page.addScriptTag({ type: 'module', url: '/popup-trigger-events.client.ts' });
    const sorter = page.locator('.ant-table-column-sorter');
    const button = page.locator('th button.sort-button');
    await expect(sorter).toBeVisible();
    const clicked = target === 'table-header' ? button : sorter;
    const name = await clicked.getAttribute('class');
    await clicked.dispatchEvent('click');

    const output = page.locator('#trigger-events-output');
    await expect(output).toHaveText(JSON.stringify([
      ['owner', 'request', true],
      ['owner', 'click', name, anchor, false, true, true],
      ['sort', 'request', true]
    ]));
  });
}

test('hydration retains the shared trigger and its nested delivery order', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-popup-trigger-events-'));
  let server: ViteDevServer | undefined;

  try {
    const config = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/popup-trigger-events.server.ts', import.meta.url);
    const module = await server.ssrLoadModule(fileURLToPath(fixture));
    const render: typeof renderPopupTriggerEvents = module.renderPopupTriggerEvents;
    await page.goto('/select-components-hydration.html?profile=nested&hydrate');
    const root = page.locator('#root');
    await root.evaluate((node, { head, body }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, render('nested'));
    await page.addStyleTag({ content: '#trigger-events-button span + span { margin-left: 8px; }' });
    const trigger = page.locator('#trigger-events-button');
    const before = await trigger.elementHandle();
    const outside = page.locator('#trigger-events-outside');
    await outside.focus();
    await page.addScriptTag({ type: 'module', url: '/popup-trigger-events.client.ts' });

    await expect(root).toHaveAttribute('data-hydrated', 'true');
    await expect(outside).toBeFocused();
    expect(await observePopupTriggerEvents(page, 'nested')).toEqual(expectedEvents('nested'));
    expect(await trigger.evaluate((node, original) => node === original, before)).toBe(true);
    await before.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { force: true, recursive: true });
  }
});
