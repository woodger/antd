// Captures close button semantics and callback ownership through keyed React notice updates.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import { notificationCloseCases, readNotificationClose } from './notification-close-cases.ts';

/** Uses a fresh React holder to test whether keyed updates retain a focused close button. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) errors.push(message.text());
  });
  page.setDefaultTimeout(5000);

  try {
    await page.setContent('<main></main><div id="report"></div>');
    for (const content of scripts) await page.addScriptTag({ content });
    const mountedVersion = await page.evaluate(() => {
      const { React, ReactDOM, antd } = window;
      const h = React.createElement;
      window.events = [];

      /** Keeps the API and rendered holder under the same provider. */
      function Notices() {
        const [api, holder] = antd.notification.useNotification({ duration: false });
        window.openOptions = options => api.open({ key: 'options', ...options });
        window.openNotice = ({ title, closable }) => api.open({
          key: 'report',
          title,
          closable: closable && {
            ...closable,
            onClose: () => window.events.push('button:' + title)
          },
          onClose: () => window.events.push('notice:' + title)
        });
        return holder;
      }

      const root = ReactDOM.createRoot(document.querySelector('main'));
      // The holder must survive locale updates between calls to open.
      window.changeLocale = locale => ReactDOM.flushSync(() => root.render(h(antd.ConfigProvider, {
        locale,
        theme: { token: { motion: false } },
        notification: { closeIcon: 'Provider' }
      }, h(Notices))));
      window.changeLocale({});
      return antd.version;
    });
    assert.equal(mountedVersion, version);

    const close = page.locator('.ant-notification-notice-close');
    const frames = [];
    const beforeReopen = [];
    for (const sample of notificationCloseCases) {
      if (sample.locale) {
        await page.evaluate(locale => window.changeLocale(locale), sample.locale);
        beforeReopen.push(await close.evaluate(readNotificationClose));
      }
      await page.evaluate(item => window.openNotice(item), sample);
      await page.getByText(sample.title, { exact: true }).waitFor();
      if (!frames.length) await close.focus();
      frames.push(await close.evaluate(readNotificationClose));
    }

    await page.keyboard.press('Enter');
    await close.waitFor({ state: 'detached' });
    const events = await page.evaluate(() => window.events);
    const observations = [];
    for (const options of [
      { title: 'Disabled', closable: { disabled: true } },
      { title: 'Explicit close', closable: true, closeIcon: null },
      { title: 'Empty icon', closable: { closeIcon: false } }
    ]) {
      await page.evaluate(input => window.openOptions(input), options);
      await page.getByText(options.title, { exact: true }).waitFor();
      const button = await close.evaluateAll(nodes => nodes.map(node => ({
        text: node.textContent, disabled: node.disabled
      })));
      observations.push({ options, button });
    }

    assert.deepEqual(errors, []);
    return { frames, beforeReopen, events, observations };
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
  const observed = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), observed);
  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, ...observed }, null, 2) + '\n');
}
finally {
  await browser.close();
}
