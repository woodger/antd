// Runs the Typography editor and real clipboard against the official React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTypographyIconPrefix, typographyClipboardText, typographyIconProfiles, typographyIconTheme
} from '../typography/typography-icon-prefix-driver.ts';

const viewport = { width: 1040, height: 780 };
const origin = 'http://localhost:4176';

/** Uses a trustworthy origin with real clipboard permissions and no external requests. */
async function mount(page, scripts, profile) {
  const url = `${origin}/typography-icons`;
  await page.route(url, route => route.fulfill({ contentType: 'text/html', body: '<main id="mount"></main>' }));
  await page.context().grantPermissions(['clipboard-read', 'clipboard-write'], { origin });
  await page.goto(url);
  for (const content of scripts) await page.addScriptTag({ content });

  const actualVersion = await page.evaluate(({ profile, theme, clipboardText }) => {
    const { antd, React, ReactDOM } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Typography } = antd;
    let resolveCopy;

    /** Holds the copy operation open until the fixture releases the text. */
    function prepareCopy() {
      return new Promise(resolve => { resolveCopy = resolve; });
    }

    /** Marks one independently observed action or editor. */
    function field(id, child) {
      return h('section', { id, 'data-typography-icon-field': true }, child);
    }

    /** Supplies authored content for an action slot. */
    function authored(name) {
      return h('span', { 'data-authored-icon': name }, '+');
    }

    /** Changes the provider value without changing the type or key of any child. */
    function Fixture() {
      const [iconPrefix, setIconPrefix] = useState('glyph');
      const [saved, save] = useState('Original draft');
      const [copyCount, setCopyCount] = useState(0);
      return h('div', { 'data-typography-icon-prefix': iconPrefix },
        field('outside', h(Typography.Paragraph, { copyable: true }, 'Outside draft')),
        h('input', { id: 'typography-icon-prefix-value', 'aria-label': 'Icon prefix', defaultValue: 'glyph',
          onInput: event => setIconPrefix(event.currentTarget.value) }),
        h('button', { id: 'finish-typography-copy', type: 'button',
          onClick: () => resolveCopy?.(clipboardText) }, 'Finish copy'),
        h('output', { id: 'typography-copy-count' }, copyCount),
        h('output', { id: 'typography-saved-draft' }, saved),
        h(ConfigProvider, { prefixCls: profile.componentPrefix, iconPrefixCls: iconPrefix, theme },
          field('copy', h(Typography.Text, { copyable: { text: prepareCopy,
            onCopy: () => setCopyCount(count => count + 1), tooltips: ['Copy draft', 'Draft copied'] }
          }, 'Copy example')),
          field('editor', h(Typography.Paragraph, { prefixCls: profile.editorPrefix,
            editable: { onChange: save, tooltip: 'Edit draft' } }, saved)),
          field('authored', h(Typography.Paragraph, {
            copyable: { icon: authored('copy') },
            editable: { tooltip: 'Edit authored', icon: authored('edit'), enterIcon: authored('enter') }
          }, 'Authored example')),
          h(ConfigProvider, { iconPrefixCls: '' },
            field('inherit', h(Typography.Paragraph, { copyable: true }, 'Inherited'))),
          h(ConfigProvider, { iconPrefixCls: 'local' },
            field('local', h(Typography.Link, { href: '#local', copyable: true }, 'Local'))),
          h(ConfigProvider, { iconPrefixCls: 'anticon' },
            field('reset', h(Typography.Paragraph, { copyable: true }, 'Reset')))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: typographyIconTheme, clipboardText: typographyClipboardText });
  assert.equal(actualVersion, antDesignReactReference.version);
}

/** Repeats each profile in a new context and rejects warnings from the measured scenarios. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of typographyIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeTypographyIconPrefix(page);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
