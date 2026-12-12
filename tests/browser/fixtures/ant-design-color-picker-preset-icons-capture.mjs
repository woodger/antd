// Captures the preset controls of the pinned Ant Design ColorPicker in Chromium.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  colorPresetIconGroups, colorPresetIconProfiles, colorPresetIconTheme, observeColorPresetIcons
} from '../color-picker/color-picker-preset-icons-driver.ts';

const viewport = { width: 1000, height: 700 };

/** Mounts an open ColorPicker with one expanded preset and one collapsed preset. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }
  const version = await page.evaluate(({ profile, theme, presets }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, ColorPicker } = antd;
    const prefixCls = profile.id === 'canonical' ? undefined : profile.picker;

    /** Allows icon context changes while the popup is open and its editor remains mounted. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [selection, setSelection] = useState([]);

      return h('main', { id: 'preset-icon-fixture', 'data-preset-icon-namespace': namespace },
        h('input', { id: 'preset-icon-namespace', 'aria-label': 'Preset icon namespace',
          defaultValue: 'glyph', onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'preset-icon-selection' }, JSON.stringify(selection)),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(ColorPicker, { prefixCls, open: true, defaultValue: '#1677ff', presets,
          classNames: { popup: { root: 'preset-icon-popup' } },
          onChange: color => setSelection(events => [...events, color.toHexString()]) })));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: colorPresetIconTheme, presets: colorPresetIconGroups });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures each profile with fresh DOM, styles and provider state. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of colorPresetIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      samples[profile.id] = await observeColorPresetIcons(page, profile);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: colorPresetIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
