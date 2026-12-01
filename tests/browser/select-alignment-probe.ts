import type { Page } from '@playwright/test';
import type { SelectAlignmentAction } from './fixtures/select-alignment-cases.ts';

/** Applies each step through the fixture and uses the browser's real resize notification. */
export async function actSelectAlignment(page: Page, action: SelectAlignmentAction) {
  await page.getByRole('button', { name: 'Apply alignment step' }).dispatchEvent('click');
  if (action.type === 'resize') {
    await page.setViewportSize({ width: action.width, height: action.height });
  }
}

/** Waits for the frames that publish any scheduled observer measurements. */
export async function settleSelectAlignment() {
  for (let frame = 0; frame < 5; frame++) {
    await new Promise(requestAnimationFrame);
  }
}

/** Records viewport geometry separately from the implementation's CSS inset and portal. */
export function readSelectAlignment() {
  const section = document.querySelector('#select-alignment-fixture');
  const anchor = section?.querySelector('.alignment-anchor .ant-select');
  const editor = anchor?.querySelector<HTMLInputElement>('input[role="combobox"]');
  const popup = document.querySelector<HTMLElement>('.select-alignment-popup');
  if (!anchor || !editor || !popup || !popup.getClientRects().length) {
    return null;
  }

  const field = anchor.getBoundingClientRect();
  const panel = popup.getBoundingClientRect();
  const popupCss = getComputedStyle(popup);
  const placement = [...popup.classList]
    .find(name => name.startsWith('ant-select-dropdown-placement-'));
  const leaks = section?.querySelectorAll('[popupalign],[builtinplacements],[placement],[direction]');

  /** Chromium exposes CSS layout fractions in its physical rectangles. */
  function rounded(value: number) {
    return Math.round(value * 1000) / 1000;
  }

  return {
    geometry: {
      anchor: [field.left, field.top, field.width, field.height].map(rounded),
      popup: [panel.left, panel.top, panel.width, panel.height].map(rounded),
      placement: placement ?? null,
      rootDirection: getComputedStyle(anchor).direction,
      popupDirection: popupCss.direction
    },
    editor: {
      value: editor.value,
      selection: [editor.selectionStart, editor.selectionEnd],
      focused: document.activeElement === editor,
      expanded: editor.getAttribute('aria-expanded')
    },
    semantic: anchor.classList.contains('alignment-props-match'),
    leaks: leaks?.length ?? 0,
    surface: {
      position: popupCss.position,
      parent: popup.closest('.alignment-host') ? 'host'
        : popup.closest('#select-alignment-fixture') ? 'fixture' : 'document',
      insets: [popup.style.left, popup.style.top, popup.style.right, popup.style.bottom]
    }
  };
}
