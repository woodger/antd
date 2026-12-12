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

for (const profile of [
  {
    name: 'Input without a provider',
    app: input,
    js: 165_000,
    gzipJs: 58_000,
    css: 350_000,
    gzipCss: 42_000
  },
  {
    name: 'README quick start',
    app: readQuickStart(),
    js: 460_000,
    gzipJs: 160_000,
    css: 380_000,
    gzipCss: 44_000
  }
]) {
  test(`keeps ${profile.name} within its size budget`, { timeout: 120_000 }, async () => {
    // Vite otherwise inherits Vitest's development conditions and bundles Svelte debug code.
    vi.stubEnv('NODE_ENV', 'production');

    const files = await buildConsumer(profile.app);
    const { modules, js, gzipJs, css, gzipCss } = measure(files);

    expect(modules.some(id => id.endsWith('/input/Input.svelte'))).toBe(true);
    expect(modules.some(id => id.endsWith('/select/Select.svelte'))).toBe(profile.app !== input);
    for (const variant of ['InputOTP', 'InputPassword', 'InputSearch', 'TextArea']) {
      expect(modules.some(id => id.endsWith(`/input/${variant}.svelte`)), variant).toBe(false);
    }
    expect(css).not.toContain('.ant-otp');
    expect(css).toContain('.ant-input{');
    expect(css).toContain('.ant-svelte-theme{');
    expect(css).not.toContain('.ant-col-xxxl-24');
    expect(css).not.toContain('.ant-steps-item');

    expect(js).toBeLessThanOrEqual(profile.js);
    expect(gzipJs).toBeLessThanOrEqual(profile.gzipJs);
    expect(Buffer.byteLength(css)).toBeLessThanOrEqual(profile.css);
    expect(gzipCss).toBeLessThanOrEqual(profile.gzipCss);
  });
}

test('includes responsive column rules when using Grid', { timeout: 120_000 }, async () => {
  vi.stubEnv('NODE_ENV', 'production');
  const app = readFileSync(new URL('RootImports.svelte', import.meta.url), 'utf8');

  const files = await buildConsumer(app);
  const { css, modules } = measure(files);

  expect(modules.some(id => id.endsWith('/input/InputPassword.svelte'))).toBe(true);
  expect(modules.some(id => id.endsWith('/input/InputSearch.svelte'))).toBe(false);

  expect(css).toContain('.ant-btn');
  expect(css).toContain('.ant-col-xxxl-24');
  expect(css).not.toContain('.ant-steps-item');
});
