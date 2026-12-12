// Measures AutoComplete with inherited Select search settings in the pinned React bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  performProviderSearchStep, providerSearchCommands, providerSearchOptions, providerSearchProfiles,
  readProviderSearch
} from '../auto-complete/auto-complete-provider-search-driver.ts';

const viewport = { width: 1000, height: 740 };

/** Mounts one combobox using the public provider record and a separate set of owner controls. */
async function mount(page, scripts, profile) {
  await page.setContent('<!doctype html><div id="owner"></div><div id="root"></div>'
    + '<output id="provider-search-record"></output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ profile, options, commands }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, forwardRef } = React;
    const { AutoComplete, ConfigProvider } = antd;
    const root = ReactDOM.createRoot(document.getElementById('root'));
    const theme = { token: { motion: false } };
    const events = [];
    const queries = new Set();
    const defaultValue = profile === 'sorting' ? 'gold' : profile === 'empty' ? undefined : 'seed';
    let searchValue = profile === 'sorting' ? undefined : 'blue';
    let order = -1;
    let local = 'inherit';
    const Editor = forwardRef(function Textarea(props, ref) {
      return h('textarea', { ...props, ref, style: { ...props.style, width: 245, height: 38 } });
    });

    /** Publishes the current provider settings while retaining the editor element. */
    function render() {
      const direction = order;
      const select = {
        showSearch: {
          searchValue,
          filterOption: true,
          optionFilterProp: ['alias', 'code'],
          filterSort(left, right, info) {
            queries.add(info.searchValue);
            return direction * (left.rank - right.rank);
          },
          onSearch(value) { events.push(['search', value]); }
        }
      };
      const showSearch = local === 'inherit' ? undefined : local === 'off' ? false : {
        filterOption: true,
        onSearch(value) { events.push(['local-search', value]); }
      };
      ReactDOM.flushSync(() => root.render(h(ConfigProvider, { select, theme },
        h(AutoComplete, {
          id: 'provider-search-editor',
          'aria-label': 'Provider search',
          defaultValue,
          components: profile === 'textarea' ? { input: Editor } : undefined,
          options,
          showSearch,
          showAction: ['focus'],
          virtual: false,
          style: { width: 260 },
          onChange: value => events.push(['change', value ?? null]),
          onSelect: value => events.push(['select', value]),
          onOpenChange: open => events.push(['open', open])
        }))));
    }

    /** Applies an owner update independently of the field's event handlers. */
    function update(command) {
      switch (command) {
        case 'ascending':
          order = 1;
          break;
        case 'local':
          local = 'filter';
          break;
        case 'inherit':
          local = 'inherit';
          break;
        case 'no-filter':
          local = 'off';
          break;
        case 'empty-query':
          searchValue = '';
          break;
        case 'gold-query':
          searchValue = 'gold';
          break;
        case 'release':
          searchValue = undefined;
          break;
      }
      render();
    }

    const owner = document.getElementById('owner');
    for (const command of [...commands, 'sample']) {
      const button = document.createElement('button');
      button.dataset.searchCommand = command;
      button.addEventListener('click', () => {
        if (command === 'sample') {
          document.getElementById('provider-search-record').textContent =
            JSON.stringify({ events, queries: [...queries].sort() });
        }
        else {
          update(command);
        }
      });
      owner.append(button);
    }
    render();
    return antd.version;
  }, { profile, options: providerSearchOptions, commands: providerSearchCommands });
  assert.equal(version, antDesignReactReference.version);
}

/** Records committed filter results, callbacks, and comparator arguments after each action. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const [profile, steps] of Object.entries(providerSearchProfiles)) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      const observed = [];
      for (const step of steps) {
        await performProviderSearchStep(page, step);
        // Cover the posted close, portal layout, and the separate combobox query effect.
        await page.evaluate(() => new Promise(resolve =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))));
        observed.push({ step, ...await readProviderSearch(page) });
      }
      assert.deepEqual(errors, [], profile);
      cases[profile] = observed;
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
