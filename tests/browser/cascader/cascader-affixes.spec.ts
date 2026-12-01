import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator, Page } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../../reference/ant-design-cascader-affix-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

const route = '/cascader-affixes.html?profile=';
type Frame = (typeof reference.live)[number]['frames'][number];

/** Reads the rendered affordances and the callback state reported by the authored suffix. */
function readAffixes(root: Locator) {
  return root.evaluate(node => {
    const suffix = node.querySelector<HTMLElement>(':scope > .ant-select-suffix');
    const clear = node.querySelector(':scope > .ant-select-clear');
    const editor = node.querySelector('[role="combobox"]');
    const marker = suffix?.querySelector('[data-affix-info]')?.getAttribute('data-affix-info');

    return {
      arrow: node.classList.contains('ant-select-show-arrow'),
      suffix: suffix && {
        tag: suffix.tagName,
        text: suffix.textContent,
        info: marker ? JSON.parse(decodeURIComponent(marker)) : null,
        part: suffix.querySelector('[data-affix-part]')?.textContent ?? null,
        feedback: Boolean(suffix.querySelector('[data-affix-feedback]')),
        styleAndClass: suffix.classList.contains('affix-slot')
          && suffix.style.getPropertyValue('--affix-slot') === 'applied',
        loadingClass: suffix.classList.contains('ant-select-suffix-loading')
      },
      clear: clear && { label: clear.getAttribute('aria-label'), text: clear.textContent },
      editor: editor?.tagName ?? null,
      open: editor?.getAttribute('aria-expanded') === 'true'
    };
  });
}

for (const { profile, dom } of reference.matrix) {
  test('Cascader renders the measured suffix and clear label for ' + profile.id, async ({ page }) => {
    await page.goto(route + profile.id);
    const root = page.locator('.affix-probe');
    const editor = root.getByRole('combobox');
    await expect(editor).toBeAttached();
    const legacy = profile.variant === 'default' || profile.variant === 'null';
    const suffix = dom.suffix && (legacy ? { ...dom.suffix, tag: 'SPAN' } : dom.suffix);

    await expect.poll(() => readAffixes(root)).toEqual({ ...dom, suffix });
    if (dom.clear?.label) {
      await expect(root.getByRole('button', { name: dom.clear.label, exact: true })).toBeAttached();
    }
    if (dom.suffix) {
      const affix = root.locator('.affix-slot');
      if (legacy) await expect(affix).toHaveAttribute('aria-hidden', 'true');
      else await expect(affix).not.toHaveAttribute('aria-hidden', 'true');
    }
  });
}

/** Starts a physical press separately from its click, including when the control will disappear. */
async function pressOn(page: Page, button: Locator) {
  const box = await button.boundingBox();
  expect(box).not.toBeNull();
  if (!box) {
    return;
  }
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await page.mouse.down();
}

/** Drives the public selector and external prop updates in the React probe. */
async function act(page: Page, root: Locator, action: string) {
  const editor = root.getByRole('combobox');
  const clear = root.getByRole('button', { name: 'Erase location', exact: true });
  const suggestion = root.getByRole('button', { name: 'Use suggested path', exact: true });
  switch (action) {
    case 'initial': return;
    case 'focus': return editor.focus();
    case 'blur': return page.locator('#affix-outside').focus();
    case 'query': return editor.fill('Be');
    case 'reject-query': return editor.fill('Al');
    case 'loading': return page.locator('#affix-load').dispatchEvent('click');
    case 'fallback': return page.locator('#affix-fallback').dispatchEvent('click');
    case 'focus-clear': return clear.focus();
    case 'keyboard-clear': return clear.press('Enter');
    case 'pointer-down':
      await root.hover();
      return pressOn(page, clear);
    case 'suffix-down': return pressOn(page, suggestion);
    case 'pointer-up':
    case 'suffix-up': return page.mouse.up();
    case 'activate-suffix': return suggestion.click();
    default: throw new Error('Unexpected Cascader action ' + action);
  }
}

/** The existing native single clear commits on click or activation and then closes the popup. */
function nativeFrame(profile: string, frame: Frame) {
  if (frame.action === 'pointer-down' && (profile === 'single-pointer' || profile === 'search-only')) {
    return {
      ...frame, open: true, info: ['Be', true, true, true, null, true],
      label: 'Erase location', input: 'Be', events: []
    };
  }
  if (profile === 'single-pointer' && frame.action === 'pointer-up') {
    return { ...frame, events: [...frame.events, ['search', ''], ['open', false]] };
  }
  if (profile === 'search-only' && frame.action === 'pointer-up') {
    return { ...frame, events: [['clear'], ['change', null, null], ['search', ''], ['open', false]] };
  }
  if (frame.action === 'keyboard-clear') {
    return { ...frame, open: false, info: ['', false, true, true, true, true],
      events: [...frame.events, ['open', false]] };
  }
  return frame;
}

