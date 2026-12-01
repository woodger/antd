import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-mentions-hydration-reference.json' with { type: 'json' };

type Sample = (typeof reference.cases)[number]['before' | 'hydrated' | 'edited'];
interface HydrationCase {
  profile: string;
  before: Sample;
  hydrated: Sample;
  edited: Sample;
}
type EditorHandle = ElementHandle<HTMLTextAreaElement>;
type TargetHandle = ElementHandle<HTMLElement>;
type ServerMarkup = { head: string; body: string; };

let cacheDir: string | undefined;
let server: ViteDevServer | undefined;
let renderFixture: (profile: string) => ServerMarkup;

test.use({ viewport: { width: 960, height: 640 } });

test.beforeAll(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'antd-mentions-hydration-'));
  server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom',
    cacheDir
  });
  const entry = new URL('../fixtures/mentions-hydration.server.ts', import.meta.url);
  const module = await server.ssrLoadModule(fileURLToPath(entry));
  renderFixture = module.renderMentionsHydration;
});

test.afterAll(async () => {
  try {
    await server?.close();
  }
  finally {
    if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
  }
});

/** Sets SSR HTML until the hydration code is downloaded. */
async function prepareFixture(page: Page, profile: string) {
  await page.goto(`/select-components-hydration.html?mentions-hydration=${profile}`);
  const host = page.locator('#root');
  const markup = profile === 'csr' ? { head: '', body: '' } : renderFixture(profile);
  const { head, body } = markup;

  const target = await host.evaluateHandle((host, { head, body, profile }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    let parent: Element | DocumentFragment = host;
    if (profile.includes('-detached')) {
      parent = document.createDocumentFragment();
    }
    else if (profile.endsWith('-shadow')) {
      const mode = profile.endsWith('-closed-shadow') ? 'closed' : 'open';
      parent = host.attachShadow({ mode });
    }

    const section = document.createElement('section');
    section.innerHTML = body;
    parent.append(section);
    return section;
  }, { head, body, profile });

  return { host, target };
}

/** Hydrates the exact SSR target, including roots inaccessible through document selectors. */
async function activateFixture(page: Page, fixture: Awaited<ReturnType<typeof prepareFixture>>) {
  const { host, target } = fixture;
  await page.addScriptTag({ type: 'module', url: '/mentions-hydration.client.ts' });
  await expect(host).toHaveAttribute('data-hydration-ready', 'true');
  await host.evaluate((node, target) => {
    node.dispatchEvent(new CustomEvent('activate-mentions-hydration', { detail: target }));
  }, target);
  await expect(host).toHaveAttribute('data-hydrated', 'true');
}

/** Gets the textarea in the actual hydration root, even before it is connected. */
async function findEditor(target: TargetHandle) {
  const editor = await target.$('textarea');
  if (!editor) {
    throw new Error('Missing Mentions textarea');
  }
  return editor;
}

/** Compares the textarea state, including the direction of selection and the order of events. */
async function expectSnapshot(target: TargetHandle, original: EditorHandle, expected: Sample) {
  const { errors, ...state } = expected;
  expect(errors).toEqual([]);

  await expect.poll(() => target.evaluate((scope, original) => {
    const node = scope.querySelector<HTMLTextAreaElement>(
      'textarea[role="combobox"][aria-label="Hydration editor"]'
    );
    if (!node) return;

    const tree = node.getRootNode();
    const events: unknown = JSON.parse(scope.querySelector('#hydration-events')?.textContent ?? '[]');
    return {
      value: node.value,
      sameEditor: node === original,
      focused: 'activeElement' in tree && tree.activeElement === node,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection],
      counter: scope.querySelector('.rc-textarea-data-count')?.textContent ?? null,
      events
    };
  }, original)).toEqual(state);
}

const ordinary = reference.cases.find(sample => sample.profile === 'default-backward');
if (!ordinary) {
  throw new Error('Missing the source hydration case with a stable value');
}
const profiles = [...reference.cases, { ...ordinary, profile: 'default-generated' }];

