// Captures CloseOutlined, authored icon spacing and interaction in Ant Design React 6.6.8.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeTagIcons, tagIconProfiles, tagIconTheme } from '../tag/tag-icon-prefix-driver.ts';

const viewport = { width: 840, height: 420 };

/** Mounts Tag and CheckableTag in an isolated document using the verified UMD. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Tag } = antd;
    const prefixCls = profile.id === 'local' ? profile.component : undefined;

    /** Gives the provider a live namespace and renders both SVG conventions from applications. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [reset, setReset] = useState(false);
      const [closes, setCloses] = useState(0);
      const [checked, setChecked] = useState(true);
      const activePrefix = reset ? 'anticon' : namespace;
      const circle = h('circle', { cx: '12', cy: '12', r: '7' });
      const bare = h('svg', { width: 18, height: 16, viewBox: '0 0 24 24' }, circle);
      const wrapped = h('span', { className: activePrefix },
        h('svg', { width: 13, height: 13, viewBox: '0 0 24 24' }, circle));

      /** Keeps the first close attempt observable before the second one removes the tag. */
      function close(event) {
        if (closes === 0) {
          event.preventDefault();
        }
        setCloses(attempts => attempts + 1);
      }

      return h('main', { 'data-tag-icons': activePrefix },
        h('input', { 'aria-label': 'Tag icon prefix', defaultValue: 'glyph',
          onInput: event => setNamespace(event.currentTarget.value) }),
        h('button', { type: 'button', onClick: () => setReset(true) }, 'Use default icons'),
        h('output', { id: 'tag-icon-closes' }, closes),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ConfigProvider, { iconPrefixCls: reset ? 'anticon' : '' },
        h(Tag, { id: 'tag-icon-close', prefixCls, closable: { 'aria-label': 'Remove preview' },
          onClose: close }, 'Preview'),
        h(Tag, { id: 'tag-icon-wrapped', prefixCls, icon: wrapped }, 'Wrapped icon'),
        h(Tag, { id: 'tag-icon-bare', prefixCls, icon: bare }, 'Bare SVG'),
        h(Tag.CheckableTag, { id: 'tag-icon-checkable', prefixCls, icon: bare, checked,
          onChange: setChecked }, 'Checked tag'))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: tagIconTheme });
  assert.equal(version, antDesignReactReference.version);
}

/** Runs a complete interaction with fresh component and icon stylesheet caches. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of tagIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeTagIcons(page, profile.component);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: tagIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, result }, null, 2) + '\n');
}
finally {
  await browser.close();
}
