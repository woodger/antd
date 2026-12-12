// Captures the real LoadingOutlined placement and callbacks for Ant Design React Switch.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  observeSwitchIcons, switchIconProfiles, switchIconTheme
} from '../switch/switch-icon-prefix-driver.ts';

const viewport = { width: 840, height: 420 };

/** Mounts both Switch sizes with an owner that changes the icon prefix while they load. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Switch } = antd;
    const prefixCls = profile.id === 'local' ? profile.component : undefined;

    /** Updates the provider and loading flag without replacing the component instances. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [reset, setReset] = useState(false);
      const [loading, setLoading] = useState(true);
      const [events, setEvents] = useState([]);

      /** Shows the order of the owner's change and click callbacks. */
      function record(event) {
        setEvents(events => [...events, event]);
      }

      return h('main', { 'data-switch-icon-namespace': namespace },
        h('input', { 'aria-label': 'Switch icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'switch-icon-events' }, JSON.stringify(events)),
        h('button', { type: 'button', onClick: () => setReset(true) }, 'Use default icons'),
        h('button', { type: 'button', onClick: () => setLoading(false) }, 'Stop loading'),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ConfigProvider, { iconPrefixCls: reset ? 'anticon' : '' },
        h(Switch, { prefixCls, loading, 'aria-label': 'Medium switch', disabled: false,
          onChange: checked => record(`change:${checked}`),
          onClick: checked => record(`click:${checked}`) }),
        h(Switch, { prefixCls, loading, 'aria-label': 'Small switch', size: 'small',
          defaultChecked: true }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: switchIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Gives each profile its own document and CSS cache. */
async function capture(browser, scripts, profiles = switchIconProfiles, reducedMotion = 'no-preference') {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeSwitchIcons(page, profile);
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
  const result = cases.canonical;
  for (const sample of Object.values(cases)) assert.deepEqual(sample, result);
  const reducedMotion = await capture(browser, scripts, [switchIconProfiles[0]], 'reduce');
  assert.deepEqual(reducedMotion.canonical, result);
  const reference = { ...antDesignReactReference, viewport, repeat: 2,
    profiles: switchIconProfiles, reducedMotionProfile: 'canonical' };
  writeFileSync(output, JSON.stringify({ reference, result }, null, 2) + '\n');
}
finally {
  await browser.close();
}
