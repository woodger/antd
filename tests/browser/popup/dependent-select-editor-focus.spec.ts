import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import type {
  CascaderFocusSequence, DependentSelectFocusProfile
} from '../fixtures/DependentSelectEditorFocusFixture.svelte';
import reference from '../../reference/ant-design-dependent-select-editor-focus-observation.json'
  with { type: 'json' };
import focusEvents from '../../reference/ant-design-cascader-focus-events-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

/** Locates an observed selector profile without encoding a browser-specific path. */
function fixtureUrl(params: Record<string, string>) {
  const search = new URLSearchParams(params);
  return '/dependent-select-editor-focus.html?' + search.toString();
}

/** Reads the focused editor, its attributes, and the ordered callbacks for the mount comparison. */
function focusFrame(editor: Locator) {
  return editor.evaluate(node => ({
    tag: node.localName, autofocus: node.hasAttribute('autofocus'),
    tabindex: node.getAttribute('tabindex'), focused: node === document.activeElement,
    activeId: document.activeElement?.id, expanded: node.getAttribute('aria-expanded'),
    events: JSON.parse(document.getElementById('focus-owner-events')?.textContent ?? '[]')
  }));
}

/** Records the active target and callback payloads for movement through the selector and popup. */
function eventFrame(editor: Locator) {
  return editor.evaluate(node => ({
    tag: node.localName, expanded: node.getAttribute('aria-expanded'),
    active: [document.activeElement?.localName, document.activeElement?.id],
    events: JSON.parse(document.getElementById('focus-owner-events')?.textContent ?? '[]')
  }));
}

/** Replays a focus operation or replaces the editor without a pointer transition. */
async function moveFocus(page: Page, editor: Locator, action: string) {
  switch (action) {
    case 'mount': return;
    case 'focus':
    case 'return':
      await editor.focus();
      return;
    case 'outside':
    case 'again-outside':
      await page.locator('#outside').focus();
      return;
    case 'popup':
    case 'again-popup':
      await page.locator('#popup-focus').focus();
      return;
    case 'clear':
      await page.locator('.ant-select-clear').focus();
      return;
    case 'replace':
      await page.locator('#replace-owner-editor').dispatchEvent('click');
      return;
    default: throw new Error('Unknown editor focus action ' + action);
  }
}

test.use({ viewport: { width: 980, height: 640 }, reducedMotion: 'reduce' });

for (const { profile, frames } of reference.react) {
  test(`matches mount focus and tab order for ${profile.family}/${profile.kind}`, async ({ page }) => {
    await page.goto(fixtureUrl({ family: profile.family, profile: profile.kind }));
    const editor = page.locator('#focus-owner-field');
    const original = await editor.elementHandle();

    for (const { phase, ...state } of frames) {
      if (phase === 'update') await page.locator('#update-owner-focus').dispatchEvent('click');
      await expect.poll(() => focusFrame(editor), { message: phase }).toEqual(state);
      expect(await editor.evaluate((node, initial) => node === initial, original)).toBe(true);
    }
  });
}

test('TreeSelect gives explicit native autofocus and tabindex priority', async ({ page }) => {
  await page.goto(fixtureUrl({ family: 'tree-select', native: 'true' }));
  const editor = page.locator('#focus-owner-field');

  await expect(page.locator('#outside')).toBeFocused();
  await expect(editor).toHaveAttribute('tabindex', '0');
  await expect(editor).not.toHaveAttribute('autofocus');
  await expect(page.locator('#focus-owner-events')).toHaveText('[]');
});

test('Cascader gives the authored selector settings priority over its lowercase aliases', async ({ page }) => {
  await page.goto(fixtureUrl({ family: 'cascader', native: 'true' }));
  const editor = page.locator('#focus-owner-field');

  await expect(editor).toBeFocused();
  await expect(editor).toHaveAttribute('tabindex', '-1');
  await expect(editor).not.toHaveAttribute('autofocus');
  await expect(page.locator('#focus-owner-events')).toHaveText('[["open",true],["focus"]]');
});

for (const { profile, frames } of focusEvents.cases) {
  if (profile.hydrate) continue;
  test(`matches Cascader focus and blur for ${profile.id}`, async ({ page }) => {
    await page.goto(fixtureUrl({ sequence: profile.id }));
    const editor = page.locator('#focus-owner-field');
    const events: unknown[][] = [];

    for (const [action, frame] of Object.entries(frames)) {
      await moveFocus(page, editor, action);
      events.push(...frame.events);

      await expect.poll(() => eventFrame(editor), { message: action }).toEqual({ ...frame, events });
      if (profile.children && (action === 'focus' || action === 'outside')) {
        const popup = page.locator('.ant-cascader-dropdown');
        if (action === 'focus') await expect(popup).toBeVisible();
        else await expect(popup).toBeHidden();
      }
    }
  });
}

test.describe('strict editor hydration', () => {
  let cacheDir: string;
  let server: ViteDevServer;

  test.beforeAll(async () => {
    cacheDir = await mkdtemp(join(tmpdir(), 'antd-dependent-editor-focus-'));
    const config = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
  });

  test.afterAll(async () => {
    await server?.close();
    if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
  });

  /** Parses the server result while the outside control is already focused. */
  async function hydrateEditor(
    page: Page, profile: DependentSelectFocusProfile, sequence?: CascaderFocusSequence
  ) {
    const fixture = new URL('../fixtures/dependent-select-editor-focus.server.ts', import.meta.url);
    const { renderDependentFocus } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderDependentFocus(profile, sequence);
    const params: Record<string, string> = sequence
      ? { sequence: sequence.id, hydrate: 'true' }
      : { family: profile.family, profile: profile.kind, hydrate: 'true' };
    await page.goto(fixtureUrl(params));

    const root = page.locator('#root');
    await expect(root).toHaveAttribute('data-hydration', 'ready');
    await root.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });
    const editor = page.locator('#focus-owner-field');
    const original = await editor.elementHandle();
    await expect(editor).toHaveAttribute('autofocus', '');
    await expect(editor).toHaveAttribute('tabindex', '-1');

    await root.dispatchEvent('hydrate-owner-focus');
    await expect(root).toHaveAttribute('data-hydration', 'complete');
    await expect(page.locator('#outside')).toBeFocused();
    await expect(editor).toHaveAttribute('autofocus', '');
    expect(await editor.evaluate((node, initial) => node === initial, original)).toBe(true);
    await expect(page.locator('#focus-owner-events')).toHaveText('[]');
    return editor;
  }

  test('TreeSelect adopts the server textarea and opens on its next focus', async ({ page }) => {
    const editor = await hydrateEditor(page, { family: 'tree-select', kind: 'editor', initial: true });

    await editor.focus();
    await expect(editor).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#focus-owner-events')).toHaveText('[["open",true],["focus"]]');
  });

  test('Cascader adopts the server textarea and matches the original focus and blur', async ({ page }) => {
    const source = focusEvents.cases.find(item => item.profile.hydrate);
    if (!source) throw new Error('The Cascader focus reference requires a hydration profile');
    const editor = await hydrateEditor(page, { family: 'cascader', kind: 'sequence', initial: true }, source.profile);
    expect(source.ssr).toEqual({ autofocus: true, active: ['button', 'outside'] });
    expect(source.sameOnHydrate).toBe(true);

    const events: unknown[][] = [];
    for (const [action, frame] of Object.entries(source.frames)) {
      await moveFocus(page, editor, action);
      events.push(...frame.events);

      await expect.poll(() => eventFrame(editor), { message: action }).toEqual({ ...frame, events });
    }
  });
});
