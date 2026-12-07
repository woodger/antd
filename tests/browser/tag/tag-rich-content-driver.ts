// Observes authored Tag content together with the close and selection interactions it surrounds.
import type { Page } from '@playwright/test';

export interface TagRichContentProfile {
  id: string;
  direction: 'ltr' | 'rtl';
  contextClose?: boolean;
}

export const tagRichContentProfiles: readonly TagRichContentProfile[] = [
  { id: 'local-close', direction: 'ltr' },
  { id: 'context-close', direction: 'rtl', contextClose: true }
];

export const tagRichViewport = { width: 900, height: 580 };

/** Reads authored markup and semantic state through the equivalent public controls. */
async function tagFrame(page: Page, step: string) {
  return page.evaluate(step => {
    /** Reads authored elements and visible text, with a separate measurement for the close control. */
    function content(node: Element | null | undefined, close?: Element | null) {
      if (!node) {
        return null;
      }

      const parts = Array.from(node.querySelectorAll<HTMLElement>('[data-tag-content-part]'))
        .filter(child => !close?.contains(child));
      const label = close ? Array.from(node.childNodes)
        .filter(child => child !== close && child.nodeType !== Node.COMMENT_NODE)
        .map(child => child.textContent).join('') : node.textContent ?? '';
      return {
        text: label.replace(/\s+/g, ' ').trim(),
        parts: parts.map(child => [child.dataset.tagContentPart, child.localName, child.textContent])
      };
    }

    /** Reduces only the established native role and hidden DOM differences. */
    function tag(node: Element | null) {
      if (!node?.getClientRects().length) {
        return null;
      }

      const close = node.querySelector('.ant-tag-close-icon');
      const slot = node.querySelector('.tag-rich-content-slot');
      return { ...content(node, close), slot: content(slot), close: content(close),
        closeName: close?.getAttribute('aria-label') ?? null,
        selected: node.getAttribute('aria-pressed') ?? node.getAttribute('aria-checked') };
    }

    const primary = document.querySelector('#tag-rich-primary');
    const group = document.querySelectorAll('#tag-rich-group .ant-tag-checkable');
    const edges = document.querySelectorAll<HTMLElement>('[data-tag-edge]');
    const output = document.querySelector('#tag-rich-events');
    return {
      step,
      primary: tag(primary),
      checkable: tag(document.querySelector('#tag-rich-checkable')),
      group: Array.from(group, tag),
      edges: Array.from(edges, edge => ({ id: edge.dataset.tagEdge, ...tag(edge) })),
      closeFocused: Boolean(document.activeElement?.matches('#tag-rich-primary .ant-tag-close-icon')),
      events: JSON.parse(output?.textContent ?? '[]') as unknown[]
    };
  }, step);
}

/** Updates content while the same close control is focused, then closes the tag with Enter. */
export async function observeTagRichContent(page: Page) {
  const primary = page.locator('#tag-rich-primary');
  const close = primary.getByRole('button', { name: 'Remove composed tag', exact: true });
  const group = page.locator('#tag-rich-group .ant-tag-checkable').filter({
    has: page.locator('[data-tag-content-part="group-label"]')
  });
  await close.waitFor();

  const initial = await tagFrame(page, 'initial');
  await page.locator('#tag-rich-checkable').press('Space');
  await group.press('Space');
  const selected = await tagFrame(page, 'selected');

  await close.press('Enter');
  const vetoed = await tagFrame(page, 'vetoed');
  const controls = [primary, close, group];
  const originals = await Promise.all(controls.map(control => control.elementHandle()));
  await page.locator('#tag-rich-update').dispatchEvent('click');
  const revised = await tagFrame(page, 'revised');
  const sameNodes = await Promise.all(controls.map((control, index) =>
    control.evaluate((node, before) => node === before, originals[index])));
  await Promise.all(originals.map(original => original?.dispose()));

  await close.press('Enter');
  await primary.waitFor({ state: 'hidden' });
  await page.evaluate(async () => {
    // Let the browser release focus after display changes in either renderer.
    for (let frame = 0; frame < 2; frame++) {
      const paint = new Promise(requestAnimationFrame);
      await paint;
    }
  });
  const closed = await tagFrame(page, 'closed');
  return { sameNodes, frames: [initial, selected, vetoed, revised, closed] };
}
