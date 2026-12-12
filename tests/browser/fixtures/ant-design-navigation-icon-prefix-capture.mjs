// Captures Collapse rotation and Steps status glyphs from the pinned Ant Design React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  limitedStepItems, navigationIconProfiles, navigationIconTheme, observeNavigationIcons
} from '../navigation-icon-prefix-driver.ts';

const viewport = { width: 1040, height: 620 };

/** Mounts both control families under one provider whose icon namespace can change. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme, limitedItems }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Collapse, ConfigProvider, Steps } = antd;
    const local = profile.id !== 'canonical';
    const collapsePrefix = local ? profile.collapse : undefined;
    const stepsPrefix = local ? profile.steps : undefined;
    const authored = h('svg', { 'data-authored-step': '', width: 14, height: 14,
      viewBox: '0 0 14 14' }, h('circle', { cx: 7, cy: 7, r: 5 }));
    const items = [
      { key: 'complete', title: 'Complete step', status: 'finish' },
      { key: 'error', title: 'Error step', status: 'error' },
      { key: 'current', title: 'Current step' },
      { key: 'authored', title: 'Authored step', icon: authored }
    ];

    /** Keeps the active pane and current step controlled while only the provider classes change. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [reset, setReset] = useState(false);
      const [activeKey, setActiveKey] = useState([]);
      const [current, setCurrent] = useState(2);
      const [events, setEvents] = useState([]);

      /** Updates the open pane and exposes every received request. */
      function changePane(keys) {
        setActiveKey(keys);
        setEvents(events => [...events, `pane:${keys.join(',')}`]);
      }

      /** Changes the current step without replacing either Steps surface. */
      function chooseStep(index) {
        setCurrent(index);
        setEvents(events => [...events, `step:${index}`]);
      }

      return h('main', { 'data-navigation-icons': reset ? 'anticon' : namespace },
        h('input', { id: 'navigation-icon-namespace', 'aria-label': 'Navigation icon prefix',
          defaultValue: 'glyph', onInput: event => setNamespace(event.currentTarget.value) }),
        h('button', { id: 'navigation-default-icons', type: 'button', onClick: () => setReset(true) },
          'Use default namespace'),
        h('output', { id: 'navigation-icon-events' }, events.join('|')),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ConfigProvider, { iconPrefixCls: reset ? 'anticon' : '' },
        h('section', { id: 'navigation-stock-collapse' }, h(Collapse, { prefixCls: collapsePrefix,
          activeKey, onChange: changePane,
          items: [{ key: 'stock', label: 'Stock panel', children: 'Panel body' }] })),
        h('section', { id: 'navigation-stock-steps' }, h(Steps, { prefixCls: stepsPrefix, items,
          current, responsive: false, onChange: chooseStep })),
        h('section', { id: 'navigation-tabbed-steps' }, h(Steps, { prefixCls: stepsPrefix, items,
          current, type: 'navigation', responsive: false })),
        h('section', { id: 'navigation-limited-steps' }, h(Steps, { prefixCls: stepsPrefix,
          items: limitedItems, current: 3, maxCount: 3, responsive: false })))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: navigationIconTheme, limitedItems: limitedStepItems });
  assert.equal(version, antDesignReactReference.version);
}

/** Measures each direction in a fresh document with its own stylesheet registrations. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of navigationIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      samples[profile.id] = await observeNavigationIcons(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return samples;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const samples = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), samples);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: navigationIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
