// Measures the default and authored close controls in the published React Tour portal.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeTourIcons, tourIconProfiles, tourIconSteps, tourIconStyles, tourIconTheme
} from '../tour/tour-icon-prefix-driver.ts';

const viewport = { width: 900, height: 560 };

/** Mounts a React Tour that keeps its current step while the icon namespace changes. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, steps, styles, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Tour } = antd;
    const prefixCls = profile.id === 'local' ? profile.component : undefined;
    const closeIcon = h('span', { className: 'authored-close', 'data-tour-authored': true }, '×');

    /** Owns the open panel, its prefix, and the callbacks from all three close modes. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [mode, setMode] = useState('main');
      const [open, setOpen] = useState(true);
      const [events, setEvents] = useState([]);

      /** Reopens Tour under the authored or reset provider settings. */
      function show(next) {
        setMode(next);
        setOpen(true);
      }

      /** Records the step that the close event belongs to. */
      function close(current) {
        setEvents(events => [...events, `${mode}:${current}`]);
        setOpen(false);
      }

      return h('main', { id: 'tour-icon-prefix-fixture', 'data-tour-icon-namespace': namespace },
        h('input', { 'aria-label': 'Tour icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'tour-icon-events' }, JSON.stringify(events)),
        h('button', { type: 'button', onClick: () => show('authored') }, 'Show authored close'),
        h('button', { type: 'button', onClick: () => show('reset') }, 'Show default icon prefix'),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ConfigProvider, { iconPrefixCls: mode === 'reset' ? 'anticon' : '',
          tour: mode === 'authored' ? { closeIcon } : undefined },
        h(Tour, { prefixCls, open, current: mode === 'main' ? 1 : 0, steps, mask: false, styles,
          closable: mode === 'authored' ? { 'aria-label': 'Dismiss guide' } : undefined,
          onClose: close }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, steps: tourIconSteps, styles: tourIconStyles, theme: tourIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Starts each profile with a fresh stylesheet cache. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of tourIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeTourIcons(page, profile);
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
  for (const sample of Object.values(cases)) assert.deepEqual(sample, cases.canonical);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: tourIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, result: cases.canonical }, null, 2) + '\n');
}
finally {
  await browser.close();
}