/** Checks each phase without focusing a detached or unfocused editor before hydration. */
async function verifyHydration(page: Page, { profile, before, hydrated, edited }: HydrationCase) {
  const fixture = await prepareFixture(page, profile);
  const { host, target } = fixture;
  const editor = await findEditor(target);
  const detached = profile.includes('-detached');
  expect(await target.evaluate(node => node.isConnected)).toBe(!detached);
  if (before.focused) await editor.focus();
  await editor.evaluate((node, { dirty, value }) => {
    if (dirty) node.value = value;
    node.setSelectionRange(7, 9, 'backward');
  }, { dirty: profile.endsWith('-edited'), value: before.value });
  await expectSnapshot(target, editor, before);

  await activateFixture(page, fixture);
  await expectSnapshot(target, editor, hydrated);
  if (detached) {
    expect(await target.evaluate(node => node.isConnected)).toBe(false);
    await host.evaluate((node, target) => node.append(target), target);
  }
  await editor.focus();
  await page.keyboard.press('X');

  await expectSnapshot(target, editor, edited);
}

for (const sample of profiles) {
  test(`Mentions follows the source hydration selection for ${sample.profile}`, async ({ page }) => {
    await verifyHydration(page, sample);
  });
}

for (const sample of reference.emptyDraftObservations) {
  test(`Mentions restores empty initial text on hydration for ${sample.profile}`, async ({ page }) => {
    // React retains the draft at the hydration checkpoint in these profiles.
    const hydrated = { ...sample.hydrated, value: '', selection: [0, 0, 'forward'] };
    await verifyHydration(page, { ...sample, hydrated });
  });
}

test('a focused textarea in another root with the same id leaves the SSR editor selection intact',
  async ({ page }) => {
    const fixture = await prepareFixture(page, 'default-backward');
    const { host, target } = fixture;
    const editor = await findEditor(target);
    await editor.evaluate(node => node.setSelectionRange(7, 9, 'backward'));
    await host.evaluate(node => {
      const otherHost = document.createElement('div');
      node.before(otherHost);
      const otherRoot = otherHost.attachShadow({ mode: 'open' });
      const other = document.createElement('textarea');
      other.id = 'hydrating-mentions';
      other.dataset.antMentionsTextarea = '';
      other.setAttribute('aria-label', 'Shadow editor');
      other.value = 'Draft @ali';
      otherRoot.append(other);
      other.focus();
      other.setSelectionRange(1, 3, 'backward');
    });
    const other = page.getByRole('textbox', { name: 'Shadow editor' });

    await activateFixture(page, fixture);

    await expectSnapshot(target, editor, { ...ordinary.hydrated, focused: false });
    await expect(other).toBeFocused();
    await expect.poll(() => other.evaluate((node: HTMLTextAreaElement) =>
      [node.selectionStart, node.selectionEnd, node.selectionDirection])).toEqual([1, 3, 'backward']);
  });

test('a CSR editor never adopts selection from a different textarea with the same id',
  async ({ page }) => {
    const fixture = await prepareFixture(page, 'csr');
    const { host } = fixture;
    await host.evaluate(node => {
      const unrelated = document.createElement('textarea');
      unrelated.id = 'hydrating-mentions';
      unrelated.dataset.antMentionsTextarea = '';
      unrelated.setAttribute('aria-label', 'Other editor');
      unrelated.value = 'Draft @ali';
      node.before(unrelated);
      unrelated.focus();
      unrelated.setSelectionRange(0, 2, 'backward');
    });
    const other = page.getByRole('textbox', { name: 'Other editor' });

    await activateFixture(page, fixture);

    const editor = page.getByRole('combobox', { name: 'Hydration editor' });
    await expect(editor).toHaveValue('Draft @ali');
    await expect.poll(() => editor.evaluate((node: HTMLTextAreaElement) =>
      [node.selectionStart, node.selectionEnd])).toEqual([10, 10]);
    await expect(other).toBeFocused();
    await expect.poll(() => other.evaluate((node: HTMLTextAreaElement) =>
      [node.selectionStart, node.selectionEnd, node.selectionDirection])).toEqual([0, 2, 'backward']);
  });
