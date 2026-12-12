// Build real consumers of the public package entry. Measure the entire production
// output so moving code between chunks cannot conceal a regression.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build, normalizePath } from 'vite';
import { afterEach, expect, test, vi } from 'vitest';

const entry = normalizePath(fileURLToPath(new URL('client.js', import.meta.url)));
const component = normalizePath(fileURLToPath(new URL('Example.svelte', import.meta.url)));

/** Exercise the published Quick start verbatim, including its imports and bindings. */
function readQuickStart() {
  const readme = readFileSync(new URL('../../../readme.md', import.meta.url), 'utf8');
  const example = /## Quick start\s+```svelte\s+([\s\S]*?)```/.exec(readme)?.[1];
  if (!example) {
    throw new Error('Missing README Quick start example');
  }

  return example;
}

/** Virtual sources leave dist untouched and resolve imports through the package manifest. */
async function buildConsumer(app: string) {
  // Vitest's development conditions otherwise include Svelte debug code in the output.
  vi.stubEnv('NODE_ENV', 'production');

  const client = [
    "import { hydrate } from 'svelte';",
    "import App from './Example.svelte';",
    "hydrate(App, { target: document.querySelector('#app'), recover: false });"
  ].join('\n');

  const result = await build({
    configFile: false,
    logLevel: 'warn',
    plugins: [
      {
        name: 'package-consumer',
        enforce: 'pre',
        resolveId(id) {
          if (id === entry) return entry;
          if (id === './Example.svelte') return component;
        },
        load(id) {
          if (id === entry) return client;
          if (id === component) return app;
        }
      },
      svelte({ configFile: false })
    ],
    build: { write: false, rollupOptions: { input: entry } }
  });

  if (!('output' in result)) {
    throw new Error('Expected one application build');
  }

  return result.output;
}

const input = `<script>
  import { Input } from '@woodger/antd';
</script>

<Input />`;

/** Aggregate all emitted assets, including any chunks loaded asynchronously. */
function measure(files: Awaited<ReturnType<typeof buildConsumer>>) {
  const modules = [];
  let js = 0;
  let gzipJs = 0;
  let css = '';
  let gzipCss = 0;

  for (const file of files) {
    if (file.type === 'chunk') {
      modules.push(...Object.keys(file.modules));
      js += Buffer.byteLength(file.code);
      gzipJs += gzipSync(file.code).length;
    }
    else if (file.fileName.endsWith('.css')) {
      css += Buffer.from(file.source).toString('utf8');
      gzipCss += gzipSync(file.source).length;
    }
  }

  return { modules, js, gzipJs, css, gzipCss };
}

afterEach(() => {
  vi.unstubAllEnvs();
});

