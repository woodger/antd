import { mkdir, mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import source from '../../reference/ant-design-tour-renderers-reference.json' with { type: 'json' };
import type { renderTourRenderers } from '../fixtures/tour-renderers.server';
import { expect, test } from '../test';
import { observeTourRenderers } from './tour-renderers-driver';

const route = '/select-components-hydration.html';
const client = { type: 'module', url: '/tour-renderers.client.ts' };
const { locale, timeZone, viewport } = source.reference;
test.use({ locale, timezoneId: timeZone, viewport });

type SourceFrame = (typeof source.frames)[number];
type ObservedFrame = Awaited<ReturnType<typeof observeTourRenderers>>[number];
const buttonText: Record<string, readonly [string, string] | undefined> = {
  original: ['1/4 0Next', '1/4 0 Next'],
  'original next': ['2/4 0PreviousNext', '2/4 0 Previous Next'],
  'single step': ['1/1 0Finish', '1/1 0 Finish']
};

/** Accounts for the established Svelte Button and input DOM and bigint rendering. */
function svelteFrame(frame: SourceFrame): ObservedFrame {
  const text = buttonText[frame.step];
  if (text) expect(frame.actions).toBe(text[0]);
  const actions = text?.[1] ?? frame.actions;

  if (frame.step === 'bigint indicator') {
    expect(frame.indicators).toBe('');
    return { ...frame, actions, indicators: '0' };
  }
  if (frame.step === 'single step') {
    const editor = frame.editor;
    if (!editor) throw new Error('The original single-step action must have an editor');

    expect(editor).toMatchObject({ focused: false, selection: [13, 13] });
    return { ...frame, actions, editor: { ...editor, selection: [0, 0] } };
  }

  return { ...frame, actions };
}

/** Renders the real package with an isolated Vite cache before loading the browser entry. */
async function serverMarkup() {
  const artifacts = new URL('../../../.upstream/artifacts/', import.meta.url);
  await mkdir(artifacts, { recursive: true });
  const cacheDir = await mkdtemp(fileURLToPath(new URL('tour-renderers-ssr-', artifacts)));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom', cacheDir
    });
    const entry = new URL('../fixtures/tour-renderers.server.ts', import.meta.url);
    const fixture = await server.ssrLoadModule(fileURLToPath(entry));
    const render: typeof renderTourRenderers = fixture.renderTourRenderers;
    return render();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('hydrates the owner and matches the React renderer outputs and step actions', async ({ page }) => {
  const markup = await serverMarkup();
  await page.goto(`${route}?hydrate`);
  const container = page.locator('#root');
  const popup = page.locator('.renderer-tour.ant-tour');
  await container.evaluate((root, { head, body }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    root.innerHTML = body;
  }, markup);
  const anchor = container.getByRole('button', { name: 'Guide target' });
  const original = await anchor.elementHandle();

  try {
    await expect(popup).toHaveCount(0);
    await anchor.focus();
    await page.addScriptTag(client);

    await expect(container).toHaveAttribute('data-hydrated', 'true');
    await expect(popup).toBeVisible();
    await expect(anchor).toBeFocused();
    expect(await anchor.evaluate((node, before) => node === before, original)).toBe(true);
    expect(await observeTourRenderers(page)).toEqual(source.frames.map(svelteFrame));
  }
  finally {
    await original.dispose();
  }
});

test('keeps the authored editor mounted through native keyboard actions', async ({ page }) => {
  await page.goto(route);
  await page.addScriptTag(client);
  const popup = page.locator('.renderer-tour.ant-tour');
  const editor = popup.getByRole('textbox', { name: 'Tour action draft' });
  const next = popup.locator('.ant-tour-next-btn');
  const previous = popup.locator('.ant-tour-prev-btn');
  const events = page.locator('#tour-renderer-events');
  const original = await editor.elementHandle();

  try {
    await editor.fill('Draft from the keyboard');
    await next.press('Enter');

    await expect(popup.locator('.ant-tour-title')).toHaveText('Practice');
    await expect(editor).toHaveValue('Draft from the keyboard');
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);

    await previous.press('Space');

    await expect(popup.locator('.ant-tour-title')).toHaveText('Introduction');
    await expect(editor).toHaveValue('Draft from the keyboard');
    expect(await editor.evaluate((node, before) => node === before, original)).toBe(true);
    await expect(events).toHaveText(JSON.stringify([['change', 1], ['next', 0, false, 'BUTTON'],
      ['change', 0]]));
  }
  finally {
    await original.dispose();
  }
});
