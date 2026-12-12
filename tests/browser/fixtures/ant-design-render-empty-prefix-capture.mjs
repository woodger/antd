// Captures the configured renderEmpty fallback using the official React browser bundles.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import { snapshotEmptyPresets } from '../render-empty-metrics.ts';

const viewport = { width: 1100, height: 850 };
const initialPrefix = 'studio';
const nextPrefix = 'tenant';
const consumers = ['Select', 'TreeSelect', 'Cascader', 'CascaderPanel', 'Mentions', 'Transfer', 'Table'];

/** Mounts one consumer under nested providers with a falsy renderEmpty callback. */
async function mount(page, scripts, consumer) {
  await page.setContent('<!doctype html><div id="mount" style="width:300px"></div>');
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ consumer, initialPrefix }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h } = React;
    const { ConfigProvider, Select, TreeSelect, Cascader, Mentions, Transfer, Table } = antd;
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    const contents = {
      Select: h(Select, { options: [], 'aria-label': 'Empty Select', style: { width: 240 } }),
      TreeSelect: h(TreeSelect, { treeData: [], style: { width: 240 } }),
      Cascader: h(Cascader, { options: [], style: { width: 240 } }),
      CascaderPanel: h(Cascader.Panel, { options: [] }),
      Mentions: h(Mentions, { options: [] }),
      Transfer: h(Transfer, { dataSource: [] }),
      Table: h(Table, {
        dataSource: [], columns: [{ title: 'Name', dataIndex: 'name' }], pagination: false
      })
    };
    const renderEmpty = () => false;
    const theme = { cssVar: { key: 'render-empty-prefix-scope' }, token: { motion: false } };

    /** Changes provider prefix without replacing the consumer or empty renderer. */
    function setPrefix(prefixCls) {
      ReactDOM.flushSync(() => root.render(h(ConfigProvider, { prefixCls, renderEmpty, theme },
        h(ConfigProvider, { prefixCls: '' }, contents[consumer]))));
    }

    window.setEmptyPrefix = setPrefix;
    setPrefix(initialPrefix);
    return antd.version;
  }, { consumer, initialPrefix });
  assert.equal(version, antDesignReactReference.version);
}

/** Measures the shared preset with the current root and child CSS namespace. */
async function observe(page, prefix) {
  await page.locator(`.${prefix}-empty`).filter({ visible: true }).first().waitFor();
  return page.evaluate(snapshotEmptyPresets, prefix);
}

/** Captures all consumers independently and checks a live prefix replacement with Select open. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const consumer of consumers) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, consumer);
      if (['Select', 'TreeSelect', 'Cascader'].includes(consumer)) {
        await page.getByRole('combobox').click();
      }
      else if (consumer === 'Mentions') {
        await page.locator('textarea').pressSequentially('@missing');
      }
      const initial = await observe(page, initialPrefix);
      cases[consumer] = { initial };
      if (consumer === 'Select') {
        await page.getByRole('combobox', { name: 'Empty Select' }).focus();
        await page.evaluate(prefix => window.setEmptyPrefix(prefix), nextPrefix);
        cases[consumer].updated = await observe(page, nextPrefix);
      }
      if (consumer === 'Mentions') {
        // The upstream placeholder row has no item key. Record its development warning.
        assert.deepEqual(errors, ['Warning: MenuItem should not leave undefined `key`.']);
        cases[consumer].warnings = errors;
      }
      else {
        assert.deepEqual(errors, []);
      }
    }
    catch (error) {
      throw new Error(consumer, { cause: error });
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
  const reference = {
    ...antDesignReactReference, browser: browser.version(), viewport, initialPrefix, nextPrefix,
    repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
