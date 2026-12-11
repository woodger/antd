// Shares layout changes and observed size readings between the React and Svelte fixtures.
import type { Page } from '@playwright/test';

export const resizeObservationProfiles = ['plain', 'autosize'] as const;
export type ResizeObservationProfile = typeof resizeObservationProfiles[number];
export const resizeObservationViewport = { width: 960, height: 640 };
export const resizeObservationStyle = {
  width: 200,
  height: 64,
  padding: 6,
  border: '1px solid #333',
  boxSizing: 'border-box',
  fontSize: 12,
  lineHeight: '20px',
  fontFamily: 'monospace',
  transformOrigin: 'top left'
} as const;
export const resizeObservationCommands = [
  'scale', 'paint', 'widen', 'unscale', 'grow', 'shrink', 'toggle-autosize'
] as const;
export const resizeObservationRows = { minRows: 2, maxRows: 3 } as const;
export const resizeObservationText = {
  short: 'One row', long: 'First row\nSecond row\nThird row\nFourth row'
};

/** Captures CSS layout, transformed dimensions, and callbacks after the current resize settles. */
export async function observeTextAreaResize(page: Page) {
  const editor = page.locator('#resize-observation-editor');
  const original = await editor.elementHandle();
  let observed = 0;

  /** Reads the frame after the observer and any follow-up animation frame run. */
  async function snapshot(step: string) {
    await page.evaluate(async () => {
      for (let index = 0; index < 5; index++) {
        await new Promise(requestAnimationFrame);
      }
    });
    const { count, ...state } = await editor.evaluate((node: HTMLTextAreaElement, { original, observed }) => {
      const bounds = node.getBoundingClientRect();
      const callbacks: [number, number][] = JSON.parse(
        document.querySelector('#resize-observation-events')?.textContent ?? '[]'
      );
      return {
        bounds: [Math.floor(bounds.width), Math.floor(bounds.height)],
        layout: [node.offsetWidth, node.offsetHeight],
        value: node.value,
        focused: document.activeElement === node,
        sameEditor: node === original,
        resized: callbacks.slice(observed),
        count: callbacks.length
      };
    }, { original, observed });
    observed = count;
    return { step, ...state };
  }

  try {
    await editor.focus();
    await page.waitForFunction(() => {
      const text = document.querySelector('#resize-observation-events')?.textContent;
      return (JSON.parse(text ?? '[]') as unknown[]).length > 0;
    });
    const frames = [await snapshot('initial')];
    for (const step of resizeObservationCommands) {
      await page.locator(`[data-resize-observation="${step}"]`)
        .evaluate((node: HTMLButtonElement) => node.click());
      frames.push(await snapshot(step));
    }
    return frames;
  }
  finally {
    await original?.dispose();
  }
}
