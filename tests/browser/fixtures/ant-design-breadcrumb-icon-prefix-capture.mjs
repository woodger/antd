// Captures namespace changes in the published React Breadcrumb with its real Dropdown menu.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  breadcrumbIconProfiles, breadcrumbIconTheme, observeBreadcrumbIcons
} from '../breadcrumb/breadcrumb-icon-prefix-driver.ts';

const viewport = { width: 960, height: 540 };

/** Mounts authored titles and a menu using only public React APIs. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, Fragment, useState } = React;
    const { Breadcrumb, ConfigProvider } = antd;

    /** Pairs an authored icon with the label that receives Breadcrumb's inline spacing. */
    function title(id, label, iconPrefix) {
      const shape = h('svg', { width: 11, height: 11, viewBox: '0 0 11 11',
        'aria-hidden': true }, h('circle', { cx: 5.5, cy: 5.5, r: 4 }));
      const icon = iconPrefix ? h('span', { className: iconPrefix, 'aria-hidden': true }, shape) : shape;
      return h(Fragment, null, icon, h('span', { 'data-breadcrumb-icon-label': id }, label));
    }

    /** Changes the provider while leaving the menu owner and command mounted. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [events, setEvents] = useState([]);
      const items = [
        { key: 'link', title: title('link', 'Guide', namespace), href: '#guide' },
        { key: 'menu', title: title('menu', 'Menu', namespace), dropdownProps: { trigger: ['click'] },
          menu: { items: [{ key: 'recent', label: 'Recent files' }],
            onClick: ({ key }) => setEvents(log => [...log, key]) } },
        { key: 'legacy', title: title('legacy', 'Legacy', 'anticon'), href: '#legacy' },
        { key: 'bare', title: title('bare', 'Bare SVG'), href: '#bare' },
        { key: 'last', title: 'Current page' }
      ];

      return h('main', { 'data-breadcrumb-icon-namespace': namespace },
        h('input', { id: 'breadcrumb-icon-namespace', 'aria-label': 'Breadcrumb icon namespace',
          defaultValue: 'glyph', onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'breadcrumb-icon-events' }, JSON.stringify(events)),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(Breadcrumb, { id: 'breadcrumb-icon-trail', 'aria-label': 'Path', items,
          prefixCls: profile.id === 'local-rtl' ? profile.trail : undefined })));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: breadcrumbIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Uses a separate document and style cache for each configuration. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of breadcrumbIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      samples[profile.id] = await observeBreadcrumbIcons(page, profile);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: breadcrumbIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
