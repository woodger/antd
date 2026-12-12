// Compares ConfigProvider's shared-tooltip option with the published Ant Design bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observeConfigTooltipUnique } from '../config-provider/tooltip-unique-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Sets up the same public options and native actions as the Svelte fixture. */
function mountFixture(target, mode) {
  const { React, ReactDOM, antd } = window;
  const { ConfigProvider, Rate, Tooltip } = antd;
  const h = React.createElement;
  const theme = { token: { motion: false } };
  const timing = { mouseEnterDelay: 0, mouseLeaveDelay: 0 };
  const rootClassName = 'config-unique-popup';

  /** Selects the requested portal only for a standalone panel. */
  function getPopupContainer(trigger) {
    const document = trigger.ownerDocument;
    return document.getElementById('config-unique-host') ?? document.body;
  }

  /** Uses stable identifiers so that the browser driver can follow the current owner. */
  function tip(title, open, unique) {
    return h(Tooltip, {
      title, open, rootClassName, getPopupContainer, id: `config-tip-${title}`,
      ...(unique === undefined ? {} : { unique })
    }, h('button', { type: 'button', id: `config-trigger-${title}` }, title));
  }

  /** Creates a group with inherited, replaced and explicitly nested settings. */
  function Scopes() {
    const [current, choose] = React.useState('outer');
    const controls = ['outer', 'inherited', 'replaced', 'rate', 'parallel'];
    return h(React.Fragment, null,
      ...controls.map(name => h('button', {
        key: name, type: 'button', 'data-config-unique-target': name,
        onClick: () => choose(name)
      }, `Show ${name}`)),
      h(ConfigProvider, { theme, tooltip: { ...timing, unique: true } },
        tip('outer', current === 'outer' || current === 'parallel'),
        h(ConfigProvider, null, tip('inherited', current === 'inherited')),
        h(ConfigProvider, { tooltip: { ...timing, unique: false } },
          tip('replaced', current === 'replaced')),
        h(Rate, { count: 1, tooltips: [{
          title: 'rate', open: current === 'rate', rootClassName, getPopupContainer,
          id: 'config-tip-rate'
        }] }),
        h(ConfigProvider, { tooltip: { ...timing, unique: true } },
          tip('inner', current === 'parallel')),
        tip('standalone', current === 'parallel', false)));
  }

  /** Switches only the local tooltip configuration while the native editor is focused. */
  function Toggle() {
    const [unique, setUnique] = React.useState(false);
    const [revised, setRevised] = React.useState(false);
    const tooltip = { ...timing, unique, className: revised ? 'config-tip-revised' : undefined };
    return h(React.Fragment, null,
      h('button', {
        type: 'button', 'data-config-unique-toggle': '', onClick: () => setUnique(!unique)
      }, 'Toggle shared tooltips'),
      h('button', {
        type: 'button', 'data-config-unique-revise': '', onClick: () => setRevised(true)
      }, 'Update tooltip settings'),
      h(ConfigProvider, { theme, tooltip },
        h('input', { id: 'config-unique-draft', 'aria-label': 'Draft', defaultValue: 'initial' }),
        tip('toggle', true)));
  }

  const root = ReactDOM.createRoot(target);
  ReactDOM.flushSync(() => root.render(h('main', { 'data-config-unique-mode': mode },
    h('div', { id: 'config-unique-host' }), h(mode === 'scopes' ? Scopes : Toggle))));
}

/** Captures visible panels and editor state with an isolated document for each profile. */
async function capture(browser, mode, scripts, version) {
  const page = await browser.newPage({ viewport: { width: 960, height: 720 } });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));

  try {
    page.setDefaultTimeout(8000);
    await page.setContent('<!doctype html><html lang="en"><body><div id="root"></div></body></html>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(() => window.antd.version), version);
    await page.locator('#root').evaluate(mountFixture, mode);

    const observed = await observeConfigTooltipUnique(page, mode);
    assert.deepEqual(errors, []);
    return observed;
  }
  finally {
    await page.close();
  }
}

const { version, revision } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const scopes = await capture(browser, 'scopes', scripts, version);
  const toggle = await capture(browser, 'toggle', scripts, version);
  const reference = { version, revision, scopes, toggle };
  writeFileSync(process.argv[2], JSON.stringify(reference, null, 2) + '\n');
}
finally {
  await browser.close();
}
