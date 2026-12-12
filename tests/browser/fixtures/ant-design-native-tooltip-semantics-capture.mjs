// Records the semantic inputs of Table and Menu tooltips from Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  nativeTooltipProfiles, observeNativeTooltipSemantics, readNativeTooltipProps
} from '../tooltip/native-tooltip-semantics-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1120, height: 640 };

/** Constructs the public Table or Menu owner in either React runtime. */
function createFixture(profile, onSemantic) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Menu, Table } = antd;
  const records = [{ key: 1, score: 3 }, { key: 2, score: 5 }];
  const columns = [{
    key: 'score',
    dataIndex: 'score',
    title: 'Score',
    sorter: (left, right) => left.score - right.score
  }];
  const items = [{ key: 'item', label: 'Warehouse' }];

  /** Enforces that choosing the semantic getter never calls it on the server. */
  function getContainer() {
    return document.body;
  }

  /** Returns the provider class alongside the owner's class. */
  function providerClasses({ props }) {
    onSemantic('providerClasses', readProps(props, getContainer));
    return { root: 'native-tooltip-probe probe-provider' };
  }

  /** Supplies a provider declaration that is retained in the visible popup. */
  function providerStyles({ props }) {
    onSemantic('providerStyles', readProps(props, getContainer));
    return { root: {
      outlineWidth: '1px',
      outlineStyle: 'solid'
    } };
  }

  /** Derives the owner's class from the input title. */
  function localClasses({ props }) {
    onSemantic('localClasses', readProps(props, getContainer));
    return { root: props.title === 'Updated owner hint' ? 'probe-updated' : 'probe-initial' };
  }

  /** Overrides the provider's outline width from the input title. */
  function localStyles({ props }) {
    onSemantic('localStyles', readProps(props, getContainer));
    return { root: { outlineWidth: props.title === 'Updated owner hint' ? '5px' : '3px' } };
  }

  /** Changes authored options while the menu row or sort header retains its identity. */
  function Fixture() {
    const [changed, setChanged] = useState(false);
    const [open, setOpen] = useState();
    const [collapsed, setCollapsed] = useState(false);
    const title = changed ? 'Updated owner hint' : 'Initial owner hint';
    const common = { title, overlay: 'Displayed tooltip content', open, trigger: [], mouseEnterDelay: 0,
      classNames: localClasses, styles: localStyles };
    const menu = profile === 'menu';
    const owner = menu ? h(Menu, {
      items, mode: 'inline', inlineCollapsed: collapsed,
      tooltip: { ...common, getTooltipContainer: getContainer }
    }) : h(Table, {
      columns, dataSource: records, pagination: false,
      showSorterTooltip: { ...common, getPopupContainer: getContainer,
        target: profile === 'table-icon' ? 'sorter-icon' : 'full-header' }
    });

    return h(ConfigProvider, { theme: { token: { motion: false } }, tooltip: {
      arrow: false, mouseLeaveDelay: 0.35, classNames: providerClasses, styles: providerStyles
    } },
    h('button', { id: 'native-tooltip-change', type: 'button', onClick: () => setChanged(value => !value) },
      'Change hint'),
    h('button', { id: 'native-tooltip-open', type: 'button', onClick: () => setOpen(true) }, 'Show hint'),
    h('section', { id: 'native-tooltip-owner' }, menu && h('button', {
      id: 'native-tooltip-collapse', type: 'button', onClick: () => setCollapsed(true)
    }, 'Collapse'), owner));
  }

  return h(Fixture);
}

const fixtureSource = `const readProps = ${readNativeTooltipProps};
  const createNativeTooltipFixture = ${createFixture};`;

/** Captures all three owners before a popup or a portal host exists. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(`${fixtureSource}
    const profiles = ${JSON.stringify(nativeTooltipProfiles)};
    const frames = profiles.map(profile => {
      const calls = {};
      const fixture = createNativeTooltipFixture(profile, (name, props) => calls[name] = props);
      const markup = ReactDOMServer.renderToString(fixture);
      return [profile, { calls, hasPopup: markup.includes('role="tooltip"') }];
    });
    JSON.stringify(Object.fromEntries(frames));`, context);
  return JSON.parse(result);
}

/** Replays the transitions independently for each native anchor in the browser. */
async function captureBrowser(browser, scripts) {
  const results = {};
  for (const profile of nativeTooltipProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
    page.setDefaultTimeout(6000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await page.setContent('<main id="root"></main><output id="native-tooltip-records" hidden>{}</output>');
      for (const content of scripts) await page.addScriptTag({ content });
      await page.addScriptTag({ content: `${fixtureSource}
        const calls = {};
        const output = document.getElementById('native-tooltip-records');
        const fixture = createNativeTooltipFixture(${JSON.stringify(profile)}, (name, props) => {
          calls[name] = props;
          output.textContent = JSON.stringify(calls);
        });
        const root = ReactDOM.createRoot(document.getElementById('root'));
        ReactDOM.flushSync(() => root.render(fixture));` });
      assert.equal(await page.evaluate(() => antd.version), version);
      results[profile] = await observeNativeTooltipSemantics(page, profile);
      assert.deepEqual(errors, [], profile);
    }
    finally {
      await page.close();
    }
  }
  return results;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const server = captureServer();
  const observations = await captureBrowser(browser, scripts);
  assert.deepEqual(captureServer(), server);
  assert.deepEqual(await captureBrowser(browser, scripts), observations);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, server, browser: observations }, null, 2) + '\n');
}
finally {
  await browser.close();
}
