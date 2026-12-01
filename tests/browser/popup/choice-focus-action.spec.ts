import type { ElementHandle, Locator, Page } from '@playwright/test';
import reference from '../../reference/ant-design-choice-focus-action-reference.json'
  with { type: 'json' };
import type { ChoiceFocusActionProfile } from '../fixtures/ChoiceFocusActionFixture.svelte';
import { expect, test } from '../test';

test.use({ viewport: reference.reference.viewport, locale: 'en-US', reducedMotion: 'reduce' });

type Frame = (typeof reference.cases)[number]['frames'][number];

/** Projects the established close order for editors wired directly to native blur. */
function expectedState(profile: ChoiceFocusActionProfile, frame: Frame) {
  const { action, ...state } = frame;
  const direct = !profile.editor || profile.editor === 'children';
  const tail = state.events.length - 2;
  if (action === 'blur' && direct && state.events[tail]?.[0] === 'blur'
    && state.events[tail + 1]?.[0] === 'open' && state.events[tail + 1]?.[1] === false) {
    const events = [...state.events.slice(0, tail), state.events[tail + 1], state.events[tail]];
    return { ...state, events };
  }
  return state;
}

/** Replays a physical pointer, Tab, or an external controlled update. */
async function act(page: Page, editor: Locator, profile: ChoiceFocusActionProfile, action: string) {
  if (action === 'focus') {
    const start = page.locator('#before');
    await start.focus();
    await start.press('Tab');
  }
  else if (action === 'pointer') {
    const target = profile.editor === 'root' || profile.pointerTarget === 'editor' ? editor
      : profile.pointerTarget === 'suffix' ? page.locator('.focus-audit .ant-select-suffix')
        : page.locator('.focus-audit .ant-select');
    await target.click();
  }
  else if (action === 'accept') {
    await page.locator('#accept').dispatchEvent('click');
  }
  else if (action === 'blur') {
    await page.locator('#after').focus();
  }
}

/** Reads the actual focused node and owner callback ledger from the browser. */
function focusState(editor: Locator, original: ElementHandle) {
  return editor.evaluate((field, before) => {
    const root = field.closest<HTMLElement>('.ant-select');
    const overlays = [...document.querySelectorAll('.ant-select-dropdown')];
    const popup = overlays.some(node => !node.classList.contains('ant-select-dropdown-hidden')
      && node.getClientRects().length > 0 && !node.hasAttribute('hidden'));
    return {
      marker: root?.style.getPropertyValue('--focus-action') ?? null,
      leakedAction: field.hasAttribute('showaction') || Boolean(root?.hasAttribute('showaction')),
      editor: field.localName,
      focused: field === document.activeElement,
      sameEditor: field === before,
      expanded: field.getAttribute('aria-expanded'),
      popup,
      events: JSON.parse(document.getElementById('focus-events')?.textContent ?? '[]')
    };
  }, original);
}

for (const sample of reference.cases) {
  test(`showAction follows the original focus request for ${sample.profile.id}`, async ({ page }) => {
    await page.goto('/choice-focus-action.html?profile=' + sample.profile.id);
    const editor = page.getByRole('combobox', { name: 'Focus audit' });
    const original = await editor.elementHandle();

    for (const frame of sample.frames) {
      await act(page, editor, sample.profile, frame.action);
      await expect.poll(() => focusState(editor, original), { message: frame.action })
        .toEqual(expectedState(sample.profile, frame));
    }
  });
}
