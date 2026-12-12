// Records Typography tooltip callback inputs and rendered styles from Ant Design React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';
import {
  observeTypographyTooltipSemantics, readTypographyTooltipProps, tooltipTitles
} from '../typography/typography-tooltip-semantics-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 1120, height: 640 };

/** Builds the same authored configuration in the verified server and browser realms. */
function createFixture(titles, onSemantic, withActions = false) {
  const { createElement: h, useState } = React;
  const { ConfigProvider, Typography } = antd;

  /** Provides a local portal getter so its callback identity can be compared. */
  function getContainer() {
    return document.body;
  }

  /** Supplies the popup editor instead of displaying the authored title. */
  function overlay() {
    return h('input', { id: 'semantic-draft', 'aria-label': 'Overlay editor',
      defaultValue: 'Initial overlay draft' });
  }

  /** Changes the authored title without replacing the owner or its overlay. */
  function Fixture() {
    const [changed, setChanged] = useState(false);
    const [open, setOpen] = useState(false);
    const title = titles[changed ? 1 : 0];
    const inherited = {
      arrow: false, mouseLeaveDelay: 0.4,
      classNames: ({ props }) => {
        onSemantic('providerClasses', readProps(props, getContainer));
        return { root: 'semantic-audit audit-provider' };
      },
      styles: ({ props }) => {
        onSemantic('providerStyles', readProps(props, getContainer));
        return { root: {
          outlineWidth: '1px',
          outlineStyle: 'solid'
        } };
      }
    };
    const tooltip = {
      title, overlay, open, trigger: [], mouseEnterDelay: 0, getPopupContainer: getContainer,
      classNames: ({ props }) => {
        onSemantic('localClasses', readProps(props, getContainer));
        return { root: props.title === titles[0] ? 'audit-initial' : 'audit-updated' };
      },
      styles: ({ props }) => {
        onSemantic('localStyles', readProps(props, getContainer));
        return { root: { outlineWidth: props.title === titles[0] ? '3px' : '5px' } };
      }
    };
    const typography = withActions ? {
      editable: { tooltip: 'Edit entry' }, copyable: { tooltips: 'Copy entry' }
    } : { ellipsis: { tooltip } };

    return h(ConfigProvider, { theme: { token: { motion: false } }, tooltip: inherited },
      h('button', { id: 'semantic-change', type: 'button', onClick: () => setChanged(previous => !previous) },
        'Change title'),
      h('button', { id: 'semantic-open', type: 'button', onClick: () => setOpen(true) }, 'Open tooltip'),
      h(Typography.Text, {
        id: 'semantic-trigger',
        style: {
          display: 'block',
          width: 130
        },
        ...typography
      }, 'A Typography line with an overlay and an authored semantic title.'));
  }

  return h(Fixture);
}

const fixtureSource = `const readProps = ${readTypographyTooltipProps};
  const createSemanticFixture = ${createFixture};`;

/** Captures resolved inputs in a realm without a document. */
function captureServer(withActions) {
  const context = createAntDesignReactServerContext();
  const result = runInContext(`${fixtureSource}
    const calls = [];
    const fixture = createSemanticFixture(${JSON.stringify(tooltipTitles)},
      (name, props) => calls.push([name, props]), ${withActions});
    const markup = ReactDOMServer.renderToString(fixture);
    JSON.stringify({ calls, hasPopup: markup.includes('role="tooltip"') });`, context);
  return JSON.parse(result);
}

/** Records the distinct ellipsis, edit, and copy owners on the server. */
function captureServerCases() {
  return { ellipsis: captureServer(false), actions: captureServer(true) };
}

/** Records first render, hidden edits, and the visible style update in a fresh browser page. */
async function captureBrowser(browser, scripts) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });

  try {
    await page.setContent('<main id="root"></main><output id="semantic-records" hidden>{}</output>');
    for (const content of scripts) await page.addScriptTag({ content });
    await page.addScriptTag({ content: `${fixtureSource}
      const calls = {};
      const output = document.getElementById('semantic-records');
      const fixture = createSemanticFixture(${JSON.stringify(tooltipTitles)}, (name, props) => {
        calls[name] = props;
        output.textContent = JSON.stringify(calls);
      });
      const root = ReactDOM.createRoot(document.getElementById('root'));
      ReactDOM.flushSync(() => root.render(fixture));` });
    assert.equal(await page.evaluate(() => antd.version), version);

    const result = await observeTypographyTooltipSemantics(page);
    assert.deepEqual(errors, []);
    return result;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const server = captureServerCases();
  const observations = await captureBrowser(browser, scripts);
  assert.deepEqual(captureServerCases(), server);
  assert.deepEqual(await captureBrowser(browser, scripts), observations);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, server, browser: observations }, null, 2) + '\n');
}
finally {
  await browser.close();
}
