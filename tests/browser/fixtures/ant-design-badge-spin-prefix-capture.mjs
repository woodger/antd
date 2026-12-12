// Captures the position of spinning Badge indicators in the published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  badgeSpinCases, badgeSpinProfiles, badgeSpinTheme, observeBadgeSpin, snapshotBadgeSpin
} from '../badge/badge-spin-prefix-driver.ts';

const viewport = { width: 960, height: 540 };

/** Mounts numeric, dot and authored indicators through the public API. */
async function mount(page, scripts, profile, initialNamespace) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, initialNamespace, theme, cases }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Badge, ConfigProvider } = antd;
    const prefixCls = profile.id === 'local-rtl' ? profile.badge : undefined;

    /** Supplies a fixed-size authored glyph so its animation translation is measurable. */
    function glyph(namespace) {
      return h('span', { className: `${namespace} ${namespace}-spin`, 'data-badge-spin-custom': '',
        style: { display: 'inline-block', width: 16, height: 16 } }, '•');
    }

    /** Replaces the namespace without replacing the Badge, indicator or its anchor. */
    function Fixture() {
      const [namespace, setNamespace] = useState(initialNamespace);
      const [activations, setActivations] = useState(0);
      const badges = cases.map(sample => {
        const spin = sample.fixedPrefix ?? namespace;
        const numeric = sample.kind === 'number' || sample.kind === 'dot';
        const anchor = sample.kind === 'number'
          ? h('button', { type: 'button', onClick: () => setActivations(count => count + 1) },
            'Count anchor')
          : h('span', { style: { display: 'inline-block', width: 56 } }, 'Anchor');
        return h(Badge, { key: sample.id, prefixCls, 'data-badge-spin-case': sample.id,
          count: numeric ? 7 : glyph(spin), dot: sample.kind === 'dot',
          scrollNumberPrefixCls: sample.scrollNumberPrefixCls,
          classNames: numeric ? { indicator: `${spin}-spin` } : undefined },
        sample.kind === 'standalone' ? null : anchor);
      });

      return h('main', { dir: profile.direction, 'data-badge-spin-namespace': namespace },
        h('input', { id: 'badge-spin-namespace', 'aria-label': 'Badge icon namespace',
          defaultValue: initialNamespace, onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'badge-spin-activations' }, activations),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme }, h('span', { 'data-badge-spin-case': 'plain' },
          glyph(namespace)), ...badges));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, initialNamespace, theme: badgeSpinTheme, cases: badgeSpinCases });

  assert.equal(version, antDesignReactReference.version);
}

/** Starts each measurement in a separate document and CSS cache. */
async function sample(browser, scripts, profile, namespace, observe) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await mount(page, scripts, profile, namespace);
    const result = await observe(page);
    assert.deepEqual(errors, [], profile.id);
    return result;
  }
  catch (error) {
    throw new Error(`${profile.id}/${namespace}`, { cause: error });
  }
  finally {
    await page.close();
  }
}

/** Keeps both the live switch and the same configuration with a fresh cache. */
async function capture(browser, scripts) {
  const samples = {};
  for (const profile of badgeSpinProfiles) {
    const live = await sample(browser, scripts, profile, 'glyph', observeBadgeSpin);
    const freshDestination = await sample(browser, scripts, profile, 'moved',
      page => snapshotBadgeSpin(page.locator('[data-badge-spin-namespace]')));
    const difference = live.after.filter((indicator, index) =>
      JSON.stringify(indicator) !== JSON.stringify(freshDestination[index]));
    assert.deepEqual(difference.map(indicator => indicator.id), ['previous']);
    samples[profile.id] = { ...live, freshDestination };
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: badgeSpinProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
