// Records public choice editor callbacks from the pinned React release during synchronous owner updates.
import assert from 'node:assert/strict';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { choiceKeyboardOptions, choiceKeyboardProfiles, observeChoiceKeyboardOwner }
  from '../choice-keyboard-owner-driver.ts';

const { version, revision, archives } = antDesignReactReference;
const viewport = { width: 960, height: 640 };
const locale = 'en-US';
const timezoneId = 'UTC';
const editors = ['default', 'replacement'];

/** Uses the official component with ReactDOM.flushSync at the same public input hook as the Svelte fixture. */
async function mountSource(page, scripts, profile, editor) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actualVersion = await page.evaluate(({ profile, editor, initialOptions, replacedOptions }) => {
    const { antd, React, ReactDOM } = window;
    const { createElement: h, useState } = React;
    const events = [];
    window.takeChoiceOwnerEvents = () => events.splice(0);
    window.addEventListener('keydown', event => {
      if (event.key === 'Escape') events.push(['window', event.key, event.defaultPrevented]);
    });
    const tree = profile.family === 'tree-select';
    const complete = profile.family === 'auto-complete';
    const Field = tree ? antd.TreeSelect : complete ? antd.AutoComplete : antd.Select;
    const { settings } = profile;

    /** Captures each handler's revision and applies the owner action from the native input event. */
    function Fixture() {
      const [ownerRevision, setRevision] = useState(0);
      const [mounted, setMounted] = useState(true);
      const [open, setOpen] = useState(settings.open);
      const [selection, setSelection] = useState(['alpha', 'beta']);
      const options = ownerRevision ? replacedOptions : initialOptions;

      /** Changes the committed owner before the key reaches the selector. */
      function onInputKeyDown(event) {
        events.push(['input', ownerRevision, event.key, event.defaultPrevented]);
        if (ownerRevision || event.key !== settings.trigger) {
          return;
        }

        ReactDOM.flushSync(() => {
          setRevision(1);
          if (settings.update === 'open') setOpen(true);
          if (settings.update === 'close' || settings.update === 'disable') setOpen(false);
          if (settings.update === 'remove') setMounted(false);
          if (settings.update === 'selection') setSelection(['alpha']);
        });
      }

      return h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        mounted && h(Field, {
          id: 'choice-keyboard-editor', 'aria-label': 'Choices', open,
          disabled: settings.update === 'disable' && ownerRevision > 0,
          styles: { content: { minHeight: '1lh' } }, style: { width: 260 }, virtual: false,
          value: settings.update === 'selection' ? selection : undefined,
          ...(tree ? { treeData: options, multiple: profile.mode === 'multiple' } : { options }),
          ...(!tree && !complete && profile.mode !== 'single' ? { mode: profile.mode } : {}),
          components: editor === 'replacement' ? { input: 'input' } : undefined,
          onInputKeyDown,
          onKeyDown: event => events.push(['down', ownerRevision, event.key, event.defaultPrevented]),
          onKeyUp: event => events.push(['up', ownerRevision, event.key]),
          onOpenChange: next => events.push(['open', ownerRevision, next]),
          onBlur: () => events.push(['blur', ownerRevision]),
          onActive: tree ? undefined : value => events.push(['active', ownerRevision, value]),
          onChange: (value, data, extra) => {
            const marker = tree ? extra.triggerValue ?? null
              : Array.isArray(data) ? data.map(item => item?.marker ?? null) : data?.marker ?? null;
            events.push(['change', ownerRevision, value ?? null, marker]);
          },
          onSelect: (value, data) => events.push(['select', ownerRevision, value, data?.marker ?? null]),
          onDeselect: (value, data) => events.push(['deselect', ownerRevision, value, data?.marker ?? null]),
          showSearch: { searchValue: settings.search, onSearch: value => events.push(['search', ownerRevision, value]) }
        }),
        h('button', { id: 'choice-keyboard-outside', type: 'button' }, 'Outside'));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, editor, initialOptions: choiceKeyboardOptions(profile, false),
    replacedOptions: choiceKeyboardOptions(profile, true) });
  assert.equal(actualVersion, version);
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});

try {
  const records = [];
  for (const profile of choiceKeyboardProfiles) {
    const traces = [];
    for (const editor of editors) {
      const page = await browser.newPage({ viewport, locale, timezoneId });
      const diagnostics = [];
      page.on('pageerror', error => diagnostics.push(error.message));
      page.on('console', message => {
        if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
      });

      await mountSource(page, scripts, profile, editor);
      const observed = await observeChoiceKeyboardOwner(page, profile);
      assert.deepEqual(diagnostics, [], `${profile.id} / ${editor}`);
      await page.close();
      traces.push(observed);
    }

    const [standard, replacement] = traces;
    assert.deepEqual(replacement, standard, profile.id);
    const lines = standard.map(frame => '      ' + JSON.stringify(frame));
    records.push(`    ${JSON.stringify(profile.id)}: [\n${lines.join(',\n')}\n    ]`);
  }

  const reference = {
    version, revision, rcSelect: '1.10.1', rcTreeSelect: '1.16.1', bundleSha256: archives.at(-1).scriptSha256,
    browser: browser.version(), viewport, locale, timezoneId, editors
  };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  writeFileSync(output, `{\n  "reference": ${metadata},\n  "samples": {\n${records.join(',\n')}\n  }\n}\n`);
}
finally {
  await browser.close();
}
