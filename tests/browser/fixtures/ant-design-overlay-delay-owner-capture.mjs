// Captures whether pending trigger actions observe the owner at their deadline.
import { strict as assert } from 'node:assert';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import keyboard from '../../reference/ant-design-picker-keyboard-reference.json' with { type: 'json' };
import editor from '../../reference/ant-design-picker-editor-options-reference.json' with { type: 'json' };
import {
  delayOwnerProfiles, delayOwnerSeconds, delayOwnerText, delayOwnerWidgets, observeDelayOwner
} from '../popup/overlay-delay-owner-driver.ts';

const { version, revision, archives, locale, timeZone } = keyboard.reference;
const { dayjs: dayjsPin } = editor.reference;
const viewport = { width: 1000, height: 720 };

// Identifies both the archive and the exact script executed in Chromium.
function digest(bytes) {
  return createHash('sha256').update(bytes).digest('hex');
}

// Verifies each pinned archive and its browser bundle before use.
function readScript({ name, member, sha256, scriptSha256 }) {
  const file = '.upstream/artifacts/' + name;
  assert.equal(digest(readFileSync(file)), sha256, name);
  const bytes = execFileSync('tar', ['-xOzf', file, member], { maxBuffer: 16 * 1024 ** 2 });
  assert.equal(digest(bytes), scriptSha256, member);
  return bytes.toString();
}

// Mounts the published component with the same owner controls as the Svelte fixture.
async function mount(page, scripts, widget, profile) {
  await page.setContent('<div id="app"></div>');
  for (const content of scripts) await page.addScriptTag({ content });
  const actual = await page.evaluate(({ widget, profile, seconds, text }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const components = { tooltip: antd.Tooltip, popover: antd.Popover, popconfirm: antd.Popconfirm };
    const theme = { token: { motion: false } };

    // Each render installs its own listener and may change which state is controlled.
    function Fixture() {
      const [armed, setArmed] = useState(false);
      const [revision, setRevision] = useState(0);
      const [open, setOpen] = useState(profile.initialOpen);
      const [events, setEvents] = useState([]);
      const props = {
        title: 'Delayed popup', content: 'Body', open, defaultOpen: profile.defaultOpen,
        trigger: [], showAction: armed && profile.action === 'enter' ? ['hover'] : [],
        hideAction: armed && profile.action === 'blur' ? ['focus'] : [],
        mouseEnterDelay: seconds, blurDelay: seconds, classNames: { root: 'delay-owner-popup' },
        // Accepts the request from the listener that actually received it.
        onOpenChange(next) {
          recordOpen(next);
        }
      };
      // Keeps the optional event source only for Dropdown's declared two-argument callback.
      function recordOpen(next, source) {
        const event = source === undefined ? [revision, next] : [revision, next, source];
        setEvents(previous => [...previous, event]);
        setOpen(next);
      }
      // Dropdown exposes the trigger sequence and the event source through its own props.
      function renderTrigger() {
        if (widget === 'typography') {
          return h(antd.Typography.Paragraph, {
            id: 'delay-trigger', tabIndex: 0, style: { width: 128 }, ellipsis: { tooltip: props }
          }, text);
        }
        if (widget === 'slider') {
          const range = profile.action === 'slider-leave';
          return h('div', { id: 'delay-slider', style: { width: 350 } }, h(antd.Slider, {
            range,
            defaultValue: range ? [25, 75] : 25,
            tooltip: {
              open,
              trigger: profile.id === 'attach-default-hover' ? undefined : 'hover',
              mouseEnterDelay: seconds, mouseLeaveDelay: seconds,
              onOpenChange: revision ? props.onOpenChange : undefined
            }
          }));
        }

        const button = h('button', { id: 'delay-trigger', type: 'button' }, 'Trigger');
        if (widget === 'dropdown') {
          return h(antd.Dropdown, {
            open, trigger: armed ? ['hover'] : [],
            mouseEnterDelay: profile.id === 'default-enter' ? undefined : seconds,
            menu: { items: [{ key: 'entry', label: 'Entry' }] },
            classNames: props.classNames,
            onOpenChange(next, info) { recordOpen(next, info.source); }
          }, button);
        }
        return h(components[widget], props, button);
      }

      // Commits the new visibility and handler without moving pointer or focus.
      function takeControl() {
        setRevision(1);
        setOpen(profile.nextOpen);
      }

      return h('section', { style: { padding: 120 } },
        h(antd.ConfigProvider, { theme }, renderTrigger()),
        h('button', { id: 'delay-outside', type: 'button' }, 'Outside'),
        h('button', { id: 'arm-delay', type: 'button', onClick: () => setArmed(true) },
          'Enable trigger actions'),
        h('button', { id: 'take-control', type: 'button', onClick: takeControl }, 'Change owner'),
        h('output', { id: 'delay-events', hidden: true }, JSON.stringify(events)));
    }

    const root = ReactDOM.createRoot(document.getElementById('app'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { widget, profile, seconds: delayOwnerSeconds, text: delayOwnerText });
  assert.equal(actual, version);
}

// Keeps each case independent and rejects browser diagnostics.
async function capture(browser, scripts, widget, profile) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  try {
    await mount(page, scripts, widget, profile);
    const steps = await observeDelayOwner(page, profile);
    assert.deepEqual(errors, [], widget + '/' + profile.id);
    return { widget, profile: profile.id, steps };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const [react, reactDOM, antd] = archives.map(readScript);
const dayjs = readFileSync('node_modules/dayjs/dayjs.min.js', 'utf8');
assert.equal(digest(dayjs), dayjsPin.sha256);
const scripts = [react, reactDOM, dayjs, antd];
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const runs = [];
  for (let run = 0; run < 2; run++) {
    const samples = [];
    for (const widget of delayOwnerWidgets) {
      const profiles = delayOwnerProfiles.filter(profile => {
        if (widget === 'slider') return profile.action.startsWith('slider-');
        if (widget === 'dropdown') return profile.id === 'reopen' || profile.id === 'default-enter';
        return !profile.action.startsWith('slider-') && profile.id !== 'default-enter';
      });
      for (const profile of profiles) {
        samples.push(await capture(browser, scripts, widget, profile));
      }
    }
    runs.push(samples);
  }
  assert.deepEqual(runs[0], runs[1]);
  const reference = { version, revision, rcTrigger: '3.10.1', archives, dayjs: dayjsPin,
    locale, timeZone, viewport, browser: browser.version(), repeat: runs.length };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const samples = runs[0].map(sample => '    ' + JSON.stringify(sample)).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "samples": [\n${samples}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
