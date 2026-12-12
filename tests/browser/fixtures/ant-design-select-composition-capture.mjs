// Records IME queries from unmodified Ant Design Select and TreeSelect.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  actOnComposition, compositionEditor, compositionOptions, compositionProfiles, readComposition
} from '../select/select-composition-driver.ts';

/** Mounts the specified choice control and query owner. */
function mountControl({ profile, options }) {
  const h = React.createElement;

  /** Keeps callbacks and controlled query observable outside the selector. */
  function Owner() {
    const [query, setQuery] = React.useState(profile.initialQuery ?? '');
    const [events, setEvents] = React.useState([]);
    const showSearch = {
      ...(profile.tree ? { treeNodeFilterProp: 'title' } : { optionFilterProp: 'label' }),
      ...(profile.controlled ? { searchValue: query } : {}),
      onSearch(next) {
        setEvents(previous => [...previous, ['search', next]]);
        if (profile.controlled && (next !== '' || profile.initialQuery === undefined)) setQuery(next);
      }
    };
    const control = profile.tree ? antd.TreeSelect : antd.Select;
    const dataProps = profile.tree
      ? { treeData: options.map(({ value, label }) => ({ value, title: label })) }
      : { options, mode: profile.mode, components: profile.textarea ? { input: 'textarea' } : undefined };
    return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
      h(control, {
        ...dataProps,
        'aria-label': 'Composition editor', defaultValue: profile.selected, virtual: false, showSearch,
        onOpenChange(open) { setEvents(previous => [...previous, ['open', open]]); },
        onChange(value) { setEvents(previous => [...previous, ['change', value]]); }
      }),
      h('output', { id: 'select-composition-events' }, JSON.stringify(events)));
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
}

/** Runs each event sequence in a fresh browser document. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error' || message.type() === 'warning') errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(() => antd.version), version);
    await page.evaluate(mountControl, { profile, options: compositionOptions });
    await compositionEditor(page).focus();

    const frames = [];
    for (const action of profile.actions) {
      await actOnComposition(page, action);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      frames.push({ action, ...await readComposition(page, profile.tree) });
    }
    assert.deepEqual(errors, [], profile.id);
    return frames;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('../../reference/ant-design-select-composition-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });

try {
  const cases = {};
  for (const profile of compositionProfiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample, profile.id);
    cases[profile.id] = sample;
  }
  const reference = { ...antDesignReactReference, repeat: 2 };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  const profiles = Object.entries(cases).map(([id, frames]) =>
    `    "${id}": [\n${frames.map(frame => `      ${JSON.stringify(frame)}`).join(',\n')}\n    ]`);
  writeFileSync(output, `{\n  "reference": ${metadata},\n  "cases": {\n${profiles.join(',\n')}\n  }\n}\n`);
}
finally {
  await browser.close();
}
