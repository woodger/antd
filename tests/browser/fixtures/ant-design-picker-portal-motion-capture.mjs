// Captures the pinned React Picker's portal geometry during authored paint effects.
import { strict as assert } from 'node:assert';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { pickerPortalCases, pickerPortalValue, pickerPortalText, pickerPortalViewport }
  from './picker-portal-cases.ts';
import { observePickerPortalMotion, pickerPortalMotionCss, pickerPortalMotionProfiles }
  from '../picker/picker-portal-motion-driver.ts';
import { installTreeSelectMotionClock } from '../tree-select-motion-metrics.ts';

const { version, locale, timeZone } = antDesignReactReference;
const layoutUrl = new URL('./picker-portal.css', import.meta.url);
const layoutCss = readFileSync(layoutUrl, 'utf8');

/** Renders the same portal, editor and custom panel using the official components. */
async function mount(page, scripts, profile) {
  const sample = pickerPortalCases.find(entry => entry.name === profile.sample);
  assert.ok(sample);
  await page.setContent('<!doctype html><section id="picker-portal-fixture"></section>');
  await page.addStyleTag({ content: layoutCss + pickerPortalMotionCss });
  await page.evaluate(installTreeSelectMotionClock);
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(({ profile, sample, fixedValue, text }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const h = React.createElement;
    const host = document.getElementById('picker-portal-fixture');
    const frame = document.createElement('div');
    const target = document.createElement('div');
    const stage = document.createElement('div');
    target.className = 'picker-portal-target';
    stage.className = 'picker-portal-stage';
    if (sample.frame) frame.style.cssText = sample.frame;
    if (sample.portal) target.style.cssText = sample.portal;
    if (sample.stage) stage.style.cssText = sample.stage;
    frame.append(target);
    host.append(frame, stage);
    const initial = dayjs(fixedValue);
    const Picker = {
      date: antd.DatePicker,
      range: antd.DatePicker.RangePicker,
      time: antd.TimePicker,
      'time-range': antd.TimePicker.RangePicker
    }[sample.entry];
    const range = sample.entry.endsWith('range');

    /** Gives both renderers the same intrinsic content and focusable controls. */
    function panelRender() {
      return h('div', { className: 'picker-portal-content', 'data-wrap': sample.wrap || undefined },
        h('input', { 'aria-label': 'Portal editor draft', defaultValue: 'Draft in the panel' }),
        h('button', { type: 'button' }, 'Portal command'),
        sample.wrap && h('p', null, text));
    }

    const root = ReactDOM.createRoot(stage);
    ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, {
      direction: sample.rtl ? 'rtl' : 'ltr',
      theme: { cssVar: { key: 'picker-portal' }, token: { motion: true } }
    }, h(Picker, {
      ...sample.props,
      defaultValue: range ? [initial, initial.add(1, 'day')] : initial,
      style: { width: '100%' },
      transitionName: profile.name,
      classNames: { popup: { root: 'motion-audit-popup' } },
      getPopupContainer: () => target,
      panelRender
    }))));
    return antd.version;
  }, { profile, sample, fixedValue: pickerPortalValue, text: pickerPortalText });
  assert.equal(actual, version);
}

/** Runs every authored motion in an independent page with clean diagnostics. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of pickerPortalMotionProfiles) {
    const page = await browser.newPage({ viewport: pickerPortalViewport, locale, timezoneId: timeZone });
    page.setDefaultTimeout(6500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      cases[profile.sample] = await observePickerPortalMotion(page, profile);
      assert.deepEqual(errors, []);
    }
    catch (error) {
      throw new Error(profile.sample, { cause: error });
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
    ...antDesignReactReference,
    viewport: pickerPortalViewport,
    browser: browser.version(),
    repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
