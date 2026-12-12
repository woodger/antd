// Records keyboard activation and unsuccessful confirmation in the published option list.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const profiles = [
  { id: 'single-first-active', first: true, steps: ['ArrowUp', 'ArrowDown', 'Enter'] },
  { id: 'single-neutral', steps: ['ArrowUp', 'ArrowDown', 'ArrowUp', 'Enter'] },
  { id: 'single-search', steps: ['search', 'ArrowUp', 'ArrowDown'] },
  { id: 'single-updated', steps: ['ArrowUp', 'reorder', 'drop', 'ArrowUp'] },
  { id: 'single-neutral-confirm', retain: true, steps: ['Enter'] },
  { id: 'single-disabled-confirm', steps: ['ArrowDown', 'disable', 'Enter'] },
  { id: 'single-empty-confirm', retain: true, empty: true, steps: ['Enter'] },
  { id: 'single-search-confirm', retain: true, steps: ['no-match', 'Enter'] },
  { id: 'multiple-neutral', mode: 'multiple', steps: ['Enter', 'ArrowUp', 'Enter'] },
  { id: 'tags-neutral', mode: 'tags', steps: ['ArrowUp', 'Enter'] },
  { id: 'autocomplete-neutral', mode: 'auto', steps: ['ArrowUp', 'ArrowUp', 'Enter'] },
  { id: 'autocomplete-replacement', mode: 'auto', custom: true,
    steps: ['ArrowUp', 'ArrowDown', 'Enter'] }
];

/** Mounts a grouped list with both an available last row and a disabled neighbor. */
function render(page, profile) {
  return page.evaluate(profile => {
    const { antd, React, ReactDOM } = window;
    const element = React.createElement;
    const root = ReactDOM.createRoot(document.getElementById('probe'));
    const trace = window.selectActiveTrace = [];
    const first = { value: 'amber-1', label: 'amber-1' };
    const second = { value: 'amber-2', label: 'amber-2' };
    const group = { label: 'Amber group', options: [first, second] };
    const blue = { value: 'blue-1', label: 'blue-1' };
    const third = { value: 'amber-3', label: 'amber-3', disabled: profile.mode !== 'tags' };
    const last = { value: 'amber-4', label: 'amber-4' };
    const initial = [group, blue, third, last];

    /** Exposes the same in-place option updates while keeping the editor mounted. */
    function App() {
      const [options, setOptions] = React.useState(profile.empty ? [] : initial);
      const auto = profile.mode === 'auto';
      const control = element(auto ? antd.AutoComplete : antd.Select, {
        id: 'select-active-input', options, mode: auto ? undefined : profile.mode,
        autoFocus: true, defaultOpen: true, defaultActiveFirstOption: profile.first === true,
        virtual: false,
        defaultValue: profile.retain ? 'outside' : undefined,
        showSearch: { onSearch: value => trace.push(['search', value]) },
        backfill: auto || undefined, components: profile.custom ? { input: 'input' } : undefined,
        onActive: value => trace.push(['active', value]),
        onChange: value => trace.push(['change', value]),
        onSelect: value => trace.push(['select', value]),
        onOpenChange: value => trace.push(['open', value]), style: { width: 260 }
      });

      return element(antd.ConfigProvider, { theme: { token: { motion: false } } }, control,
        element('button', { id: 'reorder-keys', onClick: () => setOptions([group, last, third, blue]) },
          'Reorder options'),
        element('button', { id: 'drop-keys', onClick: () => setOptions(options.slice(0, -1)) },
          'Drop option'),
        element('button', { id: 'disable-key', onClick: () => setOptions([
          { ...group, options: [{ ...first, disabled: true }, second] }, ...options.slice(1)
        ]) }, 'Disable first option'));
    }

    ReactDOM.flushSync(() => root.render(element(App)));
  }, profile);
}

/** Captures the highlighted row, editor draft, focus, and callback order after one action. */
async function read(page, step) {
  return page.evaluate(async step => {
    for (let frame = 0; frame < 4; frame++) await new Promise(requestAnimationFrame);
    const editor = document.getElementById('select-active-input');
    const open = editor.getAttribute('aria-expanded') === 'true';
    const active = open ? document.querySelector('.ant-select-item-option-active') : undefined;
    const text = active?.textContent?.trim() || null;
    const events = window.selectActiveTrace.splice(0);

    return { step, open, text, input: editor.value, focused: editor.matches(':focus'), events };
  }, step);
}

/** Uses native keyboard events and model updates that leave the editor focused. */
async function observe(page, profile) {
  await render(page, profile);
  const editor = page.locator('#select-active-input');
  await editor.focus();
  await page.locator('.ant-select-dropdown').waitFor({ state: 'visible' });
  const frames = [await read(page, 'initial')];
  const mutations = { reorder: '#reorder-keys', drop: '#drop-keys', disable: '#disable-key' };
  for (const step of profile.steps) {
    if (step === 'search') await editor.fill('amber');
    else if (step === 'no-match') await editor.fill('missing');
    else if (mutations[step]) await page.locator(mutations[step]).dispatchEvent('click');
    else await editor.press(step);

    frames.push(await read(page, step));
  }

  if (profile.retain) {
    const selection = page.locator('.ant-select-content');
    assert.equal((await selection.textContent())?.trim(), 'outside');
  }
  return frames;
}

/** Runs each case from a fresh document and fails on unexpected browser diagnostics. */
async function capture(browser, scripts) {
  const { version, locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = [];
  for (const profile of profiles) {
    const page = await browser.newPage({ locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'warning' || message.type() === 'error') errors.push(message.text());
    });
    try {
      await page.setContent('<!doctype html><div id="probe" style="padding:60px"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => window.antd.version), version);
      cases.push({ profile, frames: await observe(page, profile) });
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
    version, revision, archiveSha256: archives[2].sha256, locale, timeZone, repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
