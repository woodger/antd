// Records status icons and their CSS directly from the pinned React bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  alertStatuses, observeStatusIcons, progressStatuses, resultStatuses, statusIconProfiles, statusIconTheme
} from '../config-provider/status-icon-prefix-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1040, height: 880 };

/** Renders the public counterparts using the same theme and provider nesting as the Svelte fixture. */
async function mount(page, scripts, { componentPrefix }) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actual = await page.evaluate(({ componentPrefix, alertStatuses, progressStatuses, resultStatuses, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Alert, ConfigProvider, Progress, Result, theme: { darkAlgorithm } } = antd;

    /** Marks one independent component without changing its styles. */
    function field(id, child) {
      return h('section', { id, key: id, 'data-status-icon-field': true }, child);
    }

    /** Supplies a custom icon in each supported slot without registering a glyph class. */
    function authored() {
      return h('span', { className: 'authored-icon', 'aria-hidden': true }, '+');
    }

    /** Changes only the outer icon namespace while the status components remain mounted. */
    function Fixture() {
      const [iconPrefix, setIconPrefix] = useState('glyph');
      return h(React.Fragment, null,
        field('outside', h(Result, { status: 'success' })),
        h('button', { id: 'rename-status-icons', type: 'button', 'data-icon-prefix': iconPrefix,
          onClick: () => setIconPrefix('moved') }, 'Rename icons'),
        h(ConfigProvider, { prefixCls: componentPrefix, iconPrefixCls: iconPrefix, theme },
          alertStatuses.map(type => field(`alert-${type}`, h(Alert, { type, title: type, showIcon: true,
            description: type === 'success' ? 'Description' : undefined,
            closable: { disabled: type === 'error', 'aria-label': 'Dismiss status' }
          }))),
          progressStatuses.map(({ id, props }) => field(`progress-${id}`, h(Progress, props))),
          h(ConfigProvider, { theme: { algorithm: darkAlgorithm } },
            field('progress-tiny', h(Progress, { percent: 100, size: 18, type: 'circle' }))),
          resultStatuses.map(status => field(`result-${status}`, h(Result, { status }))),
          field('result-exception', h(Result, { status: 404 })),
          field('authored', h(React.Fragment, null,
            h(Alert, { title: 'Authored', showIcon: true, icon: authored(),
              closable: { closeIcon: authored(), 'aria-label': 'Dismiss authored status' } }),
            h(Progress, { percent: 100, format: authored }),
            h(Result, { icon: authored() }))),
          field('result-authored-namespaced', h(Result, { status: 'info',
            icon: h('span', { className: iconPrefix }, '+') })),
          h(ConfigProvider, { iconPrefixCls: '' }, field('inherit', h(Result, { status: 'success' }))),
          h(ConfigProvider, { iconPrefixCls: 'local' }, field('override', h(Result, { status: 'success' }))),
          h(ConfigProvider, { iconPrefixCls: 'anticon' }, field('reset', h(Result, { status: 'success' })))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { componentPrefix, alertStatuses, progressStatuses, resultStatuses, theme: statusIconTheme });
  assert.equal(actual, antDesignReactReference.version);
}

/** Repeats each profile on a fresh page with the same locale and viewport. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of statusIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeStatusIcons(page);
      assert.deepEqual(errors, [], profile.id);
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
