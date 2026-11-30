// Reads authored inline declarations and DOM identity across reference fixture updates.
import type { Page } from '@playwright/test';
import { expect } from '../test';

/** Snapshots the identity of every measured element before hydration or updates. */
export async function observeStyles(page: Page, parts: Record<string, string[]>) {
  const declarations = Object.entries(parts);
  const original = await Promise.all(declarations.map(([selector]) =>
    page.locator(selector).elementHandles()
  ));

  /** Reads native inline styles by selector, in the same DOM order as the React capture. */
  return () => page.evaluate(({ declarations, original }) =>
    Object.fromEntries(declarations.map(([selector, keys], slot) => {
      const nodes = document.querySelectorAll<HTMLElement | SVGElement>(selector);
      const values = Array.from(nodes, (node, index) => ({
        own: Object.fromEntries(keys.map(key => [key, node.style.getPropertyValue(key)])),
        same: node === original[slot][index]
      }));

      return [selector, values];
    })), { declarations, original }
  );
}

/** Changes the phase without moving pointer focus or the editor's selection. */
export async function setStylePhase(page: Page, phase: number) {
  if (phase > 0) {
    await page.locator('#probe-update').dispatchEvent('click');
  }

  await expect(page.locator('#probe-phase')).toHaveText(String(phase));
}
