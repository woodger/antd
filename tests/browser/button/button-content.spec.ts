import type { ElementHandle, Page } from '@playwright/test';
import { expect, test } from '../test';
import reference from '../fixtures/ant-design-button-content-reference.json' with { type: 'json' };
import type { ButtonContentProfile } from '../fixtures/button-content.types';

/** Opens the public package fixture and prepares the BackTop scroll owner when present. */
async function openProfile(page: Page, sample: string, options: Record<string, string> = {}) {
  const search = new URLSearchParams({ fixture: 'button-content', sample, ...options });
  await page.goto(`/?${search}`);
  await expect(page.locator('#button-content-fixture')).toBeAttached();
  if (sample === 'float-back-top') {
    await page.locator('#scroll-probe').evaluate(node => { node.scrollTop = 80; });
  }
}

/** Finds the action roots without using the exact labels under test. */
function actionSelector(family: ButtonContentProfile['family']) {
  switch (family) {
    case 'popconfirm': return '.ant-popconfirm-buttons > .ant-btn';
    case 'float-group': return '.array-group-trigger';
    default: return '#array-action';
  }
}

/** Records rendered parts, semantic styles, panel state, and retained action roots. */
async function snapshot(page: Page, selector: string, initial?: ElementHandle[]) {
  return page.evaluate(({ selector, initial }) => {
    const popup = document.querySelector<HTMLElement>('.ant-popconfirm[data-ant-popover]');
    const actionNodes = [...document.querySelectorAll(selector)];

    /** Reads the original text within each authored part, including its spaces. */
    function describe(node: ChildNode) {
      const element = node instanceof Element ? node : undefined;
      const icon = element?.classList.contains('ant-btn-icon');
      const badge = element?.classList.contains('ant-float-btn-badge');
      const semantic = element?.classList.contains('array-label');
      const mark = element?.matches('[data-array-mark]') ? element
        : element?.querySelector('[data-array-mark]');
      // Badge owns an additional live-region announcement in the Svelte package.
      const count = badge ? element?.querySelector('.ant-badge-count') : undefined;
      return {
        tag: element?.localName ?? null,
        ...(icon ? { icon } : {}),
        ...(badge ? { badge } : {}),
        ...(mark ? { mark: mark.getAttribute('data-array-mark'), markTag: mark.localName } : {}),
        ...(element && semantic && !badge ? { color: getComputedStyle(element).color } : {}),
        text: (count ?? node).textContent
      };
    }

    return {
      actions: actionNodes.map(node => {
        // These flex roots already contain formatting whitespace between Svelte blocks.
        const parts = [...node.childNodes].filter(child => child.nodeType === 1
          || child.nodeType === 3 && child.textContent?.trim()).map(describe);
        return {
          tag: node.localName,
          text: parts.map(part => part.text).join(''),
          cjk: node.classList.contains('ant-btn-two-chinese-chars'),
          iconOnly: node.classList.contains('ant-btn-icon-only'),
          floatIconOnly: node.classList.contains('ant-float-btn-icon-only'),
          loading: node.classList.contains('ant-btn-loading'),
          parts
        };
      }),
      messageIcon: popup?.querySelector('.ant-popconfirm-message-icon')?.textContent ?? null,
      tooltip: document.querySelector('[data-ant-tooltip]:popover-open .ant-tooltip-container')
        ?.textContent ?? null,
      visible: popup ? popup.matches(':popover-open') && !popup.hidden : null,
      retained: initial ? actionNodes.map((node, index) => node === initial[index]) : null
    };
  }, { selector, initial });
}

/** Calls the fixture owner without moving focus off the native action. */
async function invoke(page: Page, name: string) {
  await page.getByRole('button', { name, exact: true })
    .evaluate((button: HTMLButtonElement) => button.click());
}

for (const entry of reference.cases) {
  const sample = entry as ButtonContentProfile;
  test(`structured action content follows ${sample.name}`, async ({ page }) => {
    await openProfile(page, sample.name);
    const selector = actionSelector(sample.family);
    const actions = page.locator(selector);
    await expect(actions.first()).toBeAttached();
    if (sample.tooltip) {
      await actions.hover();
    }
    let initial: ElementHandle[] | undefined;

    for (const { frame, ...expected } of entry.frames) {
      if (frame === 'closed') {
        initial = await actions.elementHandles();
      }
      if (frame === 'closed' || frame === 'reopened') {
        await invoke(page, 'Toggle action panel');
      }
      else if (frame === 'updated') {
        await invoke(page, 'Update action arrays');
      }

      // Native wrappers carry semantic styles around opaque Snippets.
      const expectedActions = expected.actions.map(action => ({
        ...action,
        parts: action.parts.map(part =>
          'mark' in part && part.mark === 'label' ? { ...part, tag: 'span' } : part)
      }));
      await expect.poll(() => snapshot(page, selector, initial)).toEqual({
        ...expected,
        actions: expectedActions,
        // React treats a direct FloatButton tooltip array as an options object.
        tooltip: sample.tooltip ? 'Hint 0 changes' : expected.tooltip
      });
    }
  });
}

test('observes a sole nested Chinese Snippet while retaining the focused action', async ({ page }) => {
  await openProfile(page, 'button-cjk-one', { snippet: 'true' });
  const button = page.locator('#array-action');
  const label = button.locator('[data-array-mark="label"]');
  await button.focus();
  const original = await label.elementHandle();
  await expect(button).toHaveClass(/ant-btn-two-chinese-chars/);
  await expect(button).toHaveAccessibleName('确定');

  await invoke(page, 'Update Snippet capture');

  await expect(button).not.toHaveClass(/ant-btn-two-chinese-chars/);
  await expect(button).toHaveAccessibleName('Done');
  await expect(button).toBeFocused();
  expect(await label.evaluate((node, before) => node === before, original)).toBe(true);
  await page.keyboard.press('Enter');
  await expect(page.getByLabel('Action clicks')).toHaveText('1');
});

test('keeps a closed Popconfirm action snapshot across reactive array edits', async ({ page }) => {
  await openProfile(page, 'popconfirm-retained', { mutable: 'true' });
  const popup = page.getByRole('dialog', { name: 'Review changes', includeHidden: true });
  const ok = popup.locator('.ant-popconfirm-buttons > .ant-btn').last();
  await ok.focus();
  const original = await ok.elementHandle();

  await invoke(page, 'Update action arrays');

  await expect(ok).toHaveText('+02 Run 2 changes');
  await expect(ok).toBeFocused();
  await invoke(page, 'Toggle action panel');
  await expect(popup).toBeHidden();
  await invoke(page, 'Update action arrays');
  await invoke(page, 'Update Snippet capture');

  await expect(ok).toHaveText('+02 Run 2 edits');
  await expect(popup.locator('.ant-popconfirm-message-icon')).toHaveText('I2');
  await invoke(page, 'Toggle action panel');
  await expect(popup).toBeVisible();
  await expect(ok).toHaveText('+03 Run 3 edits');
  await expect(popup.locator('.ant-popconfirm-message-icon')).toHaveText('I3');
  expect(await ok.evaluate((node, before) => node === before, original)).toBe(true);
});
