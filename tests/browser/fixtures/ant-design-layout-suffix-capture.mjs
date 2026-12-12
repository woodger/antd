// Measures which Layout classes and rules an authored section suffix selects.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const profiles = [
  { id: 'default' },
  { id: 'custom', suffixes: ['masthead', 'work', 'links'] },
  { id: 'section-aliases', suffixes: ['footer', 'header', 'content'] },
  { id: 'base', suffixes: ['', null, ''] },
  { id: 'sider-alias', suffixes: ['sider', 'content', 'footer'] },
  { id: 'literal-prefix', prefix: 'owned-section', suffixes: ['footer', 'header', 'content'] },
  { id: 'empty-prefix', prefix: '', suffixes: ['footer', 'header', 'content'] },
  { id: 'provider-aliases', provider: 'suite', suffixes: ['work', 'header', 'footer'] },
  { id: 'provider-base', provider: 'suite', suffixes: [null, '', null] },
  { id: 'provider-sider-alias', provider: 'suite', suffixes: ['sider', 'content', 'footer'] }
];
const transitions = ['default', 'custom', 'section-aliases', 'base', 'sider-alias', 'default'];

/** Uses the same public props in the browser and in the DOM-free server renderer. */
function createLayout(profile) {
  const { antd, React } = globalThis;
  const { ConfigProvider, Layout } = antd;
  const element = React.createElement;
  const parts = [Layout.Header, Layout.Content, Layout.Footer];
  const names = ['header', 'content', 'footer'];
  const sections = parts.map((Part, index) => {
    const id = names[index];
    const props = { id: `layout-suffix-${id}`, prefixCls: profile.prefix };
    if (profile.suffixes) props.suffixCls = profile.suffixes[index] ?? undefined;
    const children = id === 'header' ? element('input', { id: 'layout-suffix-draft' }) : id;
    return element(Part, { ...props, key: id }, children);
  });
  const theme = { token: { motion: false }, components: { Layout: {
    bodyBg: '#f4eaff', headerBg: '#223344', headerHeight: 64, headerPadding: '0 37px',
    footerBg: '#ddeeff', footerPadding: '14px 23px', siderBg: '#202637'
  } } };
  const layout = element(Layout, { id: 'layout-suffix-root', suffixCls: 'ignored' }, ...sections);

  return element(ConfigProvider, { prefixCls: profile.provider, theme }, layout);
}

/** Keeps only authored class names and metrics that identify the applied Layout rule. */
function readLayout({ profile, metrics = true }) {
  const scope = `${profile.provider ?? 'ant'}-layout`;
  const parts = ['root', 'header', 'content', 'footer'];
  return Object.fromEntries(parts.map(part => {
    const node = document.getElementById(`layout-suffix-${part}`);
    const classes = [...node.classList].filter(name => name === scope || name === profile.prefix
      || name.startsWith(`${scope}-`) && name !== `${scope}-css-var`);
    const markup = { tag: node.localName, classes, suffixAttribute: node.getAttribute('suffixCls') };
    if (!metrics) return [part, markup];

    const style = getComputedStyle(node);
    return [part, { ...markup, display: style.display, direction: style.flexDirection,
      flex: style.flex, minHeight: style.minHeight, background: style.backgroundColor,
      padding: style.padding }];
  }));
}

/** Mounts the verified scripts and retains one root for live prop changes. */
async function startProbe(page, scripts) {
  await page.setContent('<!doctype html><div id="probe"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  await page.addScriptTag({ content: `const createLayout = ${createLayout};
    const layoutProbeRoot = ReactDOM.createRoot(document.getElementById('probe'));` });
  assert.equal(await page.evaluate(() => window.antd.version), antDesignReactReference.version);
}

/** Applies a fresh set of props on the same React root. */
function renderProfile(page, profile) {
  return page.evaluate(profile => {
    ReactDOM.flushSync(() => layoutProbeRoot.render(createLayout(profile)));
  }, profile);
}

/** Runs the authored profiles with the independent, verified Ant Design UMD. */
async function capture(browser, scripts, server) {
  const results = [];
  for (const profile of profiles) {
    const { locale, timeZone: timezoneId } = antDesignReactReference;
    const page = await browser.newPage({ locale, timezoneId });
    try {
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
      });
      await startProbe(page, scripts);
      await renderProfile(page, profile);
      const client = await page.evaluate(readLayout, { profile });
      assert.deepEqual(errors, [], profile.id);

      const tree = `(${createLayout})(${JSON.stringify(profile)})`;
      const html = runInContext(`ReactDOMServer.renderToString(${tree})`, server);
      await page.setContent(html);
      const ssr = await page.evaluate(readLayout, { profile, metrics: false });
      results.push({ profile, client, ssr });
    }
    finally {
      await page.close();
    }
  }
  return results;
}

/** Captures live class and style changes while preserving the focused editor's DOM. */
async function captureTransitions(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId });
  try {
    await startProbe(page, scripts);
    await renderProfile(page, profiles[0]);
    const input = page.locator('#layout-suffix-draft');
    await input.fill('Layout draft');
    await input.evaluate(node => {
      window.originalDraft = node;
      node.setSelectionRange(2, 6);
    });

    const frames = [];
    for (const id of transitions) {
      const profile = profiles.find(entry => entry.id === id);
      await renderProfile(page, profile);
      const layout = await page.evaluate(readLayout, { profile });
      const draft = await input.evaluate(node => ({ focused: node === document.activeElement,
        sameNode: node === window.originalDraft, value: node.value,
        selection: [node.selectionStart, node.selectionEnd] }));
      frames.push({ id, layout, draft });
    }
    return frames;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const server = createAntDesignReactServerContext();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts, server);
  assert.deepEqual(await capture(browser, scripts, server), cases);
  const live = await captureTransitions(browser, scripts);
  assert.deepEqual(await captureTransitions(browser, scripts), live);
  const reference = { version, revision, archiveSha256: archives[2].sha256, locale, timeZone, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases, live }, null, 2) + '\n');
}
finally {
  await browser.close();
}
