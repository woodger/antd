// Records one Table selection action across synchronous updates to the owner's callbacks.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 960, height: 720 };
const profiles = [
  { id: 'checkbox-click', replaceOn: 'click', steps: ['a', 'b'] },
  { id: 'checkbox-data', replaceOn: 'click', replaceData: true, steps: ['a', 'd'] },
  { id: 'checkbox-disable', replaceOn: 'click', disableFirst: true, steps: ['a', 'b'] },
  { id: 'checkbox-select', replaceOn: 'select', steps: ['a:Space', 'b'] },
  { id: 'checkbox-change', replaceOn: 'change', steps: ['a', 'b'] },
  { id: 'checkbox-reject', replaceOn: 'select', reject: true, steps: ['a', 'b'] },
  { id: 'checkbox-unmount', replaceOn: 'change', unmount: true, sync: true, steps: ['a'] },
  { id: 'radio-click', radio: true, replaceOn: 'click', steps: ['a', 'b'] },
  { id: 'radio-disable', radio: true, replaceOn: 'click', disableFirst: true, steps: ['a', 'b'] },
  { id: 'radio-select', radio: true, replaceOn: 'select', steps: ['a:Space', 'b'] },
  { id: 'title-click', replaceOn: 'click', steps: ['page', 'a'] },
  { id: 'title-data', replaceOn: 'click', replaceData: true, steps: ['page', 'd'] },
  { id: 'title-change', replaceOn: 'change', steps: ['page:Space', 'a'] },
  { id: 'shift-change', replaceOn: 'multiple', steps: ['a', 'c:Shift', 'b'] }
];

/** Mounts the published Table with distinct callbacks for each owner render. */
async function mountTable(page, profile) {
  await page.evaluate(profile => {
    const { React, ReactDOM, antd } = window;
    const create = React.createElement;
    const events = document.getElementById('events');
    const records = ['a', 'b', 'c'].map(key => ({ key, name: key.toUpperCase() }));
    const replacement = [{ key: 'a', name: 'New A' }, { key: 'd', name: 'D' }];
    const columns = [{ key: 'name', dataIndex: 'name', title: 'Name' }];

    /** Replaces or unmounts the table from the callback selected by the profile. */
    function Owner() {
      const [owner, setOwner] = React.useState('initial');
      const [keys, setKeys] = React.useState([]);
      const [mounted, setMounted] = React.useState(true);

      /** Writes the trace immediately, including callbacks that run during removal. */
      function record(stage, ...args) {
        const line = [owner, stage, ...args].join(' ');
        events.textContent += line + '\n';
      }

      /** The next rendered owner has its own selection and input listeners. */
      function replace(stage) {
        if (owner !== 'initial' || stage !== profile.replaceOn) return;

        /** Applies optional unmounting in the same owner update. */
        function update() {
          setOwner('updated');
          if (profile.unmount) setMounted(false);
        }

        if (profile.sync) ReactDOM.flushSync(update);
        else update();
      }

      /** Builds the callbacks of the real row or header control. */
      function control(key) {
        return {
          'aria-label': `Choose ${key}`,
          disabled: profile.disableFirst && owner === 'updated' && key === 'a',
          onClick(event) {
            record('click', key, event.currentTarget.checked);
            replace('click');
          },
          onChange(event) {
            record('control change', key, event.target.checked);
          }
        };
      }

      if (!mounted) return null;

      /** Distinguishes records with a shared key and records gaps from removed rows. */
      function describe(rows) {
        return rows.map(row => row === undefined ? '<missing>' : `${row.key}=${row.name}`)
          .join(',') || '-';
      }

      const rowSelection = {
        type: profile.radio ? 'radio' : 'checkbox',
        selectedRowKeys: keys,
        getCheckboxProps: row => control(row.key),
        getTitleCheckboxProps: () => control('page'),
        onSelect(row, checked, rows, event) {
          record('select', `${row.key}=${row.name}`, checked, describe(rows), event.type);
          replace('select');
        },
        onChange(next, rows, { type }) {
          record('selection change', type, next.join(',') || '-', describe(rows));
          if (!profile.reject) setKeys(next);
          replace(type === 'multiple' ? 'multiple' : 'change');
        }
      };

      const dataSource = profile.replaceData && owner === 'updated' ? replacement : records;
      return create(antd.ConfigProvider, { theme: { token: { motion: false } } },
        create(antd.Table, { dataSource, columns, pagination: false, rowSelection }));
    }

    const root = ReactDOM.createRoot(document.getElementById('root'));
    ReactDOM.flushSync(() => root.render(create(Owner)));
  }, profile);
}

/** Performs each activation and reads both the DOM selection and callback trace. */
async function observe(page, profile) {
  await mountTable(page, profile);
  const frames = [];
  for (const step of profile.steps) {
    const [key, action] = step.split(':');
    const role = profile.radio ? 'radio' : 'checkbox';
    const control = page.getByRole(role, { name: `Choose ${key}`, exact: true });
    if (action === 'Space') {
      await control.press('Space');
    }
    else {
      await control.click(action === 'Shift' ? { modifiers: ['Shift'] } : {});
    }

    const state = await page.evaluate(() => ({
      mounted: Boolean(document.querySelector('#root table')),
      checked: [...document.querySelectorAll('tbody input:checked')]
        .map(input => input.getAttribute('aria-label').slice('Choose '.length)),
      disabled: [...document.querySelectorAll('tbody input:disabled')]
        .map(input => input.getAttribute('aria-label').slice('Choose '.length)),
      events: document.getElementById('events').textContent.trim().split('\n').filter(Boolean)
    }));
    frames.push({ step, ...state });
  }
  return { profile, frames };
}

/** Uses a fresh browser document and the verified official scripts for each profile. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
    });
    try {
      await page.setContent('<div id="root"></div><pre id="events"></pre>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      cases.push(await observe(page, profile));
      assert.deepEqual(errors, [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const { version, revision, archives, locale, timeZone } = antDesignReactReference;
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = {
    version, revision, archiveSha256: archives[2].sha256, locale, timeZone, viewport, repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
