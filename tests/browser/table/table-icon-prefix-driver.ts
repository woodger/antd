import type { Locator, Page } from '@playwright/test';

export const tableIconProfiles = [
  { id: 'canonical', componentPrefix: 'ant', tablePrefix: 'ant-table' },
  { id: 'provider', componentPrefix: 'suite', tablePrefix: 'suite-table' },
  { id: 'local', componentPrefix: 'suite', tablePrefix: 'grid' }
] as const;

export const tableIconTheme = {
  token: {
    motion: false, fontSize: 16, colorPrimary: '#146cac', colorTextDisabled: '#656d78',
    colorIcon: '#34495e', colorIconHover: '#284d6d'
  }
};
export const tableIconRows = [
  { key: 'beta', name: 'Beta' }, { key: 'alpha', name: 'Alpha' }, { key: 'alpine', name: 'Alpine' }
];
export const tableIconFilters = tableIconRows.map(row => ({ value: row.key, text: row.name }));

type TableIconProfile = typeof tableIconProfiles[number];
type GlyphMeasurement = {
  classes: string[];
  color: string;
  fontSize: string;
  verticalAlign: string;
  width: string;
  height: string;
  viewBox: string | null;
  path?: string | null;
};

/** Measures the glyph owner independently of the SVG and of framework classes on either node. */
async function readGlyphs(root: Locator, prefix: string, includePath = false) {
  return root.evaluate((field, { tablePrefix, includePath }) => {
    const glyphs = {
      up: `.${tablePrefix}-column-sorter-up`,
      down: `.${tablePrefix}-column-sorter-down`,
      filter: `.${tablePrefix}-filter-trigger:not(:has([data-authored-icon]))`,
      selection: `.${tablePrefix}-selection-extra`,
      search: `.${tablePrefix}-filter-dropdown-search-input`
    };
    const namespace = /^(?:anticon|glyph|local|moved)(?:-|$)/;
    const measurements: Record<string, GlyphMeasurement> = {};

    for (const [name, selector] of Object.entries(glyphs)) {
      const control = field.querySelector(selector);
      if (!control) {
        continue;
      }
      const svg = control.querySelector('svg');
      if (!svg) {
        throw new Error(`Missing ${name} SVG in ${tablePrefix}`);
      }

      const owner = [svg, svg.parentElement].find(node => node &&
        [...node.classList].some(token => namespace.test(token))) ?? svg;
      const { color, fontSize, verticalAlign } = getComputedStyle(owner);
      const { width, height } = getComputedStyle(svg);
      measurements[name] = {
        classes: [...owner.classList].filter(token => namespace.test(token)).sort(),
        color, fontSize, verticalAlign, width, height, viewBox: svg.getAttribute('viewBox'),
        ...(includePath && { path: svg.querySelector('path')?.getAttribute('d') })
      };
    }

    return measurements;
  }, { tablePrefix: prefix, includePath });
}

/** Records one namespace for each sibling and nested owner. */
async function readHeaders(page: Page, profile: TableIconProfile, includePath = false) {
  const fields = ['outside', 'primary', 'inherit', 'local', 'reset'];
  const headers = await Promise.all(fields.map(field => readGlyphs(
    page.locator(`#table-icons-${field}`), field === 'outside' ? 'ant-table' : profile.tablePrefix,
    includePath && field === 'primary'
  )));
  return Object.fromEntries(fields.map((field, index) => [field, headers[index]]));
}

/** Changes only icon context while the search editor owns focus. */
async function renameIcons(page: Page, prefix: string) {
  await page.locator('#table-icon-prefix-value').evaluate((input: HTMLInputElement, value) => {
    input.value = value;
    input.dispatchEvent(new Event('input', { bubbles: true }));
  }, prefix);
  await page.locator(`[data-table-icon-prefix-value="${prefix}"]`).waitFor();
}

/** Keeps the pending option and the search selection through two updates of the icon context. */
async function observeFilter(page: Page, profile: TableIconProfile) {
  const prefix = profile.tablePrefix;
  const primary = page.locator('#table-icons-primary');
  const trigger = primary.locator(`.${prefix}-filter-trigger`).first();
  const portal = page.locator('#table-icons-portal');
  const panel = portal.locator(`.${prefix}-filter-dropdown`);
  const editor = panel.getByPlaceholder('Search in filters', { exact: true });
  await trigger.click();
  await editor.fill('al');
  await panel.getByText('Alpha', { exact: true }).click();
  await editor.focus();
  await page.mouse.move(1030, 770);
  const original = await panel.evaluateHandle((node, tablePrefix) => {
    const input = node.querySelector('input[type="text"], input:not([type])');
    if (!(input instanceof HTMLInputElement)) {
      throw new Error('Table filter search input is missing');
    }
    input.setSelectionRange(0, 1, 'backward');
    return { panel: node, input, glyph: node.querySelector(`.${tablePrefix}-filter-dropdown-search svg`) };
  }, prefix);

  try {
    const initial = (await readGlyphs(portal, prefix, true)).search;
    const transitions = [];
    for (const namespace of ['moved', 'anticon']) {
      await renameIcons(page, namespace);
      const retained = await panel.evaluate((node, previous) => ({
        samePanel: node === previous.panel, sameEditor: node.contains(previous.input),
        sameGlyph: previous.glyph !== null && node.contains(previous.glyph),
        focused: document.activeElement === previous.input, query: previous.input.value,
        selection: [previous.input.selectionStart, previous.input.selectionEnd,
          previous.input.selectionDirection],
        choices: Array.from(node.querySelectorAll<HTMLInputElement>('input[type="checkbox"]'),
          input => input.checked)
      }), original);
      transitions.push({ namespace, retained, search: (await readGlyphs(portal, prefix)).search,
        headers: await readHeaders(page, profile) });
    }

    await panel.getByRole('button', { name: 'OK', exact: true }).click();
    await panel.waitFor({ state: 'hidden' });
    const triggerColor = await trigger.evaluate(node => getComputedStyle(node).color);
    const rows = await primary.locator('tbody tr').allTextContents();
    return { initial, transitions, triggerColor, rows: rows.map(text => text.trim()) };
  }
  finally {
    await original.dispose();
  }
}

/** Reads consumer glyphs by their own class and confirms that header actions still work. */
export async function observeTableIcons(page: Page, profile: TableIconProfile) {
  const primary = page.locator('#table-icons-primary');
  const sort = primary.locator(`.${profile.tablePrefix}-column-sorters`).first();
  await sort.click();
  await page.mouse.move(1030, 770);
  const headers = await readHeaders(page, profile, true);
  const filter = await observeFilter(page, profile);
  const authored = await primary.locator('[data-authored-icon]').evaluateAll(nodes =>
    nodes.map(node => node.getAttribute('class')));
  return { headers, filter, authored, events: await page.locator('#table-icons-events').textContent() };
}
