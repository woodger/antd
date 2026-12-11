import type { Page } from '@playwright/test';

export const listyRendererProfiles = ['raw', 'raw-grouped', 'virtual', 'virtual-sticky'] as const;
export type ListyRendererProfile = (typeof listyRendererProfiles)[number];
export type ListyRendererGroup = 0 | '' | 'last';

export interface ListyRendererRow {
  id: number;
  team: ListyRendererGroup;
  label: string;
}

export const listyRendererHeight = 160;
export const listyRendererStyles = {
  item: { height: 42, padding: 0, boxSizing: 'border-box' },
  groupHeader: { height: 30, padding: 0, boxSizing: 'border-box' }
} as const;

/** Gives both fixtures interleaved groups with falsy keys and a reordered update. */
export function listyRendererRows(updated: boolean): readonly ListyRendererRow[] {
  const teams = [0, '', 'last'] as const;
  const ids = Array.from({ length: 18 }, (_, index) => index);
  if (updated) {
    [ids[6], ids[7]] = [ids[7], ids[6]];
  }

  return ids.map(id => ({ id, team: teams[id % teams.length], label: updated ? 'updated' : 'initial' }));
}

/** Selects raw, virtual and sticky branches with the same options in both frameworks. */
export function listyRendererOptions(profile: ListyRendererProfile) {
  return {
    virtual: profile === 'virtual' || profile === 'virtual-sticky',
    grouped: profile === 'raw-grouped' || profile === 'virtual-sticky',
    sticky: profile === 'virtual-sticky'
  };
}

/** Formats the original position and recognizes the row object from the supplied data. */
export function listyRendererItemText(item: ListyRendererRow, index: number, original: boolean) {
  return `${item.id}|${index}|${item.label}|${original}|<tag>|`;
}

/** Records the full group membership and the raw group key in the heading. */
export function listyRendererGroupText(
  key: ListyRendererGroup, items: ListyRendererRow[], original: boolean
) {
  return `${JSON.stringify(key)}|${items.map(item => item.id).join(',')}|${items[0]?.label}|${original}|`;
}

/** Compares authored output, retained editor state, and the virtual window after scrolling. */
export async function observeListyRenderers(page: Page, profile: ListyRendererProfile) {
  const { virtual, grouped, sticky } = listyRendererOptions(profile);
  const editor = page.getByRole('textbox', { name: 'Row draft' });
  const update = page.getByRole('button', { name: 'Update rendered list' });
  const farId = grouped ? 2 : 16;
  await editor.waitFor();

  /** Lists raw rows in display order and samples visible rows in a virtual window. */
  function snapshot() {
    return page.locator('.listy-render-audit').evaluate((root, { virtual, grouped, farId }) => {
      const rows = Array.from(root.querySelectorAll('.ant-listy-item'), row => row.textContent.trim());
      const headings = Array.from(root.querySelectorAll(
        '.ant-listy-group-header:not(.ant-listy-group-header-fixed)'
      ), heading => heading.textContent.trim());
      const first = rows.find(row => row.startsWith('0|'));
      const next = rows.find(row => row.startsWith(grouped ? '3|' : '1|'));
      const far = rows.find(row => row.startsWith(`${farId}|`));
      const fixed = root.querySelector('.ant-listy-group-header-fixed');
      return {
        rows: virtual ? [first ?? null, next ?? null, far ?? null] : rows,
        headings: virtual ? headings.filter(heading => heading.startsWith('0|')) : headings,
        windowed: rows.length < 18,
        fixed: fixed?.textContent.trim() ?? null,
        escaped: !root.querySelector('tag')
      };
    }, { virtual, grouped, farId });
  }

  const initial = await snapshot();
  await editor.fill('Edited row draft');
  const original = await editor.elementHandle();
  let edit;
  try {
    await update.dispatchEvent('click');
    await page.getByText('0|0|updated|true|<tag>|0', { exact: true }).waitFor();
    edit = {
      ...await snapshot(),
      retained: await editor.evaluate((node, before) => node === before, original),
      draft: await editor.inputValue(),
      focused: await editor.evaluate(node => node.ownerDocument.activeElement === node)
    };
  }
  finally {
    await original.dispose();
  }

  if (!virtual) {
    return { initial, edit };
  }

  await page.getByRole('button', { name: 'Scroll rendered list' }).click();
  await page.waitForFunction(({ farId, sticky }) => {
    const far = Array.from(document.querySelectorAll('.listy-render-audit .ant-listy-item'))
      .some(node => node.textContent.trim().startsWith(`${farId}|`));
    const fixed = document.querySelector('.listy-render-audit .ant-listy-group-header-fixed');
    return far && (!sticky || fixed?.textContent.startsWith('"last"|'));
  }, { farId, sticky });
  const scrolled = await snapshot();

  if (!sticky) {
    return { initial, edit, scrolled };
  }

  await update.dispatchEvent('click');
  await page.locator('.ant-listy-group-header-fixed').filter({ hasText: /\|initial\|/ }).waitFor();
  return { initial, edit, scrolled, refreshedWhileSticky: await snapshot() };
}
