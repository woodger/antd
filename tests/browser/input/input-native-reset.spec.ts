import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-input-native-reset-reference.json' with { type: 'json' };

type Editor = HTMLInputElement | HTMLTextAreaElement;
type State = typeof reference.cases[number]['edited'];

/** Applies one multiline input event so the reset protocol has a single change per edit. */
async function editEditor(editor: Locator, profile: string, value: string) {
  if (profile !== 'textarea') {
    await editor.fill(value);
    return;
  }

  await editor.evaluate((node, nextValue) => {
    if (!(node instanceof HTMLTextAreaElement)) throw new Error('Missing native TextArea');
    node.focus();

    const setValue = Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')?.set;
    if (!setValue) throw new Error('Missing native TextArea value setter');
    setValue.call(node, nextValue);

    const event = new InputEvent('input', {
      bubbles: true,
      inputType: 'insertFromPaste',
      data: nextValue
    });
    node.dispatchEvent(event);
  }, value);
}

/** Reads the native fields that the form reset algorithm updates. */
function readEditor(editor: Locator) {
  return editor.evaluate((node: Editor) => {
    const form = node.form;
    if (!form) throw new Error('Missing native form association');
    const data = new FormData(form);

    return {
      value: node.value,
      defaultValue: node.defaultValue,
      valueAttribute: node.getAttribute('value'),
      focused: node.ownerDocument.activeElement === node,
      formData: data.get(node.name)
    };
  });
}

/** Runs the native reset and reads the value in the same task as the caller. */
function resetForm(editor: Locator) {
  return editor.evaluate((node: Editor) => {
    const form = node.form;
    if (!form) throw new Error('Missing native form association');

    form.reset();
    const data = new FormData(form);

    return { value: node.value, formData: data.get(node.name) };
  });
}

/** Checks the connected field and the callbacks captured by its owner. */
async function expectState(editor: Locator, events: Locator, state: State) {
  const { events: recorded, ...expected } = state;

  await expect.poll(() => readEditor(editor)).toEqual(expected);
  await expect(events).toHaveText(JSON.stringify(recorded));
}

test.use({ viewport: reference.reference.viewport });

for (const sample of reference.cases) {
  const { profile, controlled } = sample;
  const binding = controlled ? 'bound' : 'uncontrolled';

  test(`Native form reset matches Ant Design for ${profile} (${binding})`, async ({ page }) => {
    const query = new URLSearchParams({ fixture: 'input-native-reset', profile });
    query.set('controlled', String(controlled));
    await page.goto(`/?${query}`);

    const editor = page.getByLabel('Editor', { exact: true });
    const eventOutput = page.locator('#input-reset-events');
    const model = page.locator('#input-reset-model');
    await expect(editor).toHaveValue(sample.initial.value);

    await editEditor(editor, profile, sample.edited.value);
    await expect(eventOutput).toHaveText(JSON.stringify(sample.edited.events));
    if (controlled) await expect(model).toHaveText(sample.edited.value);
    await expectState(editor, eventOutput, sample.edited);

    expect(await resetForm(editor)).toEqual(sample.immediate);
    await expectState(editor, eventOutput, sample.reset);
    if (controlled) await expect(model).toHaveText(sample.edited.value);

    const latestEdit = sample.clicked.events.at(-1);
    if (!latestEdit) throw new Error('Missing edit preceding the reset button');
    await editEditor(editor, profile, latestEdit[1]);
    await page.getByRole('button', { name: 'Reset native', exact: true }).click();

    await expectState(editor, eventOutput, sample.clicked);
    if (controlled) await expect(model).toHaveText(latestEdit[1]);

    if (sample.blurred) {
      await editor.fill(sample.blurred.value);
      await editor.blur();

      expect(await resetForm(editor)).toEqual(sample.blurred);
    }
  });
}

for (const profile of ['input', 'textarea', 'number']) {
  test(`Native form reset uses an explicit defaultvalue for ${profile}`, async ({ page }) => {
    const defaultValue = profile === 'number' ? '678' : 'native default';
    const draft = profile === 'number' ? '987' : 'edited';
    const query = new URLSearchParams({
      fixture: 'input-native-reset',
      profile,
      controlled: 'true',
      nativeDefault: defaultValue
    });
    await page.goto(`/?${query}`);

    const editor = page.getByLabel('Editor', { exact: true });
    await editor.fill(draft);
    await editor.blur();

    expect(await resetForm(editor)).toEqual({ value: defaultValue, formData: defaultValue });
    await expect(page.locator('#input-reset-model')).toHaveText(draft);
    await expect(page.locator('#input-reset-events')).toHaveText(JSON.stringify([['change', draft]]));
  });
}

test('Input and TextArea retain their reset defaults on the hydrated editor', async ({ page }) => {
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-input-native-reset-'));
  let server: ViteDevServer | undefined;

  try {
    const config = new URL('../vite.config.ts', import.meta.url);
    server = await createServer({
      configFile: fileURLToPath(config),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const entry = new URL('../fixtures/input-native-reset-hydration.server.ts', import.meta.url);
    const { renderInputNativeReset } = await server.ssrLoadModule(fileURLToPath(entry));

    for (const profile of ['input', 'textarea']) {
      const sample = reference.cases.find(entry => entry.profile === profile && entry.controlled);
      if (!sample) throw new Error('Missing reference for hydration');
      const { head, body } = renderInputNativeReset(profile);
      const query = new URLSearchParams({ profile });
      await page.goto(`/select-components-hydration.html?${query}`);
      await page.evaluate(({ head, body }) => {
        const root = document.getElementById('root');
        if (!root) throw new Error('Missing hydration target');
        document.head.insertAdjacentHTML('beforeend', head);
        root.innerHTML = body;
      }, { head, body });
      const editor = page.getByLabel('Editor', { exact: true });
      const original = await editor.elementHandle();
      await expectState(editor, page.locator('#input-reset-events'), sample.initial);

      await page.addScriptTag({ type: 'module', url: '/input-native-reset-hydration.client.ts' });
      await expect(page.locator('#root')).toHaveAttribute('data-hydrated', 'true');

      expect(await resetForm(editor)).toEqual({
        value: sample.initial.value,
        formData: sample.initial.formData
      });
      await editEditor(editor, profile, sample.edited.value);
      await expectState(editor, page.locator('#input-reset-events'), sample.edited);
      expect(await resetForm(editor)).toEqual(sample.immediate);
      const retained = await original.evaluate(
        node => node === document.querySelector('[aria-label="Editor"]')
      );
      expect(retained).toBe(true);
      await original.dispose();
    }
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
