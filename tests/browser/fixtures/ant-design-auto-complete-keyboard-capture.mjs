// Records key dispatch and selection through synchronous owner updates in the pinned React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { autoCompleteKeyboardOptions, autoCompleteKeyboardProfiles, observeAutoCompleteKeyboard, settleBackfillFrames }
  from '../auto-complete/auto-complete-keyboard-driver.ts';

const { version, revision, archives } = antDesignReactReference;
const viewport = { width: 960, height: 640 };
const locale = 'en-US';
const timezoneId = 'UTC';
const editors = ['default', 'component'];
const defaultOpenNote = 'Note: `defaultOpen` makes Select open without focus which means it will not close by click outside. You can set `autoFocus` if needed.';

/** Mounts the public React API with the same options, physical keys, and owner reactions as Svelte. */
async function mountReact(page, scripts, profile, editor) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actualVersion = await page.evaluate(({ profile, editor, optionSets }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const events = [];
    window.takeAutoCompleteKeyboardEvents = () => events.splice(0);

    /** Captures listener revisions and applies the owner update before the key reaches the root. */
    function Fixture() {
      const [ownerRevision, setRevision] = useState(0);
      const [mounted, setMounted] = useState(true);
      const [owner, setOwner] = useState({});
      const preset = ownerRevision && profile.ownerAction === 'replace' ? 'replacement' : profile.options ?? 'standard';
      const options = optionSets[owner.options ?? preset];
      // The source's absolute replacement editor needs a line box when it has a value.
      const styles = editor === 'component' && profile.defaultValue !== undefined
        ? { content: { minHeight: '1lh' } } : undefined;
      const disabled = owner.disabled ?? profile.initiallyDisabled;
      window.updateAutoCompleteKeyboardOwner = update => {
        ReactDOM.flushSync(() => setOwner(current => ({ ...current, ...update })));
      };

      /** Applies the component's public hook during the native keydown. */
      function onInputKeyDown(event) {
        events.push(['input', ownerRevision, event.key, event.repeat, event.defaultPrevented]);
        const action = profile.ownerAction;
        const trigger = action === 'remove' ? 'Enter' : 'ArrowDown';
        if (!action || event.key !== trigger || ownerRevision) {
          return;
        }

        ReactDOM.flushSync(() => {
          setRevision(1);
          if (action === 'open' || action === 'close') {
            setOwner(current => ({ ...current, open: action === 'open' }));
          }
          if (action === 'remove') setMounted(false);
        });
      }

      return h(antd.ConfigProvider, {
        theme: { token: { motion: false } },
        componentDisabled: profile.disableThroughProvider ? disabled : undefined
      },
        mounted && h(antd.AutoComplete, {
          id: 'keyboard-editor',
          'aria-label': 'Suggestions',
          style: { width: 240 },
          styles,
          options,
          open: owner.open ?? profile.controlledOpen,
          defaultOpen: profile.defaultOpen,
          disabled: profile.disableThroughProvider ? undefined : disabled,
          backfill: owner.backfill ?? true,
          defaultActiveFirstOption: profile.firstActive,
          defaultValue: profile.defaultValue,
          value: owner.value ?? profile.value,
          allowClear: profile.allowClear ? { label: 'Clear' } : undefined,
          virtual: false,
          components: editor === 'component' ? { input: 'input' } : undefined,
          onInputKeyDown,
          onKeyDown: event => events.push(['down', ownerRevision, event.key, event.repeat, event.defaultPrevented]),
          onKeyUp: event => events.push(['up', ownerRevision, event.key, event.repeat]),
          onActive: value => events.push(['active', ownerRevision, value]),
          onChange: value => events.push(['change', ownerRevision, value ?? null]),
          onSelect: value => events.push(['select', ownerRevision, value]),
          onOpenChange: value => events.push(['open', ownerRevision, value]),
          onBlur: () => events.push(['blur', ownerRevision]),
          onClear: () => events.push(['clear', ownerRevision]),
          showSearch: { onSearch: value => events.push(['search', ownerRevision, value]) }
        }),
        h('button', { id: 'keyboard-outside', type: 'button' }, 'Outside'));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, editor, optionSets: autoCompleteKeyboardOptions });
  assert.equal(actualVersion, version);
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH
});

try {
  const records = [];
  for (const profile of autoCompleteKeyboardProfiles) {
    const traces = [];
    for (const editor of editors) {
      const page = await browser.newPage({ viewport, locale, timezoneId });
      const diagnostics = [];
      page.on('pageerror', error => diagnostics.push(error.message));
      page.on('console', message => {
        if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
      });

      await mountReact(page, scripts, profile, editor);
      const frames = await observeAutoCompleteKeyboard(page, profile);
      const expectedDiagnostics = profile.defaultOpen ? [defaultOpenNote] : [];
      assert.deepEqual(diagnostics, expectedDiagnostics, `${profile.id} / ${editor}`);
      await page.close();
      traces.push(frames);
    }

    const [standard, replacement] = traces;
    if (profile.recordKeyEvents === false) {
      assert.deepEqual(settleBackfillFrames(replacement), settleBackfillFrames(standard), profile.id);
    }
    else {
      assert.deepEqual(replacement, standard, profile.id);
    }
    const key = JSON.stringify(profile.id);
    const lines = standard.map(frame => '      ' + JSON.stringify(frame));
    records.push(`    ${key}: [\n${lines.join(',\n')}\n    ]`);
  }

  const reference = {
    version, revision, rcSelect: '1.10.1', bundleSha256: archives.at(-1).scriptSha256,
    browser: browser.version(), viewport, locale, timezoneId, editors
  };
  const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
  writeFileSync(output, `{\n  "reference": ${metadata},\n  "samples": {\n${records.join(',\n')}\n  }\n}\n`);
}
finally {
  await browser.close();
}
