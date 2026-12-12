// Records how contextual Message and Notification re-resolve a stable container callback.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1100, height: 700 };
const kinds = ['message', 'notification'];
const owners = ['local', 'provider'];

/** Mounts a contextual holder with a getter that reads the DOM without changing identity. */
async function mount(page, scripts, kind, owner) {
  await page.setContent(`<!doctype html><main></main><input id="outside-editor" value="Retain selection">
    <div id="target-one" data-notice-site></div><div id="target-two" data-notice-site></div>
    <div id="fallback" data-notice-site></div>`);
  for (const content of scripts) await page.addScriptTag({ content });

  const version = await page.evaluate(({ kind, owner }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h } = React;
    const closed = [];
    const arity = { local: new Set(), provider: new Set() };
    window.noticeProbe = { closed, arity };

    /** Looks up the currently marked destination in the same way for both holders. */
    function lookup() {
      return document.querySelector('[data-notice-target]');
    }

    /** Records the arguments before resolving the holder's explicit destination. */
    function localContainer(...args) {
      arity.local.add(args.length);
      return lookup();
    }

    /** Provides a fallback for the local getter or the primary lookup for a provider-owned notice. */
    function providerContainer(...args) {
      arity.provider.add(args.length);
      const target = owner === 'local' ? document.getElementById('fallback') : lookup();
      return target ?? document.body;
    }

    const useNotice = kind === 'message' ? antd.message.useMessage : antd.notification.useNotification;
    const options = { duration: 0, stack: false, getContainer: owner === 'local' ? localContainer : undefined };

    /** Publishes commands through the public notice API. */
    function NoticeControls() {
      const [api, holder] = useNotice(options);
      const closeSecond = React.useRef();

      /** Supplies a stable notice key so a command can update or close the same entry. */
      function open(key, name) {
        const value = h('span', { 'data-notice-value': key }, name);
        const content = kind === 'message' ? { content: value } : { title: value };
        const handle = api.open({ ...content, key, onClose: () => closed.push(key) });
        if (key === 'two') closeSecond.current = handle;
      }

      /** Exercises the Message handle and the Notification destroy command. */
      function close() {
        if (kind === 'message') closeSecond.current?.();
        else api.destroy('two');
      }

      return h(React.Fragment, null, holder,
        h('button', { id: 'first', onClick: () => open('one', 'First notice') }, 'First'),
        h('button', { id: 'second', onClick: () => open('two', 'Second notice') }, 'Second'),
        h('button', { id: 'update', onClick: () => open('two', 'Updated notice') }, 'Update'),
        h('button', { id: 'close', onClick: close }, 'Close'));
    }

    ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(
      h(antd.ConfigProvider, { theme: { token: { motion: false } }, getPopupContainer: providerContainer },
        h(NoticeControls))));
    return antd.version;
  }, { kind, owner });
  assert.equal(version, antDesignReactReference.version);
}

/** Reads notice destinations, continuity, and the editor outside the portal. */
async function observe(page) {
  await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  return page.evaluate(() => {
    const { previous, closed } = window.noticeProbe;
    const editor = document.getElementById('outside-editor');
    const entries = [...document.querySelectorAll('[data-notice-value]')].map(node => {
      const parent = node.closest('.ant-message, .ant-notification')?.parentElement;
      return {
        key: node.getAttribute('data-notice-value'),
        name: node.textContent,
        target: parent === document.body ? 'body' : parent?.id ?? null
      };
    }).sort((first, second) => first.key.localeCompare(second.key));
    return {
      entries,
      sameFirst: document.querySelector('[data-notice-value="one"]') === previous,
      focused: document.activeElement === editor,
      selection: [editor.selectionStart, editor.selectionEnd],
      closed
    };
  });
}

/** Changes only DOM attributes and lets the next notice command discover the new node. */
async function capture(browser, scripts, kind, owner) {
  const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text().split('\n')[0]);
  });
  try {
    await mount(page, scripts, kind, owner);
    await page.locator('#first').click();
    await page.getByText('First notice', { exact: true }).waitFor();
    await page.evaluate(() => {
      window.noticeProbe.previous = document.querySelector('[data-notice-value="one"]');
      const editor = document.getElementById('outside-editor');
      editor.focus();
      editor.setSelectionRange(2, 6);
    });
    const initial = await observe(page);

    await page.locator('#target-one').evaluate(node => node.setAttribute('data-notice-target', ''));
    const beforeCommand = await observe(page);
    await page.locator('#second').evaluate(button => button.click());
    await page.getByText('Second notice', { exact: true }).waitFor();
    const opened = await observe(page);

    await page.evaluate(() => {
      window.noticeProbe.previous = document.querySelector('[data-notice-value="one"]');
    });
    await page.locator('#update').evaluate(button => button.click());
    await page.getByText('Updated notice', { exact: true }).waitFor();
    const updated = await observe(page);

    await page.locator('#target-one').evaluate(node => node.removeAttribute('data-notice-target'));
    await page.locator('#target-two').evaluate(node => node.setAttribute('data-notice-target', ''));
    await page.locator('#close').evaluate(button => button.click());
    await page.getByText('Updated notice', { exact: true }).waitFor({ state: 'detached' });
    const destroyed = await observe(page);

    const arity = await page.evaluate(() => ({
      local: [...window.noticeProbe.arity.local], provider: [...window.noticeProbe.arity.provider]
    }));
    return { kind, owner, initial, beforeCommand, opened, updated, destroyed, arity, diagnostics };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const kind of kinds) {
    for (const owner of owners) {
      const observed = await capture(browser, scripts, kind, owner);
      assert.deepEqual(await capture(browser, scripts, kind, owner), observed);
      cases.push(observed);
    }
  }
  const reference = { ...antDesignReactReference, browser: browser.version(), viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
