// Records actual panel and extra footer callback output from the verified React distribution.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observePickerPanelProducer } from '../picker-panel-producer-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  pickerFooterScalar, pickerPanelProducerCases, pickerPanelProducerClock, pickerPanelProducerValue,
  pickerPanelProducerViewport
} from './picker-panel-producer-cases.ts';

/** Mounts one owner while keeping its renderer identities across all actions. */
async function mount(page, profile) {
  const version = await page.evaluate(({ profile, value, scalar }) => {
    window.resetPanelProducer?.();
    const { React, ReactDOM, dayjs, antd } = window;
    const h = React.createElement;
    const Component = {
      date: antd.DatePicker, 'date-range': antd.DatePicker.RangePicker,
      time: antd.TimePicker, 'time-range': antd.TimePicker.RangePicker
    }[profile.family];
    const root = ReactDOM.createRoot(document.getElementById('mount'));
    const selected = dayjs(value);
    const selection = profile.family.endsWith('range') ? [selected, selected.add(1, 'day')] : selected;
    const theme = { token: { motion: false } };
    const calls = [];
    let revision = 0;

    /** Creates a stable renderer pair with a fixed or live owner revision. */
    function createRenderers(fixedRevision) {
      return {
        /** Composes the exact origin or replaces it without mounting its descendants. */
        panelRender(origin) {
          const current = fixedRevision ?? revision;
          calls.push('panel:' + current);
          if (profile.panel === 'empty') return null;
          if (profile.panel === 'replace') return 0;
          if (profile.panel === 'origin') return origin;
          return [h('b', { key: 'panel', 'data-panel-producer': '' }, 'Panel ' + current),
            [React.cloneElement(origin, { key: 'origin' })]];
        },
        /** Returns content for the mode supplied by the mounted origin. */
        renderExtraFooter(mode) {
          const current = fixedRevision ?? revision;
          calls.push('footer:' + mode + ':' + current);
          if (profile.footer !== 'markup') return scalar;
          return [h('button', { key: 'footer', type: 'button', 'data-produced-footer-button': '' },
            'Footer ' + mode + ' ' + current), [' / ', 0]];
        }
      };
    }
    const renderers = profile.lifecycle === 'renderer'
      ? [createRenderers(0), createRenderers(1)] : [createRenderers()];

    /** The owner stages another revision while the same popup is closed. */
    function Fixture() {
      const [open, setOpen] = React.useState(false);
      const [version, setVersion] = React.useState(0);
      const mode = version ? 'month' : 'date';
      const panelMode = profile.family === 'date' ? { mode }
        : profile.family === 'date-range' ? { mode: [mode, mode] } : {};

      return h(React.Fragment, null,
        h('button', { id: 'panel-producer-open', onClick: () => setOpen(true) }, 'Open'),
        h('button', { id: 'panel-producer-close', onClick: () => setOpen(false) }, 'Close'),
        h('button', { id: 'panel-producer-update', onClick: () => {
          revision = 1;
          setVersion(1);
        } }, 'Update'),
        h('button', { id: 'panel-producer-read', onClick: () => {
          document.querySelector('#panel-producer-log').textContent = JSON.stringify([...new Set(calls.splice(0))]);
        } }, 'Read'),
        h('output', { id: 'panel-producer-log', hidden: true }),
        h(antd.ConfigProvider, { theme }, h(Component, {
          ...panelMode, value: selection, open, needConfirm: profile.confirm, showNow: false,
          ...renderers[profile.lifecycle === 'renderer' ? version : 0], 'aria-label': 'Produced picker'
        })));
    }

    ReactDOM.flushSync(() => root.render(h(Fixture)));
    window.resetPanelProducer = () => root.unmount();
    return antd.version;
  }, { profile, value: pickerPanelProducerValue, scalar: pickerFooterScalar(profile.footer) });
  assert.equal(version, antDesignReactReference.version);
}

/** Reuses the verified script bundle and starts each case with a fresh picker tree. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: pickerPanelProducerViewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });
  try {
    await page.clock.setFixedTime(pickerPanelProducerClock);
    await page.setContent('<main id="mount"></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    const cases = [];
    for (const profile of pickerPanelProducerCases) {
      await mount(page, profile);
      cases.push({ id: profile.id, frames: await observePickerPanelProducer(page, profile) });
    }
    assert.deepEqual(errors, []);
    return cases;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass an output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    ...antDesignReactReference, rcPicker: '1.12.2', repeat: 2,
    viewport: pickerPanelProducerViewport, browser: browser.version()
  };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const rows = cases.map(entry => '    ' + JSON.stringify(entry)).join(',\n');
  writeFileSync(output, '{\n  "reference": ' + header + ',\n  "cases": [\n' + rows + '\n  ]\n}\n');
}
finally {
  await browser.close();
}
