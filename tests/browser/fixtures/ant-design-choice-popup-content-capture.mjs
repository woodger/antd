// Exercises authored popup content using the pinned Ant Design React UMD builds.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  contentFields, contentOptions, contentProfiles, contentTree, observePopupContent, observeReplacementKeyboard
} from '../popup/choice-popup-content-driver.ts';

const { version, locale, timeZone } = antDesignReactReference;
const viewport = { width: 980, height: 640 };

/** Mounts a matched authored popup and records the event values in its public callbacks. */
async function mount(page, scripts, field, profile) {
  await page.setContent('<main id="mount"></main><output id="content-events" hidden>[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actualVersion = await page.evaluate(({ field, profile, options, treeData }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const Type = { select: antd.Select, 'auto-complete': antd.AutoComplete,
      cascader: antd.Cascader, 'tree-select': antd.TreeSelect }[field];
    const events = [];
    const output = document.getElementById('content-events');

    /** Records the event before a user action can trigger another render. */
    function record(...entry) {
      events.push(entry);
      output.textContent = JSON.stringify(events);
    }

    /** Uses the actual trigger as the portal host only in the nested case. */
    function popupContainer(trigger) {
      return trigger;
    }

    /** Supplies a focusable control and a non-focusable area with a native click. */
    function popupRender(menu) {
      return h(React.Fragment, null, profile !== 'replacement' && menu,
        h('div', { id: 'content-background', role: 'presentation', onClick: () => record('background') }, 'Details'),
        h('button', { id: 'content-button', type: 'button',
          onMouseDown: profile === 'stopped-button' ? event => event.stopPropagation() : undefined,
          onClick: () => record('button') }, 'Action')
      );
    }

    const props = {
      ...field === 'tree-select' ? { treeData } : { options },
      ...(profile === 'multiple-button' && (field === 'select' ? { mode: 'multiple' } : { multiple: true })),
      showSearch: true,
      transitionName: '',
      components: profile === 'nested-editor' ? { input: 'textarea' } : undefined,
      virtual: field === 'cascader' ? undefined : false,
      popupRender,
      classNames: { root: 'content-probe-selector', popup: { root: 'content-probe-popup' } },
      getPopupContainer: profile === 'nested-button' || profile === 'nested-editor' ? popupContainer : undefined,
      onFocus: () => record('focus'),
      onBlur: event => record('blur', event.relatedTarget?.id || event.relatedTarget?.localName || null),
      onOpenChange: open => record('open', open),
      onMouseDown: profile === 'without-callback' ? undefined : event => record('press', event.defaultPrevented),
      onChange: field === 'cascader' ? value => record('change', value) : undefined,
      onClick: () => record('click')
    };
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(React.Fragment, null,
      h('section', { style: {
        margin: 32,
        width: 240
      } }, h(Type, props)),
      h('button', { id: 'content-outside', type: 'button', onFocus: () => record('outside-focus'), style: {
        position: 'fixed',
        top: 32,
        left: 330
      } }, 'Outside')
    )));
    return antd.version;
  }, { field, profile, options: contentOptions, treeData: contentTree });
  assert.equal(actualVersion, version);
}

/** Measures one popup in its own browser context and checks its diagnostics. */
async function captureCase(browser, scripts, field, profile, observe) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone,
    reducedMotion: 'reduce', hasTouch: profile === 'touch-button' });
  page.setDefaultTimeout(6000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await mount(page, scripts, field, profile);
    const result = await observe(page, profile);
    assert.deepEqual(errors, [], `${field} ${profile}`);
    return result;
  }
  catch (error) {
    throw new Error(`${field} ${profile}`, { cause: error });
  }
  finally {
    await page.close();
  }
}

/** Replays pointer and keyboard scenarios through the published React components. */
async function capture(browser, scripts) {
  const cases = {};
  for (const field of contentFields) {
    cases[field] = {};
    for (const profile of contentProfiles) {
      if (field === 'auto-complete' && profile === 'multiple-button') {
        continue;
      }
      cases[field][profile] = await captureCase(browser, scripts, field, profile, observePopupContent);
    }
  }
  const keyboardReplacement = await captureCase(browser, scripts, 'cascader', 'replacement',
    observeReplacementKeyboard);
  return { cases, keyboardReplacement };
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const recorded = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), recorded);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ...recorded }, null, 2) + '\n');
}
finally {
  await browser.close();
}
