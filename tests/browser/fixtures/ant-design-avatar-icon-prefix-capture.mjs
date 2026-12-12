// Captures Avatar icon styles from the checksum-verified published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  avatarBrokenImage, avatarIconCases, avatarIconFixtureCss, avatarIconGroupSize, avatarIconProfiles,
  avatarIconTheme, observeAvatarIcons, snapshotAvatarIcons
} from '../avatar/avatar-icon-prefix-driver.ts';

const viewport = { width: 960, height: 540 };

/** Mounts the same content variants under an independently controlled icon namespace. */
async function mount(page, scripts, profile, initialNamespace) {
  await page.setContent('<div id="mount"></div>');
  await page.addStyleTag({ content: avatarIconFixtureCss });
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(args => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Avatar, ConfigProvider } = antd;
    const { profile, cases, initialNamespace, theme, invalidImage, groupSize } = args;
    const prefixCls = profile.id === 'local-rtl' ? profile.avatar : undefined;

    /** Builds authored markup with lower-priority CSS margins or an inline override. */
    function icon(sample, namespace) {
      const props = { className: `avatar-glyph-sample ${sample.fixedPrefix ?? namespace}`,
        'data-avatar-glyph': sample.id, style: sample.kind === 'inline' ? { margin: 2 } : undefined };
      const glyph = h('span', props, h('svg', { viewBox: '0 0 12 12', width: '1em', height: '1em',
        focusable: false, 'aria-hidden': true }, h('circle', { cx: 6, cy: 6, r: 5 })));
      return sample.kind === 'nested' ? h('span', null, glyph) : glyph;
    }

    /** Keeps the Avatar roots and source control mounted while the namespace changes. */
    function Fixture() {
      const [namespace, setNamespace] = useState(initialNamespace);
      const [activations, setActivations] = useState(0);
      const [errors, setErrors] = useState(0);
      const avatars = cases.map(sample => {
        const glyph = icon(sample, namespace);
        let src;
        if (sample.kind === 'failed-image') {
          src = invalidImage;
        }
        else if (sample.kind === 'source') {
          src = h('button', { className: `avatar-glyph-sample ${namespace}`,
            'data-avatar-glyph': sample.id, 'aria-label': 'Use source', type: 'button',
            onClick: () => setActivations(count => count + 1) }, 'A');
        }
        else if (sample.kind === 'bare-source') {
          src = glyph;
        }
        const avatar = h(Avatar, { key: sample.id, prefixCls, size: sample.size, src,
          icon: sample.kind === 'bare-source' ? undefined : glyph,
          'aria-label': `Avatar ${sample.id}`, 'data-avatar-icon-case': sample.id,
          onError: () => { setErrors(count => count + 1); } });
        return sample.kind === 'group'
          ? h(Avatar.Group, { key: sample.id, prefixCls, size: groupSize }, avatar)
          : avatar;
      });

      return h('main', { dir: profile.direction, 'data-avatar-icon-namespace': namespace },
        h('input', { id: 'avatar-icon-namespace', 'aria-label': 'Avatar icon namespace',
          defaultValue: initialNamespace, onInput: event => setNamespace(event.currentTarget.value) }),
        h('output', { id: 'avatar-icon-activations' }, activations),
        h('output', { id: 'avatar-icon-errors' }, errors),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme }, avatars));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, cases: avatarIconCases, initialNamespace, theme: avatarIconTheme,
    invalidImage: avatarBrokenImage, groupSize: avatarIconGroupSize });

  assert.equal(version, antDesignReactReference.version);
}

/** Observes a single document so its CSS cache cannot influence another profile. */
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

/** Records both the live rename and the first render of the destination namespace. */
async function capture(browser, scripts) {
  const samples = {};
  for (const profile of avatarIconProfiles) {
    const live = await sample(browser, scripts, profile, 'glyph', observeAvatarIcons);
    const freshDestination = await sample(browser, scripts, profile, 'moved',
      page => snapshotAvatarIcons(page.locator('[data-avatar-icon-namespace]')));
    const difference = live.after.filter((icon, index) =>
      JSON.stringify(icon) !== JSON.stringify(freshDestination[index]));
    assert.deepEqual(difference.map(icon => icon.id), ['previous']);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: avatarIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
