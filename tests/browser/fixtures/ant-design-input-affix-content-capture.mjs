// Compares authored editor and picker affixes with the published Ant Design bundle.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { observeAffixes } from '../input/input-affix-content-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

/** Mounts one family using the official components and their documented render props. */
function renderAffixes(target, group) {
  const { React, ReactDOM, antd, dayjs } = window;
  const h = React.createElement;
  const { ConfigProvider, Input, Mentions, DatePicker, TimePicker } = antd;
  const start = dayjs('2026-10-11T09:05:00');
  const end = dayjs('2026-10-14T14:10:00');
  const dates = [start, end];
  const theme = { token: { motion: false } };

  /** Keeps the controls mounted while their owner replaces the composed slots. */
  function Fixture() {
    const [revision, setRevision] = React.useState(0);
    const [events, setEvents] = React.useState([]);

    /** Targets the author's content without serializing framework markup. */
    function adorn(label) {
      const marker = h('strong', {
        key: label, 'data-affix-fragment': '', style: { display: 'inline-block', lineHeight: 1 }
      }, 'mark');
      return [`${label} ${revision}: `, [false, [0, ' ', marker], null]];
    }

    /** Records only changes in the public callback trace. */
    function record(event) {
      setEvents(entries => [...entries, event]);
    }

    /** Identifies each public control independently of its root markup. */
    function control(name, component, props) {
      return h('section', { 'data-affix-case': name }, h(component, props));
    }

    const prefix = adorn('Prefix');
    const suffix = adorn('Suffix');
    const allowClear = { clearIcon: adorn('Clear') };
    const editors = () => [
      control('input', Input, {
        defaultValue: 'Input draft', prefix, suffix, allowClear,
        onClear: () => record('input:clear')
      }),
      control('textarea', Input.TextArea, {
        defaultValue: 'Area draft', allowClear, onClear: () => record('area:clear')
      }),
      control('mentions', Mentions, {
        defaultValue: 'Mention draft', onClear: () => record('mentions:clear')
      }),
      control('password', Input.Password, {
        defaultValue: 'Password draft', prefix, suffix,
        iconRender: visible => adorn(visible ? 'Hide' : 'Show'),
        visibilityToggle: { onVisibleChange: visible => record(`password:${visible}`) }
      }),
      control('search', Input.Search, {
        defaultValue: 'Search draft', prefix,
        onSearch: (value, _event, info) => record(`search:${info?.source}:${value}`)
      }),
      control('search-button', Input.Search, {
        defaultValue: 'Button draft', enterButton: adorn('Submit'),
        onSearch: (value, _event, info) => record(`search-button:${info?.source}:${value}`)
      })
    ];
    const pickers = () => [
      control('date', DatePicker, {
        defaultValue: start, prefix, suffixIcon: suffix, allowClear,
        prevIcon: adorn('Previous month'), nextIcon: adorn('Next month'),
        superPrevIcon: adorn('Previous year'), superNextIcon: adorn('Next year'),
        onChange: value => record(`date:${value?.format('YYYY-MM-DD')}`)
      }),
      control('range', DatePicker.RangePicker, {
        defaultValue: dates, prefix, suffixIcon: suffix, allowClear,
        separator: adorn('Local separator'), open: false,
        onClear: () => record('range:clear')
      }),
      control('time', TimePicker, {
        defaultValue: start, format: 'HH:mm', prefix, open: false,
        onClear: () => record('time:clear')
      }),
      control('time-range', TimePicker.RangePicker, {
        defaultValue: dates, format: 'HH:mm', prefix, open: false,
        onClear: () => record('time-range:clear')
      }),
      control('multiple', DatePicker, {
        defaultValue: dates, multiple: true, removeIcon: adorn('Remove'), open: false,
        onChange: values => record(`multiple:${values.map(value => value.format('YYYY-MM-DD')).join(',')}`)
      })
    ];

    return h(ConfigProvider, {
      theme,
      inputSearch: { searchIcon: adorn('Search') },
      mentions: { allowClear: { clearIcon: adorn('Mention clear') } },
      timePicker: { suffixIcon: adorn('Clock'), allowClear: { clearIcon: adorn('Time clear') } },
      rangePicker: { separator: adorn('Provider separator') }
    },
    h('main', { 'data-affix-fixture': group },
      h('button', { type: 'button', 'data-revise-affixes': '', onClick: () => setRevision(1) },
        'Revise affixes'),
      ...(group === 'editors' ? editors() : pickers()),
      h('output', { 'data-affix-events': '' }, events.join('|'))));
  }

  const root = ReactDOM.createRoot(target);
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return root;
}

const { version, revision } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const samples = {};

  // Use a fresh page for each group so editor state cannot cross groups.
  async function recordGroup(group) {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 }, locale: 'en-US', timezoneId: 'UTC' });
    try {
      page.setDefaultTimeout(8000);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await page.setContent('<!doctype html><html lang="en"><body><div id="root"></div></body></html>');
      for (const content of scripts) {
        await page.addScriptTag({ content });
      }
      assert.equal(await page.evaluate(() => window.antd.version), version);
      await page.locator('#root').evaluateHandle(renderAffixes, group);
      samples[group] = await observeAffixes(page, group);
      assert.deepEqual(errors, []);
    }
    finally {
      await page.close();
    }
  }

  for (const group of ['editors', 'pickers']) {
    await recordGroup(group);
  }
  writeFileSync(process.argv[2], JSON.stringify({ version, revision, samples }, null, 2) + '\n');
  console.log('Measured nested affixes, editor selection, and public picker and input actions.');
}
finally {
  await browser.close();
}
