// Build the README example with the public package exports. Measure the entire production
// output so moving code between chunks cannot conceal a regression.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { build, normalizePath } from 'vite';
import { afterEach, expect, test, vi } from 'vitest';

const entry = normalizePath(fileURLToPath(new URL('client.js', import.meta.url)));
const component = normalizePath(fileURLToPath(new URL('Example.svelte', import.meta.url)));

/** Use the same Quick start markup and bindings for both package entries. */
function consumerSources(standalone: boolean) {
  const readme = readFileSync(new URL('../../../readme.md', import.meta.url), 'utf8');
  const example = /## Quick start\s+```svelte\s+([\s\S]*?)```/.exec(readme)?.[1];
  if (!example) {
    throw new Error('Missing README Quick start example');
  }

  const app = standalone ? example.replace('@woodger/antd', '@woodger/antd/standalone') : example;
  const client = [
    standalone ? "import '@woodger/antd/styles/controls.css';" : '',
    "import { hydrate } from 'svelte';",
    "import App from './Example.svelte';",
    "hydrate(App, { target: document.querySelector('#app'), recover: false });"
  ].join('\n');

  return { app, client };
}

/** Virtual sources leave dist untouched and resolve imports through the package manifest. */
async function buildConsumer(standalone: boolean) {
  const { app, client } = consumerSources(standalone);
  const result = await build({
    configFile: false,
    logLevel: 'warn',
    plugins: [
      {
        name: 'readme-example',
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

afterEach(() => {
  vi.unstubAllEnvs();
});

for (const profile of [
  { name: 'default', js: 500_000, gzipJs: 175_000, css: 1_200_000, gzipCss: 120_000 },
  { name: 'standalone', js: 455_000, gzipJs: 158_000, css: 410_000, gzipCss: 48_000 }
]) {
  test(`keeps the ${profile.name} consumer within its size budget`, { timeout: 120_000 }, async () => {
    // Vite otherwise inherits Vitest's development conditions and bundles Svelte debug code.
    vi.stubEnv('NODE_ENV', 'production');
    const standalone = profile.name === 'standalone';

    const files = await buildConsumer(standalone);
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

    expect(modules.some(id => id.endsWith('/select/Select.svelte'))).toBe(true);
    for (const sibling of ['InputOTP', 'InputSearch', 'InputPassword', 'TextArea']) {
      expect(modules.some(id => id.endsWith('/input/' + sibling + '.svelte'))).toBe(!standalone);
    }
    expect(css).toContain('.ant-btn');
    expect(css.includes('.ant-col-xxxl-24')).toBe(!standalone);

    expect(js).toBeLessThanOrEqual(profile.js);
    expect(gzipJs).toBeLessThanOrEqual(profile.gzipJs);
    expect(Buffer.byteLength(css)).toBeLessThanOrEqual(profile.css);
    expect(gzipCss).toBeLessThanOrEqual(profile.gzipCss);
  });
}
