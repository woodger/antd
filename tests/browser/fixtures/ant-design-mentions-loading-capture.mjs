// Captures the Mentions clear and loading behavior from the published React builds.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  mentionsLoadingDraft, mentionsLoadingOptions, mentionsLoadingProfiles, mentionsLoadingTheme,
  observeMentionsLoading
} from '../mentions/mentions-loading-driver.ts';

const viewport = { width: 980, height: 680 };

/** Mounts the two public Mentions fields under configurable icon and Spin settings. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme, options, draft }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Mentions } = antd;
    const prefixCls = profile.id === 'canonical' ? undefined : profile.component;
    const authoredClear = h('span', { 'data-authored-mentions-clear': '' }, '×');
    const indicator = h('span', { 'data-authored-mentions-indicator': '' }, 'Wait');

    /** Keeps the provider and its open Mentions instance mounted through updates. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [loading, setLoading] = useState(true);
      const [customized, setCustomized] = useState(false);
      const [events, setEvents] = useState([]);

      /** Records the public callbacks independently of the rendered controls. */
      function record(event) {
        setEvents(previous => [...previous, event]);
      }

      return h('main', {
        id: 'mentions-loading-fixture', 'data-mentions-icons': namespace,
        'data-mentions-indicator': customized ? 'authored' : 'stock'
      },
      h('input', { id: 'mentions-loading-namespace', 'aria-label': 'Mentions icon namespace',
        defaultValue: 'glyph', onInput: event => setNamespace(event.currentTarget.value) }),
      h('button', { id: 'mentions-loading-indicator', type: 'button',
        onClick: () => setCustomized(true) }, 'Customize indicator'),
      h('button', { id: 'mentions-loading-done', type: 'button',
        onClick: () => setLoading(false) }, 'Finish loading'),
      h('output', { id: 'mentions-loading-events' }, JSON.stringify(events)),
      h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
        iconPrefixCls: namespace, theme, spin: customized ? { indicator } : undefined },
      h('div', { id: 'mentions-loading-stock' }, h(Mentions, {
        prefixCls, loading, defaultValue: draft, allowClear: true, options, 'aria-label': 'Stock Mentions',
        onChange: value => record(`change:${value}`),
        onSearch: (query, prefix) => record(`search:${prefix}${query}`),
        onSelect: option => record(`select:${option.value}`),
        onClear: () => record('clear')
      })),
      h('div', { id: 'mentions-loading-authored' }, h(Mentions, {
        prefixCls, defaultValue: 'Custom', 'aria-label': 'Authored Mentions',
        allowClear: { clearIcon: authoredClear }
      }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: mentionsLoadingTheme, options: mentionsLoadingOptions,
    draft: mentionsLoadingDraft });
  assert.equal(version, antDesignReactReference.version);
}

/** Uses fresh state and CSS caches for each profile. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of mentionsLoadingProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      samples[profile.id] = await observeMentionsLoading(page, profile);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: mentionsLoadingProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
