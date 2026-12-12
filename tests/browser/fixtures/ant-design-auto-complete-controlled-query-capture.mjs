// Records suggestions and callbacks when the owner controls an AutoComplete value.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  actOnControlledQuery, controlledQueryOptions, controlledQueryProfiles, readControlledQuery,
  replacementQueryOptions
} from '../auto-complete/auto-complete-controlled-query-driver.ts';

const viewport = { width: 980, height: 640 };

/** Mounts the stock component with a controlled editor and independent owner controls. */
function mount({ profile, initialOptions, replacements }) {
  const { createElement: h, forwardRef, useState } = React;
  const { AutoComplete, ConfigProvider } = antd;
  const events = [];
  const output = document.getElementById('controlled-query-events');

  /** Gives the intrinsic textarea a measurable box in the React selector. */
  function Editor(props, ref) {
    return h('textarea', { ...props, ref, style: { ...props.style, width: 245, height: 38 } });
  }

  const Textarea = forwardRef(Editor);
  const children = profile === 'child'
    ? h('textarea', { style: { width: 245, height: 38 } }) : undefined;

  /** Writes public events without making the React owner re-render on rejection. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  const search = { filterOption: true, onSearch: next => record('search', next) };

  /** Owns the accepted text, option collection, and inherited query separately. */
  function Fixture() {
    const [value, setValue] = useState(profile === 'hidden' ? 'unknown' : 'al');
    const [options, setOptions] = useState(initialOptions);
    const [query, setQuery] = useState(profile === 'provider' ? 'be' : undefined);
    const select = profile === 'provider'
      ? { showSearch: { ...search, searchValue: query } } : undefined;

    /** Leaves the old value in place unless the profile accepts a transformed value. */
    function change(next, option) {
      record('change', next ?? null, option?.label ?? null);
      if (profile === 'transform') setValue('cedar');
    }

    const props = {
      id: 'controlled-query-editor', value, options, transitionName: '', virtual: false,
      open: profile === 'hidden' ? true : undefined,
      showAction: profile === 'hidden' ? undefined : ['focus'],
      allowClear: profile === 'clear' ? { label: 'Clear query' } : false,
      style: { width: 260 },
      components: profile === 'replace' ? { input: Textarea } : undefined,
      showSearch: profile === 'provider' ? undefined : search,
      onChange: change,
      onSelect: (next, option) => record('select', next, option.label ?? null),
      onClear: () => record('clear'),
      onOpenChange: open => record('open', open)
    };

    return h(React.Fragment, null,
      h(ConfigProvider, { select, theme: { token: { motion: false } } },
        h(AutoComplete, props, children)),
      h('button', { 'data-query-command': 'replace', onClick: () => setOptions(replacements) }),
      h('button', { 'data-query-command': 'accept', onClick: () => setValue('cedar') }),
      h('button', { 'data-query-command': 'provider-al', onClick: () => setQuery('al') }),
      h('button', { 'data-query-command': 'release', onClick: () => setQuery(undefined) })
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Captures each transition after the portal and the combobox query effect have settled. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const cases = {};
  for (const [profile, steps] of Object.entries(controlledQueryProfiles)) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent(`<!doctype html><div id="root"></div>
        <output id="controlled-query-events">[]</output>`);
      for (const script of scripts) await page.addScriptTag({ content: script });
      const actual = await page.evaluate(mount, {
        profile, initialOptions: controlledQueryOptions, replacements: replacementQueryOptions
      });
      assert.equal(actual, version);

      const frames = [];
      for (const step of steps) {
        await actOnControlledQuery(page, step);
        await page.evaluate(async () => {
          for (let frame = 0; frame < 5; frame++) await new Promise(requestAnimationFrame);
        });
        frames.push({ step, ...await readControlledQuery(page) });
      }
      assert.deepEqual(errors, [], profile);
      cases[profile] = frames;
    }
    catch (error) {
      throw new Error(`Could not capture ${profile}`, { cause: error });
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const [output] = process.argv.slice(2);
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