// Each profile measures the full app with this toolchain. The compressed and uncompressed
// limits catch different regressions, including a return to the full compatibility sheet.
const profiles = [
  {
    name: 'Input without a provider',
    app: input,
    js: 175_000,
    gzipJs: 58_000,
    css: 45_000,
    gzipCss: 8_000,
    includedViews: ['Input'],
    excludedViews: ['InputOTP', 'InputPassword', 'InputSearch', 'TextArea', 'Button', 'Select', 'Table'],
    includedStyles: ['.ant-input{'],
    excludedStyles: [
      '.ant-btn{', '.ant-select{', '.ant-input-password-icon', '.ant-input-search-btn',
      '.ant-col-xxxl-24', '.ant-table-wrapper{'
    ]
  },
  {
    name: 'Button without a provider',
    app: `<script>import { Button } from '@woodger/antd';</script><Button>Save</Button>`,
    js: 185_000,
    gzipJs: 60_000,
    css: 50_000,
    gzipCss: 9_000,
    includedViews: ['Button'],
    excludedViews: ['Input', 'Select', 'Table', 'Tour'],
    includedStyles: ['.ant-btn{', '.ant-wave{'],
    excludedStyles: ['.ant-input{', '.ant-select{', '.ant-tour:']
  },
  {
    name: 'README quick start',
    app: readQuickStart(),
    js: 540_000,
    gzipJs: 160_000,
    css: 153_000,
    gzipCss: 20_000,
    includedViews: ['Input', 'Select', 'Button'],
    excludedViews: ['InputOTP', 'InputPassword', 'InputSearch', 'TextArea', 'Table'],
    includedStyles: ['.ant-btn{', '.ant-input{', '.ant-select{'],
    excludedStyles: [
      '.ant-input-password-icon', '.ant-input-search-btn', '.ant-col-xxxl-24', '.ant-table-wrapper{'
    ]
  },
  {
    name: 'Grid with an explicit InputPassword',
    app: readFileSync(new URL('RootImports.svelte', import.meta.url), 'utf8'),
    js: 575_000,
    gzipJs: 175_000,
    css: 265_000,
    gzipCss: 27_000,
    includedViews: ['InputPassword', 'Col', 'Row'],
    excludedViews: ['InputSearch', 'InputOTP', 'TextArea', 'Table'],
    includedStyles: ['.ant-btn{', '.ant-col-xxxl-24', '.ant-input-password-icon'],
    excludedStyles: ['.ant-input-search-btn', '.ant-table-wrapper{']
  },
  {
    name: 'DatePicker',
    app: `<script>import { DatePicker } from '@woodger/antd';</script><DatePicker />`,
    js: 465_000,
    gzipJs: 140_000,
    css: 110_000,
    gzipCss: 16_000,
    includedViews: ['DatePicker', 'SinglePicker'],
    excludedViews: ['RangePicker', 'RangePickerCore', 'TimePicker', 'Select', 'Table', 'Calendar'],
    includedStyles: ['.ant-picker-panel'],
    excludedStyles: ['.ant-select{', '.ant-picker-calendar-css-var']
  },
  {
    name: 'Table',
    app: `<script>import { Table } from '@woodger/antd';</script><Table columns={[{ key: 'id' }]} />`,
    js: 450_000,
    gzipJs: 140_000,
    css: 115_000,
    gzipCss: 16_000,
    includedViews: ['Table'],
    excludedViews: [
      'DatePicker', 'Calendar', 'InputPassword', 'InputOTP', 'InputSearch',
      'Pagination', 'TableFilter', 'TableSelectionMenu', 'Dropdown', 'Menu', 'Tree',
      'Input', 'Button', 'Select'
    ],
    includedStyles: ['.ant-table-wrapper{'],
    excludedStyles: [
      '.ant-picker-panel', '.ant-input-password-icon', '.ant-select{', '.ant-input{', '.ant-btn{',
      '.ant-pagination-item-active', '.ant-menu-css-var', '.ant-tree-css-var', '.ant-dropdown-css-var'
    ]
  },
  {
    name: 'Table with pagination',
    app: `<script>import { Table, Pagination } from '@woodger/antd';</script>
      <Table columns={[{ key: 'id' }]} components={{ pagination: Pagination }} />`,
    js: 700_000,
    gzipJs: 207_000,
    css: 245_000,
    gzipCss: 27_000,
    includedViews: ['Table', 'Pagination', 'Select'],
    excludedViews: ['TableFilter', 'TableSelectionMenu', 'Tree', 'Menu', 'Dropdown'],
    includedStyles: ['.ant-table-wrapper{', '.ant-pagination-item-active', '.ant-select{'],
    excludedStyles: ['.ant-tree-css-var', '.ant-dropdown-css-var']
  },
  {
    name: 'Table with column filters',
    app: `<script>import { Table, TableFilter } from '@woodger/antd';</script>
      <Table columns={[{ key: 'id' }]} components={{ filter: TableFilter }} />`,
    js: 875_000,
    gzipJs: 230_000,
    css: 320_000,
    gzipCss: 36_000,
    includedViews: ['Table', 'TableFilter', 'Tree', 'Menu', 'Dropdown', 'Input'],
    excludedViews: ['TableSelectionMenu', 'Pagination', 'Select'],
    includedStyles: ['.ant-table-wrapper{', '.ant-tree-css-var', '.ant-menu-css-var', '.ant-input{'],
    excludedStyles: ['.ant-select{', '.ant-pagination-item-active']
  },
  {
    name: 'Table with a selection menu',
    app: `<script>import { Table, TableSelectionMenu } from '@woodger/antd';</script>
      <Table columns={[{ key: 'id' }]} rowSelection={{ selections: true }}
        components={{ selectionMenu: TableSelectionMenu }} />`,
    js: 705_000,
    gzipJs: 185_000,
    css: 245_000,
    gzipCss: 27_000,
    includedViews: ['Table', 'TableSelectionMenu', 'Dropdown', 'Menu'],
    excludedViews: ['Pagination', 'Select', 'TableFilter', 'Tree', 'Input'],
    includedStyles: ['.ant-table-wrapper{', '.ant-dropdown-css-var', '.ant-menu-css-var'],
    excludedStyles: ['.ant-select{', '.ant-pagination-item-active', '.ant-tree-css-var', '.ant-input{']
  },
  {
    name: 'Table with all three controls',
    app: `<script>
      import { Table, Pagination, TableFilter, TableSelectionMenu } from '@woodger/antd';
    </script>
    <Table columns={[{ key: 'id' }]} components={{
      pagination: Pagination, filter: TableFilter, selectionMenu: TableSelectionMenu
    }} />`,
    js: 1_110_000,
    gzipJs: 295_000,
    css: 450_000,
    gzipCss: 46_000,
    includedViews: ['Table', 'Pagination', 'TableFilter', 'TableSelectionMenu'],
    excludedViews: ['DatePicker', 'Calendar', 'InputPassword', 'InputOTP', 'InputSearch'],
    includedStyles: ['.ant-table-wrapper{', '.ant-select{', '.ant-tree-css-var', '.ant-menu-css-var'],
    excludedStyles: ['.ant-picker-panel', '.ant-input-password-icon']
  }
];

