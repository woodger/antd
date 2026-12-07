// Replays icon options and loading in the mounted Tree and DirectoryTree.
import type { Page } from '@playwright/test';

export const treeGraphicProfiles = [
  { id: 'tree', prefix: 'ant-tree', direction: 'ltr' },
  { id: 'directory', prefix: 'archive-tree', direction: 'rtl' }
] as const;
export type TreeGraphicProfile = (typeof treeGraphicProfiles)[number];
export const treeGraphicViewport = { width: 920, height: 720 };
export const treeGraphicPhases = [
  'composed', 'zero', 'false', 'null', 'empty-array', 'computed',
  'pending', 'pending-leaf', 'pending-own', 'defaults'
] as const;
export type TreeGraphicPhase = (typeof treeGraphicPhases)[number];
export const treeGraphicValues = { zero: 0, false: false, null: null, 'empty-array': [] } as const;

/** Reads the authored markup and the remaining standard switcher and icon slots. */
function readGraphics(prefix: string) {
  /** Records actual nodes and glyphs so a text-only replacement cannot pass. */
  function graphic(element: Element | null) {
    if (!element) {
      return null;
    }

    return {
      text: element.textContent,
      parts: [...element.querySelectorAll('[data-tree-graphic]')].map(part => part.outerHTML),
      glyphs: [...element.querySelectorAll('svg[data-icon]')].map(svg => svg.getAttribute('data-icon'))
    };
  }

  const tree = document.querySelector('#tree-graphics');
  const rows = [...tree?.querySelectorAll('.' + prefix + '-treenode[role=treeitem]') ?? []].map(row => {
    const content = row.querySelector('.' + prefix + '-node-content-wrapper');
    const title = content?.querySelector('.' + prefix + '-title');
    const switcher = row.querySelector('.' + prefix + '-switcher');
    const icon = content?.querySelector('.' + prefix + '-iconEle') ?? null;
    const iconStates = [...icon?.classList ?? []].filter(name =>
      name.startsWith(prefix + '-icon__') || name === prefix + '-icon_loading');

    return {
      title: title?.textContent,
      expanded: row.getAttribute('aria-expanded'),
      selected: Boolean(content?.classList.contains(prefix + '-node-selected')),
      switcher: graphic(switcher),
      leafLine: Boolean(switcher?.querySelector('.' + prefix + '-switcher-leaf-line')),
      icon: graphic(icon),
      iconStates: iconStates.sort()
    };
  });

  return { rows, events: document.getElementById('tree-graphics-events')?.textContent };
}

/** Changes live graphics while retaining the selected row and an outside editor's draft. */
export async function observeTreeGraphics(page: Page, profile: TreeGraphicProfile) {
  const host = page.locator('#tree-graphics');
  const advance = host.getByRole('button', { name: 'Next tree graphics' });
  const editor = host.getByRole('textbox', { name: 'Tree graphics draft' });
  const row = host.locator('.' + profile.prefix + '-treenode').filter({ hasText: 'Root' });
  const selected = row.locator('.' + profile.prefix + '-node-content-wrapper');
  const pending = host.locator('.' + profile.prefix + '-treenode').filter({ hasText: 'Pending branch' });
  const originals = await Promise.all([row.elementHandle(), selected.elementHandle()]);
  await editor.fill('Retained draft');
  await editor.evaluate((node: HTMLInputElement) => node.setSelectionRange(1, 5, 'backward'));

  try {
    const frames = [{ phase: 'composed', state: await page.evaluate(readGraphics, profile.prefix) }];
    for (const phase of treeGraphicPhases.slice(1)) {
      await advance.dispatchEvent('click');
      await page.waitForFunction(phase => {
        return document.querySelector('#tree-graphics')?.getAttribute('data-phase') === phase;
      }, phase);

      if (phase === 'pending') {
        await pending.locator('.' + profile.prefix + '-switcher').dispatchEvent('click');
        await pending.locator('.' + profile.prefix + '-switcher-loading-icon').waitFor();
      }
      if (phase === 'defaults') {
        await page.waitForFunction(() => {
          return document.getElementById('tree-graphics-events')?.textContent?.includes('settled:pending');
        });
      }
      frames.push({ phase, state: await page.evaluate(readGraphics, profile.prefix) });
    }

    const sameRow = await row.evaluate((node, original) => node === original, originals[0]);
    const sameSelector = await selected.evaluate((node, original) => node === original, originals[1]);
    const draft = await editor.evaluate((node: HTMLInputElement) => ({
      focused: document.activeElement === node, value: node.value,
      selection: [node.selectionStart, node.selectionEnd, node.selectionDirection]
    }));
    return { frames, sameRow, sameSelector, draft };
  }
  finally {
    await Promise.all(originals.map(original => original.dispose()));
  }
}
