import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Page } from '@playwright/test';
import type { ComponentProps } from 'svelte';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import type Fixture from '../fixtures/TextAreaHydrationFixture.svelte';
import reference from '../fixtures/ant-design-textarea-hydration-reference.json' with { type: 'json' };

type FixtureProps = ComponentProps<typeof Fixture>;
interface HydrationProfile extends FixtureProps {
  id: string;
  root: string;
  focus: boolean;
  dirty?: string;
}

let cacheDir: string | undefined;
let server: ViteDevServer | undefined;
let renderFixture: (props: FixtureProps) => { head: string; body: string; };

test.use({ viewport: { width: 960, height: 640 } });

test.beforeAll(async () => {
  cacheDir = await mkdtemp(join(tmpdir(), 'antd-textarea-hydration-'));
  server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom',
    cacheDir
  });
  const entry = new URL('../fixtures/textarea-hydration.server.ts', import.meta.url);
  const module = await server.ssrLoadModule(fileURLToPath(entry));
  renderFixture = module.renderTextAreaHydration;
});

test.afterAll(async () => {
  try {
    await server?.close();
  }
  finally {
    if (cacheDir) await rm(cacheDir, { recursive: true, force: true });
  }
});

/** Uses the same native form read both normally and in the caller's task during reset. */
function readSnapshot(scope: HTMLElement, options: {
  original: HTMLTextAreaElement;
  reset: boolean;
}) {
  const node = scope.querySelector<HTMLTextAreaElement>(
    'textarea[aria-label="Hydrating TextArea"]'
  );
  if (!node?.form) throw new Error('Missing the original textarea form');

  const form = node.form;
  if (options.reset) form.reset();
  const root = node.getRootNode();
  const events: unknown = JSON.parse(scope.querySelector('#hydration-events')?.textContent ?? '[]');

  return {
    value: node.value,
    defaultValue: node.defaultValue,
    valueAttribute: node.getAttribute('value'),
    sameEditor: node === options.original,
    focused: 'activeElement' in root && root.activeElement === node,
    selection: [node.selectionStart, node.selectionEnd, node.selectionDirection],
    count: scope.querySelector('.ant-input-data-count')?.textContent ?? null,
    formData: new FormData(form).get(node.name),
    events
  };
}

/** Prepares the actual editor before loading the client module. */
async function prepareFixture(page: Page, profile: HydrationProfile) {
  await page.goto('/select-components-hydration.html');
  const host = page.locator('#root');
  const { initial, bound, counted, nativeReset, root, focus, dirty } = profile;
  const props = { initial, bound, counted, nativeReset };
  const { head, body } = renderFixture(props);

  const target = await host.evaluateHandle((host, { head, body, root }) => {
    document.head.insertAdjacentHTML('beforeend', head);
    let parent: Element | DocumentFragment = host;
    if (root === 'detached') {
      parent = document.createDocumentFragment();
    }
    else if (root === 'open' || root === 'closed') {
      parent = host.attachShadow({ mode: root });
    }

    const section = document.createElement('section');
    section.innerHTML = body;
    parent.append(section);
    return section;
  }, { head, body, root });

  const editor = await target.$('textarea');
  if (!editor) throw new Error('Missing the server-rendered textarea');
  expect(await target.evaluate(node => node.isConnected)).toBe(root !== 'detached');
  if (focus) await editor.focus();
  await editor.evaluate((node, dirty) => {
    if (dirty !== undefined) node.value = dirty;
    node.setSelectionRange(2, 7, 'backward');
  }, dirty);

  const read = (reset = false) => target.evaluate(readSnapshot, { original: editor, reset });
  return { host, target, editor, props, read };
}

type FixtureHandle = Awaited<ReturnType<typeof prepareFixture>>;

/** Hydrates the existing target directly, including closed and detached roots. */
async function activateFixture(page: Page, { host, target, props }: FixtureHandle) {
  await page.addScriptTag({ type: 'module', url: '/textarea-hydration.client.ts' });
  await expect(host).toHaveAttribute('data-hydration-ready', 'true');
  await host.evaluate((node, detail) => {
    node.dispatchEvent(new CustomEvent('hydrate-textarea', { detail }));
  }, { target, props });
  await expect(host).toHaveAttribute('data-hydrated', 'true');
}

/** Connects detached markup only after the post-hydration state has been checked. */
async function focusEditor({ host, target, editor }: FixtureHandle, detached: boolean) {
  if (detached) {
    expect(await target.evaluate(node => node.isConnected)).toBe(false);
    await host.evaluate((node, target) => node.append(target), target);
  }
  await editor.focus();
}

for (const { profile, before, hydrated, focused, edited, reset } of reference.cases) {
  test('TextArea matches React selection and reset for ' + profile.id, async ({ page }) => {
    const fixture = await prepareFixture(page, profile);
    await expect.poll(() => fixture.read()).toEqual(before);

    await activateFixture(page, fixture);
    await expect.poll(() => fixture.read()).toEqual(hydrated);
    await focusEditor(fixture, profile.root === 'detached');
    await expect.poll(() => fixture.read()).toEqual(focused);

    await page.keyboard.press('X');
    await expect.poll(() => fixture.read()).toEqual(edited);
    expect(await fixture.read(true)).toEqual(reset);
  });
}

const explicitDefaults: Array<HydrationProfile & { expectedReset: string; }> = [
  {
    id: 'distinct text', initial: 'First draft', bound: true, counted: false, root: 'document',
    focus: true, nativeReset: 'Reset\nvalue', expectedReset: 'Reset\nvalue'
  },
  {
    id: 'empty editor', initial: '', bound: true, counted: true, root: 'detached',
    focus: false, nativeReset: 'Reset\nvalue', expectedReset: 'Reset\nvalue'
  },
  {
    id: 'empty reset', initial: 'First draft', bound: true, root: 'document',
    focus: true, nativeReset: '', expectedReset: ''
  },
  {
    id: 'null', initial: 'First draft', bound: true, root: 'document',
    focus: true, nativeReset: null, expectedReset: 'null'
  },
  {
    id: 'array', initial: 'First draft', bound: true, root: 'document',
    focus: true, nativeReset: ['first', 'second'], expectedReset: 'first,second'
  }
];

for (const profile of explicitDefaults) {
  test('TextArea preserves selection with explicit defaultvalue for ' + profile.id, async ({ page }) => {
    const fixture = await prepareFixture(page, profile);
    const before = await fixture.read();
    expect(before.value).toBe(profile.initial);
    expect(before.events).toEqual([]);

    await activateFixture(page, fixture);
    await expect.poll(() => fixture.read()).toEqual({
      ...before, defaultValue: profile.expectedReset
    });
    await focusEditor(fixture, profile.root === 'detached');
    await page.keyboard.press('X');

    const editedValue = profile.initial === '' ? 'X' : 'FiXraft';
    await expect.poll(() => fixture.read()).toMatchObject({
      value: editedValue, sameEditor: true, events: [['change', editedValue]]
    });
    expect(await fixture.read(true)).toMatchObject({
      value: profile.expectedReset,
      defaultValue: profile.expectedReset,
      formData: profile.expectedReset,
      sameEditor: true,
      events: [['change', editedValue]]
    });
    const model = await fixture.target.$('#hydration-model');
    expect(await model?.textContent()).toBe(editedValue);
  });
}
