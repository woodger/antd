import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-popup-form-context-reference.json'
  with { type: 'json' };
import type { renderPopupFormContext } from '../fixtures/popup-form-context.server';
import { expect, test } from '../test';

let server: ViteDevServer | undefined;
let cache: string | undefined;

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });
test.beforeAll(async () => {
  cache = await mkdtemp(join(tmpdir(), 'antd-popup-form-'));
  server = await createServer({
    configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
    server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
    appType: 'custom',
    cacheDir: cache
  });
});

test.afterAll(async () => {
  await server?.close();
  if (cache) await rm(cache, { recursive: true });
});

/** Reads the trigger and popup fields without relying on private Svelte context keys. */
function readFrame(original: readonly Element[]) {
  /** Resolves the native input and its affix wrapper in the mounted fixture. */
  function readInput(selector: string) {
    const input = document.querySelector(selector);
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('Missing measured input ' + selector);
    }
    const root = input.closest('.ant-input-affix-wrapper') ?? input;
    const status = [...root.classList].find(name => name.includes('-status-'));
    const size = root.classList.contains('ant-input-affix-wrapper-lg') ? 'large'
      : root.classList.contains('ant-input-affix-wrapper-sm') ? 'small' : 'middle';
    const style = {
      status: status?.split('-status-')[1] ?? null,
      size,
      compact: root.classList.contains('ant-input-compact-item'),
      filled: root.classList.contains('ant-input-filled'),
      feedback: Boolean(root.querySelector('.ant-form-item-feedback-icon'))
    };

    return { input, style };
  }

  const trigger = readInput('[data-probe-trigger]');
  const editor = readInput('[data-probe-editor]');
  const input = editor.input;
  const surface = input.closest('.probe-surface');
  if (!surface) {
    throw new Error('Missing popup containing the measured input');
  }

  return {
    trigger: trigger.style,
    editor: editor.style,
    field: {
      id: input.getAttribute('id'),
      name: input.getAttribute('name'),
      required: input.required,
      invalid: input.getAttribute('aria-invalid'),
      describedBy: input.getAttribute('aria-describedby')
    },
    draft: {
      focused: input === document.activeElement,
      text: input.value,
      selection: [input.selectionStart, input.selectionEnd, input.selectionDirection]
    },
    shared: surface.hasAttribute('data-ant-tooltip-unique'),
    same: [trigger.input, input, surface].every((node, index) => node === original[index])
  };
}

for (const { profile, frames } of reference.cases) {
  test(profile + ' isolates popup input styling and retains the owner field on hydration',
    async ({ page }) => {
      if (!server) {
        throw new Error('Missing SSR server for the popup fixture');
      }
      const entry = new URL('../fixtures/popup-form-context.server.ts', import.meta.url);
      const module = await server.ssrLoadModule(fileURLToPath(entry));
      const render: typeof renderPopupFormContext = module.renderPopupFormContext;
      const { head, body } = render(profile);
      await page.goto('/select-components-hydration.html?profile=' + profile);
      await page.addScriptTag({ type: 'module', url: '/popup-form-context.client.ts' });
      const root = page.locator('#root');
      await expect(root).toHaveAttribute('data-hydration-ready', 'true');
      await root.evaluate((node, { head, body }) => {
        document.head.insertAdjacentHTML('beforeend', head);
        node.innerHTML = body;
      }, { head, body });

      const trigger = root.locator('[data-probe-trigger]');
      const editor = page.locator('[data-probe-editor]');
      const surface = page.locator('.probe-surface');
      await trigger.focus();
      const triggerBefore = await trigger.elementHandle();
      const shared = profile.startsWith('shared-');
      await expect(editor).toHaveCount(shared ? 0 : 1);
      const editorBefore = shared ? undefined : await editor.elementHandle();
      if (editorBefore) {
        const surfaceBefore = await surface.elementHandle();
        const serverFrame = await page.evaluate(
          readFrame, [triggerBefore, editorBefore, surfaceBefore]
        );
        expect({ editor: serverFrame.editor, field: serverFrame.field })
          .toEqual({ editor: frames[0].editor, field: frames[0].field });
        await surfaceBefore.dispose();
      }

      await root.dispatchEvent('hydrate-popup-form');

      await expect(root).toHaveAttribute('data-hydrated', 'true');
      await expect(trigger).toBeFocused();
      expect(await trigger.evaluate((node, before) => node === before, triggerBefore)).toBe(true);
      await expect(editor).toBeVisible();
      if (editorBefore) {
        expect(await editor.evaluate((node, before) => node === before, editorBefore)).toBe(true);
      }
      await editor.fill('Draft text');
      await editor.evaluate(node => {
        if (node instanceof HTMLInputElement) node.setSelectionRange(1, 5, 'backward');
      });
      const original = await Promise.all(
        [trigger, editor, surface].map(target => target.elementHandle())
      );

      for (const [phase, frame] of frames.entries()) {
        if (phase) await page.locator('#probe-update').dispatchEvent('click');
        await expect(root.locator('#probe-phase')).toHaveText(String(phase));
        // The shared Svelte panel retains the owner's size and variant outside the Form DOM.
        const expected = profile === 'shared-outside-form'
          ? { ...frame, editor: { ...frame.editor, size: 'large', filled: true } } : frame;
        expect(await page.evaluate(readFrame, original), 'Popup context at phase ' + phase)
          .toEqual(expected);
      }

      const values = await page.locator('#probe-form').evaluate(node => {
        if (!(node instanceof HTMLFormElement)) {
          throw new Error('Missing owner form');
        }
        const data = new FormData(node);
        return data.getAll('probe-owner');
      });
      expect(values).toEqual(['Owner']);
    });
}
