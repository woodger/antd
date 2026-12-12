// Captures ConfigProvider motion gates with the pinned Ant Design React UMD.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  feedbackMotionProfiles, feedbackMotionTheme, observeFeedbackMotionSetting
} from '../notice/feedback-motion-setting-driver.ts';

const viewport = { width: 1000, height: 680 };

/** Uses public contextual notice APIs and the public Form.ErrorList and Segmented components. */
function mountFixture({ themes, prefixCls }) {
  const { createElement: h, useState } = React;
  const { Alert, ConfigProvider, Form, message, notification, Segmented } = antd;

  /** Owns the controlled theme. Keep the descendants mounted while its motion flag changes. */
  function Fixture() {
    const [phase, setPhase] = useState(0);
    return h(ConfigProvider, { prefixCls, theme: themes[phase % 2] },
      h(Feedback, { phase, advance: () => setPhase(value => value + 1) }));
  }

  /** Owns one Alert instance per cycle and keeps both notice holders and selection alive. */
  function Feedback({ phase, advance }) {
    const [messages, messageHolder] = message.useMessage();
    const [notifications, notificationHolder] = notification.useNotification({ stack: false });
    const [showError, setShowError] = useState(false);
    const [alertEvents, setAlertEvents] = useState([]);
    const [formEvents, setFormEvents] = useState([]);

    /** Starts one validation message and both notices using stable public keys. */
    function start() {
      setShowError(true);
      messages.open({ key: 'probe', duration: 0, content: h('span', { className: 'feedback-motion-message' }, 'Message') });
      notifications.open({ key: 'probe', duration: 0,
        title: h('span', { className: 'feedback-motion-notification' }, 'Notification') });
    }

    /** Clears the same message and notification without replacing either holder. */
    function clear() {
      setShowError(false);
      messages.destroy('probe');
      notifications.destroy('probe');
    }

    return h(React.Fragment, null,
      h('button', { id: 'feedback-motion-start', onClick: start }, 'Start feedback'),
      h('button', { id: 'feedback-motion-clear', onClick: clear }, 'Clear feedback'),
      h('button', { id: 'feedback-motion-toggle', onClick: advance }, 'Toggle motion'),
      h(Alert, { key: phase, className: 'feedback-motion-alert', title: 'Feedback alert', closable: {
        'aria-label': 'Dismiss feedback alert',
        onClose: () => setAlertEvents(events => [...events, 'close']),
        afterClose: () => setAlertEvents(events => [...events,
          document.querySelector('.feedback-motion-alert') ? 'after:connected' : 'after:removed'])
      } }),
      h('div', { className: `${prefixCls || 'ant'}-form-item` }, h(Form.ErrorList, {
        fieldId: 'feedback-motion', errors: showError ? ['Check this value'] : [],
        onVisibleChanged: open => setFormEvents(events => [...events, open])
      })),
      h(Segmented, { className: 'feedback-motion-segmented', options: ['Short', 'Longer option'] }),
      messageHolder, notificationHolder,
      h('output', { id: 'feedback-motion-alert-log', hidden: true }, JSON.stringify(alertEvents)),
      h('output', { id: 'feedback-motion-form-log', hidden: true }, JSON.stringify(formEvents)));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('#root')).render(h(Fixture)));
}

/** Runs each profile in a fresh document so style registration has a clean starting point. */
async function capture(browser, scripts) {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const cases = {};
  for (const profile of feedbackMotionProfiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion: 'no-preference' });
    page.setDefaultTimeout(5000);
    const messages = [];
    page.on('pageerror', error => messages.push(error.message));
    page.on('console', message => {
      if (['warning', 'error'].includes(message.type())) messages.push(message.text());
    });
    try {
      await page.setContent('<div id="root"></div>');
      for (const content of scripts) await page.addScriptTag({ content });
      assert.equal(await page.evaluate(() => antd.version), antDesignReactReference.version);
      const themes = [false, true].map(motion => feedbackMotionTheme(profile, motion));
      const prefixCls = profile === 'namespaced' ? 'studio' : undefined;
      await page.evaluate(mountFixture, { themes, prefixCls });
      cases[profile] = await observeFeedbackMotionSetting(page);
      assert.deepEqual(messages, [], profile);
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