for (const profile of profiles) {
  test(`keeps ${profile.name} within its size budget`, { timeout: 120_000 }, async () => {
    const files = await buildConsumer(profile.app);
    const { modules, js, gzipJs, css, gzipCss } = measure(files);

    for (const view of profile.includedViews) {
      expect(modules.some(id => id.endsWith(`/${view}.svelte`)), view).toBe(true);
    }
    for (const view of profile.excludedViews) {
      expect(modules.some(id => id.endsWith(`/${view}.svelte`)), view).toBe(false);
    }

    expect(css).toContain('.ant-svelte-theme{');
    expect(css).not.toContain('.ant-otp');
    expect(css).not.toContain('.ant-steps-item');
    expect(css).not.toContain('.ant-modal-root');
    for (const selector of profile.includedStyles) {
      expect(css).toContain(selector);
    }
    for (const selector of profile.excludedStyles) {
      expect(css).not.toContain(selector);
    }

    expect(js).toBeLessThanOrEqual(profile.js);
    expect(gzipJs).toBeLessThanOrEqual(profile.gzipJs);
    expect(Buffer.byteLength(css)).toBeLessThanOrEqual(profile.css);
    expect(gzipCss).toBeLessThanOrEqual(profile.gzipCss);
  });
}

test('loads no component or CSS for metadata and helpers', { timeout: 120_000 }, async () => {
  const app = `<script>
    import { getMentions, theme, version } from '@woodger/antd';
  </script>
  <p style:color={theme.getDesignToken().colorText}>{version} {getMentions('@Ada').length}</p>`;

  const files = await buildConsumer(app);
  const { modules, css } = measure(files);

  expect(css).toBe('');
  expect(modules.filter(id => id.endsWith('.svelte'))).toEqual([component]);
});

test('keeps the complete stylesheet available explicitly', { timeout: 120_000 }, async () => {
  const files = await buildConsumer(`<script>import '@woodger/antd/styles.css';</script>`);
  const { css } = measure(files);

  expect(css).toContain('.ant-svelte-theme{');
  expect(css).toContain('.ant-input{');
  expect(css).toContain('.ant-table-wrapper{');
  expect(css).toContain('.ant-steps-item');
  expect(css).toContain('.ant-col-xxxl-24');
  expect(css).toContain('.ant-otp');
});
