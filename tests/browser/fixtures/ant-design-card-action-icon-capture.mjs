// Captures authored Card actions from the published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  cardActionProfiles, cardActionTheme, observeCardActionIcons, snapshotCardActions
} from '../card/card-action-icon-driver.ts';

const viewport = { width: 960, height: 540 };

/** Mounts the public Card actions under a live icon namespace. */
async function mount(page, scripts, profile, initialNamespace) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme, initialNamespace }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Card, ConfigProvider } = antd;

    /** Keeps the action keys stable while swapping the icon namespace. */
    function Fixture() {
      const [namespace, setNamespace] = useState(initialNamespace);
      const [activations, setActivations] = useState(0);
      const actions = [
        h('span', { key: 'current', className: namespace, 'data-card-action-kind': 'current' },
          h('button', { type: 'button', onClick: () => setActivations(count => count + 1) },
            'Apply action')),
        h('span', { key: 'previous', className: 'glyph', 'data-card-action-kind': 'previous' },
          'Previous'),
        h('span', { key: 'standard', className: 'anticon', 'data-card-action-kind': 'standard' },
          'Standard'),
        h('a', { key: 'link', href: '#details', 'data-card-action-kind': 'link' }, 'Details')
      ];

      return h('main', { 'data-card-action-namespace': namespace },
        h('input', { id: 'card-action-namespace', 'aria-label': 'Card icon namespace',
          defaultValue: initialNamespace, onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'card-action-events' }, activations),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(Card, { id: 'card-action-surface', title: 'Actions', style: { width: 640 }, actions,
          prefixCls: profile.id === 'local-rtl' ? profile.card : undefined })));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: cardActionTheme, initialNamespace });

  assert.equal(version, antDesignReactReference.version);
}

/** Isolates CSS registration and browser diagnostics in a fresh document. */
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

/** Compares the live destination with the same props in a fresh CSS cache. */
async function capture(browser, scripts) {
  const samples = {};
  for (const profile of cardActionProfiles) {
    const live = await sample(browser, scripts, profile, 'glyph', observeCardActionIcons);
    const freshDestination = await sample(browser, scripts, profile, 'moved',
      page => snapshotCardActions(page.locator('#card-action-surface'), 'moved'));
    const difference = live.after.actions.filter((action, index) =>
      JSON.stringify(action) !== JSON.stringify(freshDestination.actions[index]));
    assert.deepEqual(difference.map(action => action.kind), ['previous']);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: cardActionProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
