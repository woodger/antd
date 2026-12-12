// Measures the published React glyph classes and Button styles across nested providers.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import {
  feedbackStatuses, formIconProfiles, formIconTheme, observeFormIcons
} from '../config-provider/form-icon-prefix-driver.ts';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';

const viewport = { width: 1040, height: 880 };

/** Renders the public counterparts of the Svelte fixture. */
async function mount(page, scripts, { componentPrefix }) {
  await page.setContent('<main id="mount"></main>');
  for (const content of scripts) await page.addScriptTag({ content });

  const actual = await page.evaluate(({ componentPrefix, statuses, theme }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { Button, ConfigProvider, Form, Input, InputNumber } = antd;

    /** Marks an observation boundary that belongs to the fixture. */
    function field(id, content, button = false) {
      return h('section', { id, key: id, 'data-form-icon-field': true,
        'data-form-icon-button': button || undefined }, content);
    }

    /** Supplies the same authored icon for all customization paths. */
    function authored() {
      return h('span', { className: 'authored-icon', 'aria-hidden': true }, '+');
    }

    /** Changes one provider value without remounting its controls. */
    function Fixture() {
      const [iconPrefix, setIconPrefix] = useState('glyph');
      return h(React.Fragment, null,
        field('outside', h(Input.Password)),
        h('button', { id: 'rename-form-icons', type: 'button', 'data-icon-prefix': iconPrefix,
          onClick: () => setIconPrefix('moved') }, 'Rename icons'),
        h(ConfigProvider, { prefixCls: componentPrefix, iconPrefixCls: iconPrefix, theme },
          field('password', h(Input.Password, { defaultValue: 'secret' })),
          field('search', h(Input.Search), true),
          field('search-loading', h(Input.Search, { enterButton: true, loading: true }), true),
          field('stepper', h(InputNumber, { defaultValue: 2 })),
          field('spinner', h(InputNumber, { mode: 'spinner' })),
          field('button', h(Button, { loading: true }, 'Save'), true),
          field('button-icon-only', h(Button, { loading: true, icon: authored(),
            color: 'primary', variant: 'solid' }), true),
          field('button-small', h(Button, { loading: true, size: 'small' }), true),
          field('button-large', h(Button, { loading: true, size: 'large' }), true),
          field('clear', h(Input, { allowClear: true, defaultValue: 'Clear me' })),
          field('textarea-clear', h(Input.TextArea, { allowClear: true, defaultValue: 'Clear me' })),
          h(Form, { layout: 'vertical' },
            statuses.map(status => field(`feedback-${status}`,
              h(Form.Item, { label: status, hasFeedback: true, validateStatus: status,
                tooltip: status === 'success' ? 'Hint' : undefined }, h(Input)))),
            field('feedback-local', h(Form.Item, { label: 'Nested', tooltip: 'Hint',
              hasFeedback: true, validateStatus: 'success' },
            h(ConfigProvider, { iconPrefixCls: 'local' }, h(Input)))),
            field('feedback-authored', h(Form.Item, { label: 'Authored',
              tooltip: { title: 'Hint', icon: authored() }, validateStatus: 'error',
              hasFeedback: { icons: () => ({ error: authored() }) } }, h(Input)))),
          field('authored', h(React.Fragment, null,
            h(Input.Password, { iconRender: authored }), h(Input.Search, { searchIcon: authored() }),
            h(InputNumber, { controls: { upIcon: authored() } }),
            h(Button, { loading: { icon: authored() } }))),
          h(ConfigProvider, { iconPrefixCls: '' }, field('inherit', h(Input.Password))),
          h(ConfigProvider, { iconPrefixCls: 'local' }, field('override', h(Input.Password))),
          h(ConfigProvider, { iconPrefixCls: 'anticon' }, field('reset', h(Input.Password)))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { componentPrefix, statuses: feedbackStatuses, theme: formIconTheme });
  assert.equal(actual, antDesignReactReference.version);
}

/** Runs each profile on a fresh page and rejects warnings from the reference mount. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of formIconProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId });
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) errors.push(message.text());
    });
    try {
      await mount(page, scripts, profile);
      cases[profile.id] = await observeFormIcons(page);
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
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM_EXECUTABLE_PATH,
  args: process.platform === 'linux' ? ['--enable-gpu', '--use-angle=vulkan'] : ['--enable-gpu']
});
try {
  const cases = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), cases);
  const reference = { ...antDesignReactReference, viewport, repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
