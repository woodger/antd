import type { ElementHandle, Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-cascader-settings-reference.json'
  with { type: 'json' };
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

type Case = (typeof reference.cases)[number];
type Frame = Case['frames'][number];

/** Reads selector state and the values seen by its public style callback. */
function selectorState(root: Locator, original: ElementHandle) {
  return root.evaluate((node, original) => {
    const editor = node.querySelector<HTMLInputElement | HTMLTextAreaElement>('[role=combobox]');
    if (!editor) {
      throw new Error('Missing Cascader settings editor');
    }
    const attributes = ['maxcount', 'maxlength', 'showscrollbar', 'popupstyle'].map(
      name => node.getAttribute(name)
    );
    return {
      editor: editor.tagName,
      rootSettings: node.style.getPropertyValue('--settings'),
      leakedAttributes: attributes,
      nativeLength: editor.getAttribute('maxlength'),
      query: editor.value,
      open: editor.getAttribute('aria-expanded') === 'true',
      clear: Boolean(node.querySelector('.ant-select-clear')),
      focused: editor === document.activeElement,
      sameEditor: editor === original
    };
  }, original);
}

/** Replays the user actions and the external prop updates in the reference. */
async function act(page: Page, root: Locator, profile: Case['profile'], action: string) {
  const editor = root.getByRole('combobox');
  const menu = page.locator('.ant-cascader-menu:visible').first();
  const clear = root.getByRole('button', { name: 'Clear', exact: true });
  switch (action) {
    case 'initial': return;
    case 'fill':
      return editor.fill(profile.selection === 'north' ? 'Ridge'
        : profile.id === 'clear-retained' ? 'Region 1' : 'Region 23');
    case 'type': return editor.press('r');
    case 'choose': return menu.getByRole('menuitemcheckbox', { name: 'Region 1', exact: true }).click();
    case 'remove': return editor.press('Backspace');
    case 'clear':
      return profile.id === 'clear-retained' ? clear.click() : clear.press('Enter');
    case 'retry': return editor.fill('Region 23');
    case 'native-length': return editor.pressSequentially('Region 23');
    case 'raise-limit': return page.locator('#settings-raise').dispatchEvent('click');
    case 'owner-rejects': return editor.fill('Region 5');
    case 'owner-updates': return page.locator('#settings-update').dispatchEvent('click');
    case 'update-popup-style': return page.locator('#settings-popup-style').dispatchEvent('click');
    case 'scroll-false':
    case 'scroll-true':
    case 'scroll-optional': return page.locator('#settings-' + action).dispatchEvent('click');
    default: throw new Error('Unknown Cascader settings action: ' + action);
  }
}

/** Keeps existing Svelte query cleanup when an explicit clear removes a full selection. */
function expectedFrame(id: string, frame: Frame) {
  if (id === 'clear-retained' && frame.action === 'clear') {
    return { ...frame, query: '', clear: false, events: [...frame.events, ['search', '']] };
  }
  return frame;
}

/** Measures native scrolling on the current column independently of the selected scrollbar prop. */
function scrollState(menu: Locator) {
  return menu.evaluate(element => {
    element.scrollTop = 110;
    const style = getComputedStyle(element);
    return {
      scrollTop: element.scrollTop,
      scrollable: element.scrollHeight > element.clientHeight,
      overflow: style.overflowY,
      rows: element.children.length
    };
  });
}

/** Reads the popup's effective style after the wrapper has resolved inherited properties. */
function popupStyleState(popup: Locator) {
  return popup.evaluate(node => ({
    semantic: node.style.getPropertyValue('--semantic-popup'),
    ignored: node.style.getPropertyValue('--ignored-popup'),
    padding: node.style.padding,
    zIndex: node.style.zIndex
  }));
}

for (const { profile, frames, scroll, popup } of reference.cases) {
  test('Cascader matches the measured selector settings for ' + profile.id, async ({ page }) => {
    await page.goto('/cascader-settings.html?profile=' + profile.id);
    const root = page.locator('.settings-probe');
    const editor = root.getByRole('combobox');
    await expect(editor).toBeAttached();
    const original = await editor.elementHandle();
    const ledger = page.locator('#settings-events');
    const events: unknown[][] = [];

    for (const frame of frames) {
      const { action, events: emitted, ...state } = expectedFrame(profile.id, frame);
      await act(page, root, profile, action);
      events.push(...emitted);
      await expect.poll(() => selectorState(root, original), { message: action }).toEqual(state);
      await expect(ledger).toHaveText(JSON.stringify(events));

      const expectedScroll = scroll && Object.entries(scroll).find(
        ([value]) => action === 'scroll-' + value
      )?.[1];
      if (expectedScroll) {
        const menu = page.locator('.ant-cascader-menu:visible').first();
        await expect.poll(() => scrollState(menu), { message: action }).toEqual(expectedScroll);
      }
      const expectedStyle = popup && Object.entries(popup).find(([step]) => action === step)?.[1];
      if (expectedStyle) {
        const panel = page.locator('.ant-cascader-dropdown:visible').first();
        await expect.poll(() => popupStyleState(panel), { message: action }).toEqual(expectedStyle);
      }
    }

    await original.dispose();
  });
}
