// Captures the last rendered popup and live context in the pinned React pickers.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  measureRetainedPickerRender, pickerRetainedClock, pickerRetainedPresentation,
  pickerRetainedRenderCases, pickerRetainedValue, pickerRetainedView, pickerRetainedViewport
} from '../picker-retained-render-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts a controlled picker and exposes owner actions that leave focus alone. */
async function mountPicker(page, scripts, profile) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const visual = [pickerRetainedPresentation(0), pickerRetainedPresentation(1)];
  const version = await page.evaluate(({ profile, value, view, visual }) => {
    const { React, ReactDOM, antd, dayjs } = window;
    const h = React.createElement;
    const initial = dayjs(value);
    const revised = dayjs(view);
    const theme = { token: { motion: false } };
    const ambient = React.createContext('ambient 0');
    const pickers = {
      date: antd.DatePicker,
      range: antd.DatePicker.RangePicker,
      time: antd.TimePicker,
      'time-range': antd.TimePicker.RangePicker,
      datetime: antd.DatePicker,
      'datetime-range': antd.DatePicker.RangePicker
    };

    /** Keeps the button component stable until the owner replaces it. */
    function confirmButton(revision) {
      return function Confirm(props) {
        return h('button', { ...props, 'data-retained-confirm': '' },
          `Confirm ${revision} | ${props.children}`);
      };
    }

    /** Exposes panel inputs separately from the ambient context of mounted content. */
    function Replacement(props) {
      const selection = Array.isArray(props.values) ? props.values[0] : props.value;
      return h('div', {
        'data-retained-replacement': '',
        'data-prefix': props.prefixCls,
        'data-label': props.locale.ok,
        'data-value': selection?.format('YYYY-MM-DDTHH:mm:ss') ?? '-',
        'data-view': props.pickerValue.format('YYYY-MM-DDTHH:mm:ss')
      }, React.useContext(ambient));
    }

    /** Keeps the owner-provided footer paired with its semantic revision. */
    function presentation(revision) {
      const usesContext = profile.change === 'context';
      const components = { button: confirmButton(revision) };
      if (profile.replacement) {
        Object.assign(components, { date: Replacement, time: Replacement, datetime: Replacement });
      }

      return {
        ...visual[revision],
        components,
        prefixCls: usesContext ? (revision ? 'probe-new' : 'probe-old') : undefined,
        locale: usesContext ? { lang: {
          ok: `Apply ${revision}`,
          today: `Today ${revision}`,
          now: `Now ${revision}`,
          monthBeforeYear: revision === 0
        } } : undefined,
        renderExtraFooter: mode => h('div', { 'data-retained-footer': '' },
          `Footer ${revision} | ${mode}`)
      };
    }

    const presentations = [presentation(0), presentation(1)];

    /** Supplies a different callback identity when the owner tightens availability. */
    function availability(restricted) {
      return {
        disabledDate: date => restricted && date.date() % 2 === 0,
        disabledTime: () => ({ disabledHours: () => restricted ? [4, 5, 6, 10] : [] })
      };
    }

    const rules = [availability(false), availability(true)];

    /** Updates controlled picker inputs while keeping the same popup instance. */
    function App() {
      const [open, setOpen] = React.useState(false);
      const [changed, setChanged] = React.useState(false);
      const changesVisuals = ['semantics', 'context'].includes(profile.change);
      const clearsSelection = changed && profile.change === 'selection';
      const range = profile.kind.endsWith('range');
      const selection = clearsSelection ? null : initial;
      const panelView = clearsSelection ? revised : initial;
      const currentRules = rules[changed && profile.change === 'rules' ? 1 : 0];
      const presenter = presentations[changed && changesVisuals ? 1 : 0];
      const showTime = profile.kind.startsWith('datetime')
        ? { disabledTime: currentRules.disabledTime } : undefined;
      const picker = h(pickers[profile.kind], {
        ...presenter,
        ...currentRules,
        open,
        needConfirm: true,
        showNow: true,
        showTime,
        value: range ? [selection, selection?.add(1, 'day') ?? null] : selection,
        pickerValue: range ? [panelView, panelView.add(1, 'day')] : panelView,
        ...(profile.change === 'picker' ? { picker: changed ? 'month' : 'date' } : {})
      });

      const direction = changed && profile.change === 'direction' ? 'rtl' : 'ltr';
      return h(React.Fragment, null,
        h('button', {
          id: 'retained-open', onClick: () => ReactDOM.flushSync(() => setOpen(true))
        }, 'Open'),
        h('button', {
          id: 'retained-close', onClick: () => ReactDOM.flushSync(() => setOpen(false))
        }, 'Close'),
        h('button', {
          id: 'retained-update', onClick: () => ReactDOM.flushSync(() => setChanged(true))
        }, 'Update'),
        h(antd.ConfigProvider, { theme, direction },
          h(ambient.Provider, { value: changed ? 'ambient 1' : 'ambient 0' }, picker)));
    }

    const root = ReactDOM.createRoot(document.querySelector('#mount'));
    ReactDOM.flushSync(() => root.render(h(App)));
    return antd.version;
  }, { profile, value: pickerRetainedValue, view: pickerRetainedView, visual });
  assert.equal(version, antDesignReactReference.version);
}

/** Runs one profile in a clean page and rejects any browser diagnostics. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: pickerRetainedViewport, locale, timezoneId: timeZone });
  page.setDefaultTimeout(8_000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });
  try {
    await page.clock.setFixedTime(pickerRetainedClock);
    await mountPicker(page, scripts, profile);
    const frames = await measureRetainedPickerRender(page);
    assert.deepEqual(diagnostics, [], profile.id);
    return { id: profile.id, frames };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const runs = [];
  for (let iteration = 0; iteration < 2; iteration++) {
    const cases = [];
    for (const profile of pickerRetainedRenderCases) {
      cases.push(await capture(browser, scripts, profile));
    }
    runs.push(cases);
  }

  assert.deepEqual(runs[0], runs[1]);
  const reference = {
    ...antDesignReactReference,
    rcPicker: '1.12.2',
    viewport: pickerRetainedViewport,
    time: pickerRetainedClock,
    browser: browser.version(),
    repeat: runs.length
  };
  const header = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const cases = runs[0].map(sample => '    ' + JSON.stringify(sample)).join(',\n');
  writeFileSync(output, `{\n  "reference": ${header},\n  "cases": [\n${cases}\n  ]\n}\n`);
}
finally {
  await browser.close();
}