for (const { profile, frames } of reference.live) {
  test('Cascader keeps affix state and interaction order for ' + profile.id, async ({ page }) => {
    await page.goto(route + profile.id);
    const root = page.locator('.affix-probe');
    const editor = root.getByRole('combobox');
    const events = page.locator('#affix-events');
    const original = await editor.elementHandle();
    let expectedEvents: unknown[][] = [];

    for (const frame of frames) {
      await act(page, root, frame.action);
      const { action, events: emitted, ...expected } = nativeFrame(profile.id, frame);
      expectedEvents = [...expectedEvents, ...emitted];
      await expect.poll(async () => {
        const { open, clear, suffix } = await readAffixes(root);
        const field = await editor.evaluate((node, initial) => {
          const control = node.closest('.affix-probe');
          const active = document.activeElement;
          const focus = active === node ? 'editor'
            : active === control?.querySelector('.ant-select-clear') ? 'clear'
              : active === control?.querySelector('.ant-select-suffix button') ? 'suffix' : 'outside';
          return {
            input: node instanceof HTMLInputElement || node instanceof HTMLTextAreaElement
              ? node.value : '',
            focus,
            sameEditor: node === initial
          };
        }, original);

        return { open, info: suffix?.info ?? null, label: clear?.label ?? null,
          suffix: suffix?.text ?? null, ...field };
      }, { message: action }).toEqual(expected);
      await expect(events).toHaveText(JSON.stringify(expectedEvents));
    }
    await original?.dispose();
  });
}

test('Cascader keeps its locale fallback for a null clear label', async ({ page }) => {
  await page.goto(route + 'null&localized');
  const clear = page.locator('.affix-probe').getByRole('button', { name: 'Очистить', exact: true });

  await expect(clear).toHaveText('Erase');
});

test('Cascader accepts cancellation of a press on an authored suffix', async ({ page }) => {
  await page.goto(route + 'interactive');
  const root = page.locator('.affix-probe');
  const suggestion = root.getByRole('button', { name: 'Use suggested path' });
  await root.evaluate(node => {
    node.addEventListener('mousedown', event => event.preventDefault(), { once: true });
  });
  await suggestion.click();

  await expect(root.getByRole('combobox')).toHaveAttribute('aria-expanded', 'false');
  await expect(page.locator('#affix-events')).toHaveText('[["suffix-click"]]');
});

test('Cascader hydrates the initially open affix on its existing editor and clear button', async ({
  page
}) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-cascader-affixes-'));
  let server: ViteDevServer | undefined;

  try {
    const config = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/cascader-affixes.server.ts', import.meta.url);
    const { renderCascaderAffixes } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head } = renderCascaderAffixes();
    await page.goto(route + 'initial-open&hydrate');
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, html) => {
      document.head.insertAdjacentHTML('beforeend', html.head);
      node.innerHTML = html.body;
    }, { body, head });

    const root = target.locator('.affix-probe');
    const editor = root.getByRole('combobox');
    const clear = root.getByRole('button', { name: 'Erase location', exact: true });
    const affix = root.locator('.affix-slot');
    const beforeEditor = await editor.elementHandle();
    const beforeClear = await clear.elementHandle();
    const beforeAffix = await affix.elementHandle();
    expect((await readAffixes(root)).suffix?.info?.[1]).toBe(false);
    await editor.focus();

    await target.dispatchEvent('hydrate-cascader-affixes');
    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect.poll(async () => (await readAffixes(root)).suffix?.info?.[1]).toBe(true);
    await expect(editor).toBeFocused();
    expect(await editor.evaluate((node, before) => node === before, beforeEditor)).toBe(true);
    expect(await clear.evaluate((node, before) => node === before, beforeClear)).toBe(true);
    expect(await affix.evaluate((node, before) => node === before, beforeAffix)).toBe(true);

    await editor.press('Escape');
    await expect.poll(async () => (await readAffixes(root)).suffix?.info?.[1]).toBe(false);
    await expect(editor).toBeFocused();

    await beforeEditor?.dispose();
    await beforeClear?.dispose();
    await beforeAffix?.dispose();
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
