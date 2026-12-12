// Records the accessible description computed by Chromium for the pinned React close controls.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { closeDescriptionCases } from './close-description-cases.ts';

/** Keeps the React root alive across updates to observe attribute removal on the same control. */
function renderFrame({ component, provider, closable, locale = {} }) {
  const h = React.createElement;
  const config = { [component.toLowerCase()]: provider, locale, theme: { token: { motion: false } } };
  const props = component === 'Tag' ? { closable } : { closable, open: true, title: component };
  window.root ??= ReactDOM.createRoot(document.querySelector('main'));
  ReactDOM.flushSync(() => window.root.render(h(antd.ConfigProvider, config,
    h(antd[component], props, 'Draft'),
  )));
}

/** Reads the actual accessibility node, including the result of description precedence. */
async function readControl(session, selector) {
  const { root } = await session.send('DOM.getDocument');
  const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
  const { nodes } = await session.send('Accessibility.getPartialAXTree', {
    nodeId, fetchRelatives: false
  });
  const [control] = nodes;
  assert.equal(control.ignored, false);
  return {
    role: control.role.value,
    name: control.name.value,
    description: control.description?.value ?? ''
  };
}

/** Isolates dialogs so that one modal cannot hide another control from the accessibility tree. */
async function capture(browser, scripts, component) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main><span id="close-hint">Shared hint</span>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(() => antd.version), version);

    const session = await page.context().newCDPSession(page);
    const selector = component === 'Tag' ? '.ant-tag-close-icon' : '.ant-' + component.toLowerCase() + '-close';
    const close = page.locator(selector);
    const frames = [];
    for (const input of closeDescriptionCases) {
      await page.evaluate(renderFrame, { component, ...input });
      await close.waitFor({ timeout: 5000 });
      const attributes = await close.evaluate(node => Object.fromEntries(
        Array.from(node.attributes)
          .filter(attr => attr.name === 'role' || attr.name.startsWith('aria-'))
          .map(attr => [attr.name, attr.value])
      ));
      frames.push({ attributes, control: await readControl(session, selector) });
    }
    assert.deepEqual(errors, []);
    return { component, frames };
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
  const cases = [];
  for (const component of ['Tag', 'Modal', 'Drawer']) {
    const sample = await capture(browser, scripts, component);
    assert.deepEqual(await capture(browser, scripts, component), sample);
    cases.push(sample);
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
