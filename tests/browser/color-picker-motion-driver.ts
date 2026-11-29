import type { Page } from '@playwright/test';
import type { ColorPickerMotionCase } from './fixtures/color-picker-motion-cases.ts';
import { advanceTreeSelectMotionFrames } from './tree-select-motion-metrics.ts';

interface ElementIds {
  popup: WeakMap<Element, number>;
  editor: WeakMap<Element, number>;
  nextPopup: number;
  nextEditor: number;
}

/** Reads public DOM, CSS effects, and the open requests for both implementations. */
export function readColorPickerMotion() {
  const scope = window as Window & { colorPickerMotionIds?: ElementIds };
  const ids = scope.colorPickerMotionIds ??= {
    popup: new WeakMap(), editor: new WeakMap(), nextPopup: 0, nextEditor: 0
  };
  const popup = document.querySelector<HTMLElement>('.motion-audit-popup');
  const draft = popup?.querySelector<HTMLInputElement>('[data-color-motion-draft]');
  if (popup && !ids.popup.has(popup)) ids.popup.set(popup, ++ids.nextPopup);
  if (draft && !ids.editor.has(draft)) ids.editor.set(draft, ++ids.nextEditor);

  const visible = Boolean(popup?.getClientRects().length);
  const css = visible && popup ? getComputedStyle(popup) : undefined;
  const transform = css && new DOMMatrixReadOnly(css.transform === 'none' ? undefined : css.transform);
  const phases = [...(popup?.classList ?? [])].filter(name =>
    /-zoom-big-(appear|enter|leave)(?:-(prepare|start|active))?$/.test(name)).sort();
  const requests = document.querySelector('[data-color-motion-requests]')?.textContent ?? '[]';

  return {
    node: popup ? ids.popup.get(popup) ?? null : null,
    visible,
    phases,
    effect: popup?.getAnimations().map(animation => {
      const effect = animation.effect;
      return {
        name: animation instanceof CSSAnimation ? animation.animationName : null,
        duration: effect?.getTiming().duration ?? null,
        easing: effect?.getTiming().easing ?? null
      };
    }) ?? [],
    scale: transform ? [transform.a, transform.d] : null,
    opacity: css ? Number(css.opacity) : null,
    position: css ? [popup?.style.left, popup?.style.top] : null,
    portal: visible ? Boolean(popup?.closest('[data-color-motion-portal]')) : null,
    inert: visible ? popup?.inert ?? false : null,
    draft: draft ? {
      node: ids.editor.get(draft), value: draft.value,
      selection: [draft.selectionStart, draft.selectionEnd]
    } : null,
    requests: JSON.parse(requests) as boolean[]
  };
}

/** Captures complete open and close cycles, including a reversal before leave finishes. */
export async function captureColorPickerMotion(page: Page, sample: ColorPickerMotionCase) {
  const popup = page.locator('.motion-audit-popup');
  const draft = popup.locator('[data-color-motion-draft]');
  const trigger = page.locator('[data-color-motion-trigger]');
  const frames: { step: string; state: ReturnType<typeof readColorPickerMotion>; }[] = [];

  /** Lets prepare and active render while the CSS clock keeps the effect at its start. */
  async function read(step: string, advance = 8) {
    await page.evaluate(advanceTreeSelectMotionFrames, advance);
    frames.push({ step, state: await page.evaluate(readColorPickerMotion) });
  }

  /** Triggers the component's actual click handler without moving the pointer during motion. */
  async function toggle() {
    await trigger.evaluate((element: HTMLElement) => element.click());
  }

  /** Sends an end event from the selected node and lets the owner release its painted frame. */
  async function end(child = false) {
    const surface = child ? draft : popup;
    if (await surface.count()) {
      await surface.dispatchEvent('animationend', { bubbles: true });
    }
  }

  if (!sample.initiallyOpen) {
    await read('initial', 0);
    await toggle();
  }
  await read('appear');
  await end();
  await read('open', 4);

  await draft.evaluate((element: HTMLInputElement) => {
    element.value = 'unfinished draft';
    element.setSelectionRange(1, 4);
  });
  await toggle();
  await read('leave');
  if (sample.motion !== false) {
    await end(true);
    await read('descendant-end', 2);
  }
  if (!sample.interrupt) {
    await end();
    await read('closed', 4);
  }

  await toggle();
  await read('enter');
  await end();
  await read('reopened', 4);
  await toggle();
  await read('final-leave');
  await end();
  await read('final-closed', 4);

  return frames;
}
