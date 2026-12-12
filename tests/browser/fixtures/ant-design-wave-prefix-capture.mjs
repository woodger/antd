// Captures Wave class names, live transitions, private targets, and the custom effect contract.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeWavePrefix } from '../wave/wave-prefix-driver.ts';

/** Mounts the public controls with independent Wave and theme namespaces. */
function mount() {
  const h = React.createElement;
  const reports = [];
  const output = document.getElementById('wave-prefix-reports');
  const theme = {
    hashed: false,
    token: { colorPrimary: '#c52a91' },
    cssVar: { key: 'wave-prefix', prefix: 'wave-tokens' }
  };

  /** Uses the reported namespace to style an authored ripple and records its computed CSS. */
  function showEffect(target, { className, component, event, hashId }) {
    const effect = document.createElement('div');
    effect.className = className;
    effect.style.setProperty(`--${className}-color`, '#1255aa');
    target.append(effect);

    const { color, position, pointerEvents } = getComputedStyle(effect);
    reports.push({ className, component, type: event.type, hashId, target: target.id || null,
      privateTarget: target.classList.contains('ant-wave-target'), color, position, pointerEvents });
    effect.remove();
    output.textContent = JSON.stringify(reports);
  }

  /** Renames the same owner without remounting its controls. */
  function Fixture() {
    const [prefix, setPrefix] = React.useState('suite');
    return h(React.Fragment, null,
      h('button', { id: 'wave-prefix-rename', onClick: () => setPrefix('fresh') }, 'Rename Wave owner'),
      h(antd.ConfigProvider, { prefixCls: prefix, theme },
        h('div', { className: `${prefix}-wave-ready` }),
        h(antd.Button, { id: 'wave-prefix-button', prefixCls: 'leaf-btn',
          style: { borderColor: '#1255aa' } }, 'Wave owner button'),
        h(antd.Checkbox, { id: 'wave-prefix-checkbox' }, 'Wave owner checkbox'),
        h(antd.ConfigProvider, { prefixCls: 'nested', wave: { showEffect } },
          h(antd.Checkbox, { id: 'wave-prefix-nested' }, 'Wave nested checkbox')),
        h(antd.ConfigProvider, { prefixCls: '', wave: { showEffect } },
          h(antd.Button, { id: 'wave-prefix-custom',
            onClick: () => ReactDOM.flushSync(() => setPrefix('latest')) }, 'Wave inherited callback'))));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture));

  return antd.version;
}

/** Compares retained and new effects and waits for both deferred user callbacks. */
async function capture(browser, scripts) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main><output id="wave-prefix-reports">[]</output>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount), version);

    const appearance = await observeWavePrefix(page);
    await page.locator('#wave-prefix-nested').check();
    await page.locator('#wave-prefix-custom').click();
    await page.waitForFunction(() => {
      const reports = document.getElementById('wave-prefix-reports');
      return JSON.parse(reports.textContent).length === 2;
    });
    const reports = JSON.parse(await page.locator('#wave-prefix-reports').textContent());
    assert.deepEqual(errors, []);

    return { appearance, reports };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-wave-prefix-reference.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const sample = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), sample);
  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ...sample }, null, 2) + '\n');
}
finally {
  await browser.close();
}
