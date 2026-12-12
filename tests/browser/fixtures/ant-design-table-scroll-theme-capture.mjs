// Captures the standard and virtual Table scrollbar styles from the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { observeTableScrollTheme, scrollThemeColumns, scrollThemeDimensions, scrollThemeRows,
  tableScrollThemeStates } from '../table/table-scroll-theme-driver.ts';

/** Renders both kinds of table so they receive the same public theme configuration. */
function mount({ columns, dataSource, states, scroll }) {
  const h = React.createElement;
  const table = { columns, dataSource, scroll, pagination: false, size: 'small' };

  /** Changes theme tokens, classes and direction through the same mounted provider. */
  function Fixture() {
    const [index, setIndex] = React.useState(0);
    return h(React.Fragment, null,
      h('button', { id: 'scroll-theme-change', onClick: () => setIndex(1) }, 'Change scrollbar theme'),
      h(antd.ConfigProvider, states[index],
        h('div', { id: 'scroll-theme-virtual', style: { width: 380 } },
          h(antd.Table, { ...table, virtual: true })),
        h('div', { id: 'scroll-theme-ordinary', style: { width: 380 } }, h(antd.Table, table))));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Fixture));
  return antd.version;
}

/** Samples both axes and the browser scrollbar color before and after the provider changes. */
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
    await page.setContent('<!doctype html><main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, {
      columns: scrollThemeColumns, dataSource: scrollThemeRows, states: tableScrollThemeStates,
      scroll: scrollThemeDimensions
    }), version);

    const initial = await observeTableScrollTheme(page, 'suite', '#scroll-theme-ordinary .suite-table-body');
    await page.locator('#scroll-theme-change').click();
    const changed = await observeTableScrollTheme(page, 'next', '#scroll-theme-ordinary .next-table-body');
    assert.deepEqual(errors, []);

    return { initial, changed };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-table-scroll-theme-reference.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const observation = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), observation);
  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ...observation }, null, 2) + '\n');
}
finally {
  await browser.close();
}
