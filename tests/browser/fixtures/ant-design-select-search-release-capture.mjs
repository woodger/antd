// Captures query ownership handoff using the published Ant Design React browser build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  actOnSearchRelease, readSearchRelease, searchReleaseOptions, searchReleaseProfiles,
  styledSearchReleaseOptions
} from '../select/select-search-release-driver.ts';

const viewport = { width: 980, height: 640 };

/** Mounts the published selector with separate owner and editor actions. */
function mount({ profile, options, settings }) {
  const { createElement: h, forwardRef, useState } = React;
  const { ConfigProvider, Select } = antd;
  const events = [];
  const output = document.getElementById('search-release-events');

  /** Supplies a measurable custom editor to profiles with inherited search. */
  function editor(props, ref) {
    return h('textarea', { ...props, ref, style: { ...props.style, width: 245, height: 38 } });
  }

  const Textarea = forwardRef(editor);

  /** Records public events independently of changes to the query owner. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Updates search ownership and popup visibility independently of typing. */
  function Fixture() {
    const [query, setQuery] = useState(settings.initialQuery);
    const [open, setOpen] = useState(settings.initialOpen ?? true);
    const [searchMode, setSearchMode] = useState('enabled');

    /** Exercises release from inside the callback while the edit is running. */
    function onSearch(text) {
      record('search', text);
      if (profile === 'synchronous' && query !== undefined) {
        ReactDOM.flushSync(() => setQuery(undefined));
      }
    }

    const { mode, inherited, autoClearSearchValue, acceptOpenChange } = settings;
    const showSearch = searchMode !== 'disabled' && {
      searchValue: query, autoClearSearchValue, onSearch,
      filterOption: searchMode === 'unfiltered' ? false : undefined
    };
    const defaultValue = mode && !settings.withPlaceholder ? ['cedar'] : settings.selected;
    const field = h(Select, {
      id: 'search-release-editor', options, style: { width: 260 }, transitionName: '',
      open: settings.defaultOpen ? undefined : open,
      defaultOpen: settings.defaultOpen, autoFocus: settings.defaultOpen,
      virtual: false, mode, defaultValue,
      notFoundContent: settings.hideEmpty ? null : undefined,
      placeholder: settings.withPlaceholder ? h('strong', null, 'Choose an option') : undefined,
      components: inherited ? { input: Textarea } : undefined,
      showSearch: inherited ? undefined : showSearch,
      onActive: next => record('active', next), onChange: next => record('change', next),
      onBlur: () => record('blur'),
      // Only the accepting parent updates the controlled popup.
      onOpenChange(next) {
        record('open', next);
        if (acceptOpenChange) setOpen(next);
      }
    });

    return h(React.Fragment, null,
      h(ConfigProvider, {
        select: inherited ? { showSearch } : undefined, theme: { token: { motion: false } }
      }, field),
      h('button', { 'data-search-command': 'disable', onClick: () => setSearchMode('disabled') }),
      h('button', { 'data-search-command': 'enable', onClick: () => setSearchMode('enabled') }),
      h('button', { 'data-search-command': 'unfilter', onClick: () => setSearchMode('unfiltered') }),
      h('button', { 'data-search-command': 'hold:al', onClick: () => setQuery('al') }),
      h('button', { 'data-search-command': 'hold:zz', onClick: () => setQuery('zz') }),
      h('button', { 'data-search-command': 'hold:', onClick: () => setQuery('') }),
      h('button', { 'data-search-command': 'release', onClick: () => setQuery(undefined) }),
      h('button', { 'data-search-command': 'close', onClick: () => setOpen(false) }),
      h('button', { 'data-search-command': 'reopen', onClick: () => setOpen(true) })
    );
  }

  const root = ReactDOM.createRoot(document.getElementById('root'));
  ReactDOM.flushSync(() => root.render(h(Fixture)));
  return antd.version;
}

/** Records observable state after each independent owner update or editor action settles. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const cases = {};
  for (const [profile, settings] of Object.entries(searchReleaseProfiles)) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(7500);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await page.setContent(`<!doctype html><div id="root"></div>
        <output id="search-release-events">[]</output>`);
      for (const script of scripts) await page.addScriptTag({ content: script });
      const actual = await page.evaluate(mount, {
        profile, options: settings.selected ? styledSearchReleaseOptions : searchReleaseOptions,
        settings
      });
      assert.equal(actual, version);

      cases[profile] = [];
      for (const step of settings.steps) {
        await actOnSearchRelease(page, step);
        await page.evaluate(async () => {
          for (let frame = 0; frame < 5; frame++) {
            const rendered = new Promise(requestAnimationFrame);
            await rendered;
          }
        });
        cases[profile].push({ step, ...await readSearchRelease(page) });
      }
      assert.deepEqual(errors, [], profile);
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
