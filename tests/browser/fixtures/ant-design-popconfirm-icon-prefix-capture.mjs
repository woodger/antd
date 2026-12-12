// Captures glyphs, authored mark styling and a pending Popconfirm action in React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observePopconfirmIcons, popconfirmIconProfiles, popconfirmIconTheme
} from '../popconfirm/popconfirm-icon-prefix-driver.ts';

const viewport = { width: 960, height: 640 };

/** Mounts the source Popconfirm with a controlled owner and independent icon namespace. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const { ConfigProvider, Popconfirm } = antd;
    const prefixCls = profile.id === 'local' ? profile.component : undefined;

    /** Keeps one action alive while its parent provider updates. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [mode, setMode] = useState('main');
      const [open, setOpen] = useState(true);
      const [events, setEvents] = useState([]);
      const finish = useRef();

      /** Reopens the owner with an authored mark or an explicit namespace reset. */
      function show(next) {
        setMode(next);
        setOpen(true);
      }

      /** Holds the confirmation until the fixture owner resolves it. */
      function startRemoval() {
        setEvents(events => [...events, 'confirm']);
        return new Promise(resolve => { finish.current = resolve; });
      }

      /** Reports the visibility emitted after the action resolves. */
      function changeOpen(next) {
        setEvents(events => [...events, `open:${next}`]);
        setOpen(next);
      }

      const icon = mode === 'authored' ? h(React.Fragment, null,
        h('span', { className: namespace, 'data-popconfirm-mark': 'matching' }, 'M'),
        h('span', { className: 'own-mark', 'data-popconfirm-mark': 'plain' }, 'P')) : undefined;
      return h('main', { 'data-popconfirm-icon-namespace': namespace },
        h('input', { 'aria-label': 'Popconfirm icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'popconfirm-icon-events' }, JSON.stringify(events)),
        h('button', { type: 'button', onClick: () => finish.current?.() }, 'Settle removal'),
        h('button', { type: 'button', onClick: () => show('authored') }, 'Show authored icons'),
        h('button', { type: 'button', onClick: () => show('reset') }, 'Show default icon prefix'),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ConfigProvider, { iconPrefixCls: mode === 'reset' ? 'anticon' : '' },
        h(Popconfirm, { prefixCls, open, title: 'Confirm removal', description: 'This affects one item.',
          icon, okText: 'Remove item', cancelText: 'Keep item',
          onConfirm: startRemoval, onOpenChange: changeOpen },
        h('button', { type: 'button' }, 'Open confirmation')))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: popconfirmIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Gives each source profile a fresh CSS cache and runs the same interaction. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of popconfirmIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observePopconfirmIcons(page, profile);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: popconfirmIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, result: cases.canonical }, null, 2) + '\n');
}
finally {
  await browser.close();
}
