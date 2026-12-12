// Measures the thumbnail cover and close control from the verified Ant Design React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, antDesignReactServerRecord, createAntDesignReactServerContext,
  loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

const closeCases = ['default', 'text', 'nested', 'empty', 'zero', 'true', 'emptyList',
  'false', 'inherited', 'override', 'null', 'nullWithProvider'];
const viewport = { width: 920, height: 650 };

/** Records thumbnail markup and the invalid cover descriptors in a DOM-free renderer. */
function captureCovers() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(String.raw`(() => {
    const h = React.createElement;
    const label = h('strong', { key: 'cover', 'data-cover': 'label' }, 'photo');
    const nested = ['Open ', [label, false, 0]];
    const cases = {
      default: undefined, text: 'View', zero: 0, nested, empty: '', emptyList: [], hide: false,
      configured: { coverNode: nested, placement: 'top' },
      placementOnly: { placement: 'bottom' }, zeroNode: { coverNode: 0, placement: 'bottom' }
    };

    /** Reads the cover separately from the thumbnail's React markup. */
    function measure(cover) {
      const props = { src: 'sample.png', alt: 'Photo', preview: { cover } };
      try {
        const body = ReactDOMServer.renderToString(h(antd.Image, props));
        const pattern = /<div class="ant-image-cover ant-image-cover-(\w+)"[^>]*>(.*?)<\/div>/;
        const match = body.match(pattern);
        return match ? { placement: match[1], content: match[2] } : null;
      }
      catch (error) {
        if (error.message.includes('Minified React error #31')) {
          return { invalidChild: true };
        }
        throw error;
      }
    }

    return JSON.stringify(Object.fromEntries(Object.entries(cases).map(([name, cover]) => (
      [name, measure(cover)]
    ))));
  })()`, context);
  return JSON.parse(result);
}

/** Opens the official preview and reads the close button's actual DOM content. */
async function captureClose(page, kind, group) {
  await page.evaluate(({ kind, group }) => {
    const { React, ReactDOM, antd } = window;
    const { Image, ConfigProvider } = antd;
    const h = React.createElement;
    const label = h('strong', { key: 'close', 'data-close': 'label' }, 'photo');
    const nested = ['Close ', [label, false, 0]];
    const closeIcons = {
      text: 'Dismiss', nested, empty: '', zero: 0, true: true, emptyList: [], false: false,
      override: 'Local close', null: null, nullWithProvider: null
    };
    const provided = ['inherited', 'override', 'nullWithProvider'].includes(kind);
    const image = provided ? { preview: { closeIcon: nested } } : undefined;
    const preview = { open: true, closeIcon: closeIcons[kind], motionName: '' };
    const src = 'data:image/svg+xml,%3Csvg xmlns="http://www.w3.org/2000/svg" width="64" height="48"/%3E';
    const thumbnail = h(Image, { src, alt: 'Photo', preview: group ? true : preview });
    const content = group ? h(Image.PreviewGroup, { preview }, thumbnail) : thumbnail;
    const mount = document.querySelector('#root');
    const root = window.imagePreviewContentRoot ??= ReactDOM.createRoot(mount);
    const theme = { token: { motion: false } };
    ReactDOM.flushSync(() => root.render(h(ConfigProvider, { image, theme }, content)));
  }, { kind, group });

  await page.locator('.ant-image-preview-body').waitFor({ state: 'visible' });
  return page.locator('.ant-image-preview-close').evaluateAll(buttons => {
    if (!buttons.length) {
      return null;
    }
    const [button] = buttons;
    const glyph = Boolean(button.querySelector('svg'));
    return { glyph, content: glyph ? null : button.innerHTML };
  });
}

/** Compares the single and grouped preview with the same locally supplied options. */
async function captureCloses(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const page = await browser.newPage({ viewport, locale, timezoneId });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.setContent('<div id="root"></div>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(() => window.antd.version), version);

    const result = {};
    for (const kind of closeCases) {
      const single = await captureClose(page, kind, false);
      const grouped = await captureClose(page, kind, true);
      assert.deepEqual(single, grouped, kind);
      result[kind] = single;
    }

    assert.deepEqual(errors, []);
    return result;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives } = antDesignReactReference;
const repetitions = 2;
const covers = captureCovers();
assert.deepEqual(captureCovers(), covers);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const closeButtons = await captureCloses(browser, scripts);
  assert.deepEqual(await captureCloses(browser, scripts), closeButtons);
  const reference = {
    version, revision, archiveSha256: archives[2].sha256,
    server: antDesignReactServerRecord, repeat: repetitions, viewport
  };
  writeFileSync(output, JSON.stringify({ reference, covers, closeButtons }, null, 2) + '\n');
}
finally {
  await browser.close();
}
