// Captures the current Image preview controls using the published Ant Design build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  imageViewerIconItems, imageViewerIconProfiles, imageViewerIconTheme, observeImageViewerIcons
} from '../image/image-viewer-icons-driver.ts';

const viewport = { width: 1000, height: 680 };

/** Mounts separate group and single viewers with live provider state. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme, items }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { ConfigProvider, Image } = antd;
    const authoredClose = h('span', { 'data-image-authored-close': '' }, '×');

    /** Keeps both viewers under one provider and records group index changes. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [groupOpen, setGroupOpen] = useState(false);
      const [singleOpen, setSingleOpen] = useState(false);
      const [events, setEvents] = useState([]);

      return h('main', { id: 'image-viewer-icons-fixture', 'data-image-icons': namespace },
        h('input', { id: 'image-viewer-icon-namespace', 'aria-label': 'Image icon namespace',
          defaultValue: 'glyph', onInput: event => setNamespace(event.currentTarget.value) }),
        h('button', { id: 'image-viewer-open-group', type: 'button',
          onClick: () => setGroupOpen(true) }, 'Open group'),
        h('button', { id: 'image-viewer-open-single', type: 'button',
          onClick: () => setSingleOpen(true) }, 'Open single image'),
        h('output', { id: 'image-viewer-icon-events' }, JSON.stringify(events)),
        h(ConfigProvider, { prefixCls: profile.root, direction: profile.direction,
          iconPrefixCls: namespace, theme },
        h(Image.PreviewGroup, {
          items, preview: { open: groupOpen, onOpenChange: open => setGroupOpen(open),
            onChange: (current, previous) => setEvents(log => [...log, [current, previous]]) }
        }),
        h(ConfigProvider, { iconPrefixCls: 'anticon' }, h(Image, {
          ...items[0], preview: { open: singleOpen, onOpenChange: open => setSingleOpen(open),
            closeIcon: authoredClose }
        }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: imageViewerIconTheme, items: imageViewerIconItems });
  assert.equal(version, antDesignReactReference.version);
}

/** Captures each profile in a fresh document and verifies the browser diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of imageViewerIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      samples[profile.id] = await observeImageViewerIcons(page, profile);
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
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: imageViewerIconProfiles };
  writeFileSync(output, JSON.stringify({ reference, samples }, null, 2) + '\n');
}
finally {
  await browser.close();
}
