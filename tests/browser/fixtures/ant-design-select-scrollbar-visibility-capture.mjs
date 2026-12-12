// Captures changes to showScrollBar on an already mounted list in the published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeScrollbarVisibility, scrollbarFamilies, scrollbarModes, scrollbarOptions }
  from '../select/select-scrollbar-visibility-driver.ts';

/** Keeps the Select or AutoComplete root stable as the scrollbar option changes. */
function mount({ family, initial, options }) {
  const h = React.createElement;
  const Component = family === 'select' ? antd.Select : antd.AutoComplete;
  const modes = { show: true, hide: false, optional: 'optional', default: undefined };

  /** Applies updates and public scrolling commands to the same open field. */
  function Fixture() {
    const [mode, setMode] = React.useState(modes[initial]);
    const instance = React.useRef(null);
    const buttons = ['show', 'hide', 'optional', 'default', 'scroll-hidden', 'scroll-optional'];

    /** Scrolls via the Select ref or commits the requested setting. */
    function change(name) {
      if (name === 'scroll-hidden' || name === 'scroll-optional') {
        instance.current.scrollTo({ top: name === 'scroll-hidden' ? 120 : 200 });
      }
      else {
        ReactDOM.flushSync(() => setMode(modes[name]));
      }
    }

    return h('section', { style: { margin: 40, width: 320 } },
      buttons.map(name => h('button', {
        key: name, 'data-scrollbar-command': name, onClick: () => change(name)
      }, name)),
      h(antd.ConfigProvider, { theme: { hashed: false, token: { motion: false } } },
        h(Component, { ref: instance, open: true, showSearch: true, 'aria-label': 'Scroll visibility',
          showScrollBar: mode, listHeight: 96, options, style: { width: 320 } })));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture));

  return antd.version;
}

/** Starts each capture with a new field and virtual scrollbar. */
async function capture(browser, scripts, family, initial) {
  const { version, locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await page.clock.install();
    await page.setContent('<!doctype html><main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, { family, initial, options: scrollbarOptions }), version);

    const frames = await observeScrollbarVisibility(page, initial);
    assert.deepEqual(errors, []);

    return { family, initial, frames };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-select-scrollbar-visibility-reference.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const family of scrollbarFamilies) {
    for (const initial of scrollbarModes) {
      const sample = await capture(browser, scripts, family, initial);
      assert.deepEqual(await capture(browser, scripts, family, initial), sample);
      cases.push(sample);
    }
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
