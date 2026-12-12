// Measures native blur, public callbacks and Form validation from the pinned Ant Design build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { choiceDisabledFocusProfiles, observeChoiceDisabledFocus }
  from '../popup/choice-disabled-focus-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 960, height: 640 };
const defaultOpenNote = 'Note: `defaultOpen` makes Select open without focus which means it will not close by click outside. You can set `autoFocus` if needed.';

/** Mounts the choice control under the same owner settings as the Svelte fixture. */
function mountChoice(profile) {
  const { React, ReactDOM, antd } = window;
  const { createElement: h, useState } = React;
  const options = [{ value: 'alpha', label: 'Alpha' }];
  const treeData = [{ value: 'alpha', title: 'Alpha' }];
  const events = [];
  const rule = { validator: () => {
    events.push(['validate']);
    return Promise.resolve();
  } };
  const initialValues = { choice: 'alpha', path: ['alpha'] };
  const name = profile.family === 'Cascader' ? 'path' : 'choice';
  window.takeChoiceDisabledEvents = () => events.splice(0);

  /** Changes disabled without moving focus or replacing the editor. */
  function Owner() {
    const [disabled, setDisabled] = useState(false);
    window.setChoiceDisabled = next => ReactDOM.flushSync(() => setDisabled(next));
    const editor = h(antd[profile.family], {
      id: 'disable-focus-editor',
      disabled: profile.provider ? undefined : disabled,
      open: profile.controlled ? true : undefined,
      defaultOpen: !profile.controlled,
      ...(profile.family === 'TreeSelect' ? { treeData } : { options }),
      ...(profile.form || profile.tags ? {} : { value: initialValues[name] }),
      ...(profile.tags ? { mode: 'tags' } : {}),
      ...(profile.editor === 'component' ? { components: { input: 'input' } } : {}),
      style: { width: 240 },
      styles: profile.editor ? { content: { minHeight: '1lh' } } : undefined,
      showSearch: { onSearch: value => events.push(['search', value]) },
      onFocus: () => events.push(['focus']),
      onBlur: () => events.push(['blur']),
      onOpenChange: open => events.push(['open', open]),
      onChange: value => events.push(['change', value])
    }, profile.editor === 'children' ? h('input') : undefined);
    return h(antd.ConfigProvider, {
      theme: { token: { motion: false } }, componentDisabled: profile.provider ? disabled : undefined
    }, profile.form
      ? h(antd.Form, { initialValues }, h(antd.Form.Item, { name, validateTrigger: 'onBlur', rules: [rule] }, editor))
      : editor,
    h('button', { id: 'disable-focus-outside', type: 'button' }, 'Outside'));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.getElementById('root')).render(h(Owner)));
  return antd.version;
}

/** Records each profile in a new document and checks React diagnostics. */
async function capture(browser, scripts) {
  const cases = {};
  for (const profile of choiceDisabledFocusProfiles) {
    const { locale, timeZone: timezoneId } = antDesignReactReference;
    const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'reduce' });
    page.setDefaultTimeout(10000);
    const diagnostics = [];
    page.on('pageerror', error => diagnostics.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
    });
    try {
      await page.setContent('<div id="root"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(mountChoice, profile), antDesignReactReference.version);
      cases[profile.id] = await observeChoiceDisabledFocus(page, profile);
      const warnsWithoutFocus = !profile.controlled
        && (profile.family === 'Select' || profile.family === 'AutoComplete');
      assert.deepEqual(diagnostics, warnsWithoutFocus ? [defaultOpenNote] : [], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return cases;
}

const output = process.argv[2];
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
