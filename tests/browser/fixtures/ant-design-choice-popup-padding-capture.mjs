// Runs the same physical focus and press profiles on the pinned published UMD.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { choicePopupReactReference, loadChoicePopupReactScripts } from './choice-popup-react-source.mjs';
import {
  observePopupPadding, paddingFields, paddingOptions, paddingProfiles
} from '../popup/choice-popup-padding-driver.ts';

const { version, revision, archives, dayjs: dayjsPin, locale, timeZone } = choicePopupReactReference;
const viewport = { width: 980, height: 640 };
const unfocusedWarning = 'Note: `defaultOpen` makes Select open without focus which means it will not close by click outside. You can set `autoFocus` if needed.';

/** Mounts one control and records its callbacks synchronously to the output element. */
async function mount(page, scripts, field, profile) {
  await page.setContent('<main id="mount"></main><button id="padding-outside" type="button">Outside</button><output id="padding-events">[]</output>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actualVersion = await page.evaluate(({ field, profile, options }) => {
    const { React, ReactDOM, antd } = window;
    const h = React.createElement;
    const Type = { select: antd.Select, 'auto-complete': antd.AutoComplete, cascader: antd.Cascader }[field];
    const events = [];
    const log = document.getElementById('padding-events');

    /** Records values while the public event is valid. */
    function record(...entry) {
      events.push(entry);
      log.textContent = JSON.stringify(events);
    }

    /** Embeds only the nested profile inside the actual selector. */
    function popupContainer(trigger) {
      return trigger;
    }

    const props = {
      options, showSearch: true, transitionName: '',
      virtual: field === 'cascader' ? undefined : false,
      components: profile === 'replacement-editor' ? { input: 'textarea' } : undefined,
      classNames: { root: 'padding-probe-selector', popup: { root: 'padding-probe-popup' } },
      // Cascader has no outer padding by default. Exercise consumer-supplied spacing.
      styles: field === 'cascader' ? { popup: { root: { padding: 4 } } } : undefined,
      defaultOpen: profile === 'unfocused', open: profile === 'controlled' ? true : undefined,
      getPopupContainer: profile === 'nested' ? popupContainer : undefined,
      onFocus: () => record('focus'),
      onBlur: () => record('blur'),
      onOpenChange: open => record('open', open),
      onMouseDown: profile === 'without-callback' ? undefined : event => record('press', event.defaultPrevented),
      onClick: () => record('click')
    };
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h('section', {
      style: {
        margin: 32,
        width: 240
      }
    }, h(Type, props))));
    return antd.version;
  }, { field, profile, options: paddingOptions });
  assert.equal(actualVersion, version);
}

/** Uses an isolated page and checks browser diagnostics for each observation. */
async function capture(browser, scripts) {
  const cases = {};
  for (const field of paddingFields) {
    cases[field] = {};
    for (const profile of paddingProfiles) {
      const page = await browser.newPage({ viewport, locale, timezoneId: timeZone, reducedMotion: 'reduce' });
      page.setDefaultTimeout(5000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      page.on('console', message => {
        if (['warning', 'error'].includes(message.type())) errors.push(message.text());
      });
      try {
        await mount(page, scripts, field, profile);
        cases[field][profile] = await observePopupPadding(page, profile);
        const warnings = profile === 'unfocused' && field !== 'cascader' ? [unfocusedWarning] : [];
        assert.deepEqual(errors, warnings, `${field} ${profile}`);
      }
      catch (error) {
        throw new Error(`${field} ${profile}`, { cause: error });
      }
      finally {
        await page.close();
      }
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadChoicePopupReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    version, revision, archives, dayjs: dayjsPin, viewport, locale, timeZone, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
