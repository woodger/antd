// Records the portal icons and their live namespaces from the published Ant Design React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  dialogIconCases, dialogIconProfiles, dialogIconTheme, staticIconTheme, observeDialogIcons
} from '../dialog-icon-prefix-driver.ts';

const viewport = { width: 960, height: 720 };
const staticWarning = 'Warning: [antd: Modal] Static function can not consume context like dynamic theme. Please use \'App\' component instead.';

/** Mounts one live provider and its confirm holder, plus the separate global call path. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme, staticTheme, cases }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useRef, useState } = React;
    const { ConfigProvider, Drawer, Modal } = antd;
    const modalPrefix = profile.id === 'canonical' ? undefined : profile.modal;
    const drawerPrefix = profile.id === 'canonical' ? undefined : profile.drawer;
    const closable = { 'aria-label': 'Dismiss panel' };

    /** Gives each dialog the same explicit body target as the Svelte test. */
    function portal() {
      return document.body;
    }

    /** Keeps the controller holder under the same live nearest provider as the regular dialogs. */
    function Panels({ open, dismiss, holder }) {
      return h(React.Fragment, null,
        h(Drawer, { prefixCls: drawerPrefix, open: open === 'drawer', title: 'Drawer',
          getContainer: portal, closable: { ...closable, placement: 'end' },
          onClose: () => dismiss('drawer') }),
        h(Modal, { prefixCls: modalPrefix, open: open === 'modal', title: 'Modal', footer: null,
          getContainer: portal, closable, onCancel: () => dismiss('modal') }), holder);
    }

    /** Changes context without remounting the controlled dialogs or their holder. */
    function Fixture() {
      const [modal, holder] = Modal.useModal();
      const [namespace, setNamespace] = useState('glyph');
      const [reset, setReset] = useState(false);
      const [open, setOpen] = useState();
      const [actions, setActions] = useState([]);
      const global = useRef();

      /** Records which dialog owned the close request before clearing its open flag. */
      function dismiss(kind) {
        setActions(actions => [...actions, kind]);
        setOpen(undefined);
      }

      /** Opens a controlled surface, a holder confirmation, or a separate static root. */
      function show(kind) {
        setActions([]);
        setNamespace('glyph');
        setReset(false);
        if (kind === 'drawer' || kind === 'modal') {
          setOpen(kind);
          return;
        }

        const options = { title: 'Confirmation', content: 'Body', closable, getContainer: portal,
          onCancel: () => dismiss(kind) };
        if (kind === 'static') {
          ConfigProvider.config({ prefixCls: 'ant', iconPrefixCls: 'global-glyph', theme: staticTheme });
          global.current = Modal.warning(options);
        }
        else {
          modal[kind](modalPrefix === undefined ? options : { ...options, prefixCls: modalPrefix });
        }
      }

      /** Forces the open static root to read the current global settings. */
      function moveGlobalIcons() {
        ConfigProvider.config({ prefixCls: 'ant', iconPrefixCls: 'global-moved', theme: staticTheme });
        global.current?.update({ content: 'Body' });
      }

      return h('main', { 'data-dialog-icons': reset ? 'anticon' : namespace },
        h('input', { id: 'dialog-icon-namespace', 'aria-label': 'Dialog icon prefix',
          value: namespace, onInput: event => setNamespace(event.currentTarget.value),
          onChange: () => undefined }),
        h('button', { id: 'dialog-use-default-icons', type: 'button',
          onClick: () => setReset(true) }, 'Use default namespace'),
        h('button', { id: 'dialog-move-global-icons', type: 'button',
          onClick: moveGlobalIcons }, 'Move global namespace'),
        cases.map(kind => h('button', { key: kind, type: 'button',
          onClick: () => show(kind) }, `Open ${kind}`)),
        h('output', { id: 'dialog-icon-actions' }, actions.join(',')),
        h(ConfigProvider, { iconPrefixCls: namespace, theme,
          prefixCls: profile.root, direction: profile.direction },
        h(ConfigProvider, { iconPrefixCls: reset ? 'anticon' : '' },
        h(Panels, { open, dismiss, holder }))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: dialogIconTheme, staticTheme: staticIconTheme, cases: dialogIconCases });
  assert.equal(version, antDesignReactReference.version);
}

/** Gives canonical and local-prefix fixtures their own browser stylesheet caches. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of dialogIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      samples[profile.id] = {};

      // Keep the icon kind and dialog profile together in failure diagnostics.
      async function recordIcon(kind) {
        try {
          samples[profile.id][kind] = await observeDialogIcons(page, profile, kind);
        }
        catch (error) {
          throw new Error(`${profile.id}/${kind}`, { cause: error });
        }
      }

      for (const kind of dialogIconCases) {
        await recordIcon(kind);
      }
      assert.deepEqual(errors, [staticWarning], profile.id);
    }
    finally {
      await page.close();
    }
  }
  return samples;
}

const output = process.argv[2];
assert.ok(output, 'Pass the reference output path');
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const samples = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), samples);
  const result = samples.canonical;
  for (const sample of Object.values(samples)) assert.deepEqual(sample, result);
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: dialogIconProfiles,
    sourceWarnings: [staticWarning] };
  writeFileSync(output, JSON.stringify({ reference, result }, null, 2) + '\n');
}
finally {
  await browser.close();
}
