import { createServer as createHttpServer } from 'node:http';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-mentions-hydration-reference.json' with { type: 'json' };
import computedPopup from '../../reference/ant-design-mentions-computed-popup-reference.json'
  with { type: 'json' };
import { observeComputedMentionsPopup, setMentionPopupResult } from './mentions-computed-popup-driver';

interface Snapshot {
  value: string;
  defaultValue: string;
  sameEditor: boolean;
  focused: boolean;
  selection: Array<string | number>;
  counter: string | null;
  formData: string | null;
  events: string[];
  focusEvents: string[];
  errors: string[];
}
interface EditorCase {
  profile: string;
  before?: Snapshot;
  activated: Snapshot;
  updated?: Snapshot;
  focused: Snapshot;
  edited: Snapshot;
  reset: Snapshot;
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
  const markup = profile.endsWith('csr') ? { head: '', body: '' } : renderFixture(profile);
  const { head, body } = markup;

  const target = await host.evaluateHandle((host, { head, body, profile }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    let parent: Element | DocumentFragment = host;
    if (profile.includes('-detached')) {
      parent = document.createDocumentFragment();
    }
    else if (profile.includes('-shadow')) {
      const mode = profile.includes('-closed-shadow') ? 'closed' : 'open';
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

/** Reads the actual textarea and captures FormData in the same task as a native reset. */
function readSnapshot(target: TargetHandle, original: EditorHandle, reset = false) {
  return target.evaluate((scope, { original, reset }) => {
    const node = scope.querySelector<HTMLTextAreaElement>(
      'textarea[role="combobox"][aria-label="Hydration editor"]'
    );
    if (!node?.form) throw new Error('Missing Mentions form control');

    const form = node.form;
    if (reset) form.reset();
    const tree = node.getRootNode();
    const events: unknown = JSON.parse(scope.querySelector('#hydration-events')?.textContent ?? '[]');
    const focus: unknown = JSON.parse(scope.querySelector('#hydration-focus-events')?.textContent ?? '[]');
    return {
      value: node.value,
      defaultValue: node.defaultValue,
      sameEditor: node === original,
      focused: 'activeElement' in tree && tree.activeElement === node,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection],
      counter: scope.querySelector('.rc-textarea-data-count')?.textContent ?? null,
      formData: new FormData(form).get(node.name),
      events,
      focusEvents: focus
    };
  }, { original, reset });
}

/** Checks editor identity, text, focus, and event state at a measured checkpoint. */
async function expectSnapshot(target: TargetHandle, original: EditorHandle, expected: Snapshot) {
  const { errors, ...state } = expected;
  expect(errors).toEqual([]);
  await expect.poll(() => readSnapshot(target, original)).toEqual(state);
}

const ordinary = reference.cases.find(sample => sample.profile === 'default-backward');
if (!ordinary) {
  throw new Error('Missing the source hydration case with a stable value');
}
const profiles: EditorCase[] = [...reference.cases, { ...ordinary, profile: 'default-generated' }];

/** Checks each phase without focusing a detached or unfocused editor before hydration. */
async function verifyEditor(page: Page, sample: EditorCase) {
  const { profile, before, activated, updated, focused, edited, reset } = sample;
  const fixture = await prepareFixture(page, profile);
  const { host, target } = fixture;
  const detached = profile.includes('-detached');
  expect(await target.evaluate(node => node.isConnected)).toBe(!detached);
  const original = before ? await findEditor(target) : undefined;
  if (before && original) {
    if (before.focused) await original.focus();
    await original.evaluate((node, { dirty, value }) => {
      if (dirty) node.value = value;
      node.setSelectionRange(7, 9, 'backward');
    }, { dirty: profile.endsWith('-edited'), value: before.value });
    await expectSnapshot(target, original, before);
  }

  await activateFixture(page, fixture);
  const editor = original ?? await findEditor(target);
  await expectSnapshot(target, editor, activated);
  if (updated) {
    await target.evaluate(scope => {
      const button = scope.querySelector<HTMLButtonElement>('#update-hydration-placeholder');
      if (!button) throw new Error('Missing the owner update control');
      button.click();
    });
    await expectSnapshot(target, editor, updated);
  }
  if (detached) {
    expect(await target.evaluate(node => node.isConnected)).toBe(false);
    await host.evaluate((node, target) => node.append(target), target);
  }
  await editor.focus();
  await expectSnapshot(target, editor, focused);
  await page.keyboard.press('X');

  await expectSnapshot(target, editor, edited);
  const { errors, ...state } = reset;
  expect(errors).toEqual([]);
  expect(await readSnapshot(target, editor, true)).toEqual(state);
}

for (const sample of profiles) {
  test(`Mentions matches the source editor lifecycle for ${sample.profile}`, async ({ page }) => {
    await verifyEditor(page, sample);
  });
}

test('Mentions hydrates and updates the computed popup without replacing the editor', async ({ page }) => {
  const fixture = await prepareFixture(page, 'computed-popup');
  const initialEditor = await findEditor(fixture.target);
  const editor = page.getByRole('combobox', { name: 'Computed mention', exact: true });
  await editor.focus();

  try {
    await activateFixture(page, fixture);
    await expect(editor).toBeFocused();
    await expect.poll(() => editor.evaluate((node, original) => node === original, initialEditor))
      .toBe(true);
    expect(await observeComputedMentionsPopup(page)).toEqual(computedPopup.view);

    await editor.fill('');
    await editor.pressSequentially('@b');
    const listbox = page.getByRole('listbox', { name: 'Computed mention', exact: true });
    await expect(listbox).toBeVisible();
    await expect(editor).toHaveAttribute('aria-controls', await listbox.getAttribute('id') ?? '');
    const option = listbox.getByRole('option', { name: 'Beta', selected: true, exact: true });
    await expect(option).toBeVisible();
    const activeId = await option.getAttribute('id');
    await expect(editor).toHaveAttribute('aria-activedescendant', activeId ?? '');

    await setMentionPopupResult(page, 'summary');
    await expect(listbox).toHaveCount(0);
    await expect(editor).not.toHaveAttribute('aria-controls');
    await expect(editor).not.toHaveAttribute('aria-activedescendant');
    await expect(editor).toHaveAttribute('aria-expanded', 'true');
    await expect(editor).toBeFocused();

    await editor.press('Enter');
    await expect(editor).toHaveValue('@beta ');
    await expect(editor).toHaveAttribute('aria-expanded', 'false');
    expect(await editor.evaluate((node, original) => node === original, initialEditor)).toBe(true);
  }
  finally {
    await initialEditor.dispose();
  }
});

for (const profile of ['default-native-reset', 'count-empty-detached-native-reset']) {
  test(`Mentions preserves the explicit native reset for ${profile}`, async ({ page }) => {
    const fixture = await prepareFixture(page, profile);
    const { host, target } = fixture;
    const editor = await findEditor(target);
    await editor.evaluate(node => node.setSelectionRange(7, 9, 'backward'));
    const before = await readSnapshot(target, editor);

    await activateFixture(page, fixture);
    await expect.poll(() => readSnapshot(target, editor)).toEqual({
      ...before, defaultValue: 'Reset draft'
    });
    if (profile.includes('-detached')) {
      expect(await target.evaluate(node => node.isConnected)).toBe(false);
      await host.evaluate((node, target) => node.append(target), target);
    }
    await editor.focus();
    await page.keyboard.press('X');

    const edited = before.value === '' ? 'X' : 'Draft @Xi';
    await expect.poll(() => readSnapshot(target, editor)).toMatchObject({
      sameEditor: true, value: edited, defaultValue: 'Reset draft', events: [edited]
    });
    expect(await readSnapshot(target, editor, true)).toMatchObject({
      sameEditor: true, value: 'Reset draft', formData: 'Reset draft', events: [edited]
    });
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

    await expectSnapshot(target, editor, { ...ordinary.activated, focused: false });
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

    const source = profiles.find(sample => sample.profile === 'default-csr');
    if (!source) throw new Error('Missing the source CSR editor state');
    const editor = page.getByRole('combobox', { name: 'Hydration editor' });
    await expect(editor).toHaveValue('Draft @ali');
    await expect.poll(() => editor.evaluate((node: HTMLTextAreaElement) =>
      [node.selectionStart, node.selectionEnd])).toEqual(source.activated.selection.slice(0, 2));
    await expect(other).toBeFocused();
    await expect.poll(() => other.evaluate((node: HTMLTextAreaElement) =>
      [node.selectionStart, node.selectionEnd, node.selectionDirection])).toEqual([0, 2, 'backward']);
  });
