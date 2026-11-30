import { mkdtemp, rm } from 'node:fs/promises';
import { createServer as createHttpServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { ElementHandle, Locator } from '@playwright/test';
import { createServer, type ViteDevServer } from 'vite';
import reference from '../fixtures/ant-design-avatar-group-children-reference.json'
  with { type: 'json' };
import { setStylePhase } from '../style/css-object-probe';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US' });

/** Reads authored entries, derived Avatar sizes and the overflow editor's draft and identity. */
function readFrame(root: Locator, prefix: string, original: ElementHandle[], editor?: ElementHandle) {
  return root.evaluate((node, { prefix, original, editor }) => {
    const primary = node.querySelector('[data-authored-primary]');
    const action = node.querySelector('[data-authored-action]');
    const more = Array.from(node.querySelectorAll('.ant-avatar')).find(avatar =>
      /^\+\d+$/.test(avatar.textContent)
    );
    const selector = '.' + prefix + '-group-popover .probe-author-content';
    const content = node.ownerDocument.querySelector(selector);
    const popup = content?.getClientRects().length ? content : null;
    const input = popup?.querySelector<HTMLInputElement>('[data-authored-editor]');
    const inherited = popup?.querySelector('[data-authored-inherited]');
    const override = popup?.querySelector('[data-authored-override]');

    /** Reads text placed beside a member, including a scalar entry. */
    function ownText(element: Element) {
      return Array.from(element.childNodes).filter(child => child.nodeType === Node.TEXT_NODE)
        .map(child => child.textContent).join('').trim();
    }

    /** Captures inherited size and shape alongside an Avatar's own content. */
    function metrics(element: Element | undefined | null) {
      return element ? [element.textContent.trim(), getComputedStyle(element).width,
        element.classList.contains('ant-avatar-square')] : null;
    }

    return {
      primary: metrics(primary),
      visibleText: ownText(node),
      action: action?.textContent,
      more: metrics(more),
      hidden: popup ? {
        text: ownText(popup),
        inherited: metrics(inherited),
        override: metrics(override),
        draft: input ? [input.value, input.selectionStart, input.selectionEnd] : null,
        focused: input ? input === document.activeElement : null,
        same: input ? input === editor : null
      } : null,
      same: [node, primary, action].map((current, index) => current === original[index])
    };
  }, { prefix, original, editor });
}

for (const { profile, frames } of reference.cases) {
  test('Avatar.Group splits authored children and retains the editor for ' + profile.id, async ({ page }) => {
    await page.goto('/select-components-hydration.html?profile=' + profile.id);
    await page.evaluate(direction => { document.documentElement.dir = direction; }, profile.direction);
    await page.addScriptTag({ type: 'module', url: '/avatar-group-children.client.ts' });
    const root = page.locator('.probe-group');
    const primary = root.locator('[data-authored-primary]');
    const action = root.locator('[data-authored-action]');
    const original = await Promise.all([root, primary, action].map(locator => locator.elementHandle()));
    await action.press('Enter');
    const editor = page.getByRole('textbox', { name: 'Author draft' });
    await expect(editor).toHaveCount(0);
    await expect.poll(() => readFrame(root, profile.prefix, original)).toEqual(frames[0]);

    await root.getByText('+3', { exact: true }).click();
    await editor.fill('Edited author');
    await editor.evaluate((input: HTMLInputElement) => input.setSelectionRange(2, 6));
    const initialEditor = await editor.elementHandle();

    await expect.poll(() => readFrame(root, profile.prefix, original, initialEditor))
      .toEqual(frames[1]);
    for (let phase = 1; phase < 3; phase += 1) {
      await setStylePhase(page, phase);

      await expect.poll(() => readFrame(root, profile.prefix, original, initialEditor))
        .toEqual(frames[phase + 1]);
    }

    await setStylePhase(page, 3);

    // The native popup returns focus when its focused editor is removed.
    await expect(page.getByRole('dialog', { name: 'More authors' })).toBeHidden();
    await expect(action).toBeFocused();
    await root.getByText('+2', { exact: true }).click();
    await expect.poll(() => readFrame(root, profile.prefix, original, initialEditor))
      .toEqual(frames[4]);
  });
}

test('hydrates the authored group and its focused child before opening overflow', async ({ page }) => {
  const sample = reference.cases.find(entry => entry.profile.id === 'group-rtl');
  if (!sample) {
    throw new Error('Missing the RTL Avatar.Group reference');
  }

  const { profile, frames } = sample;
  const cacheDir = await mkdtemp(join(tmpdir(), 'antd-avatar-group-hydration-'));
  let server: ViteDevServer | undefined;
  try {
    server = await createServer({
      configFile: fileURLToPath(new URL('../vite.config.ts', import.meta.url)),
      server: { middlewareMode: true, hmr: { server: createHttpServer() }, watch: null },
      appType: 'custom',
      cacheDir
    });
    const fixture = new URL('../fixtures/avatar-group-children.server.ts', import.meta.url);
    const { renderAvatarGroup } = await server.ssrLoadModule(fileURLToPath(fixture));
    const { body, head }: { body: string; head: string; } = renderAvatarGroup(profile.id);
    const query = '/select-components-hydration.html?profile=' + profile.id + '&hydrate';
    await page.goto(query);
    await page.evaluate(direction => { document.documentElement.dir = direction; }, profile.direction);
    await page.addScriptTag({ type: 'module', url: '/avatar-group-children.client.ts' });
    const target = page.locator('#root');
    await expect(target).toHaveAttribute('data-hydration-ready', 'true');
    await target.evaluate((node, { body, head }) => {
      document.head.insertAdjacentHTML('beforeend', head);
      node.innerHTML = body;
    }, { body, head });

    const root = target.locator('.probe-group');
    const primary = root.locator('[data-authored-primary]');
    const action = root.locator('[data-authored-action]');
    const original = await Promise.all([root, primary, action].map(locator => locator.elementHandle()));
    await action.focus();
    await expect(action).toHaveText('Action 0');

    await target.dispatchEvent('hydrate-avatar-group');

    await expect(target).toHaveAttribute('data-hydrated', 'true');
    await expect(action).toBeFocused();
    await action.press('Enter');
    await expect.poll(() => readFrame(root, profile.prefix, original)).toEqual(frames[0]);
    await root.getByText('+3', { exact: true }).click();
    await expect(page.getByRole('textbox', { name: 'Author draft' })).toHaveValue('Draft');
  }
  finally {
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
});
