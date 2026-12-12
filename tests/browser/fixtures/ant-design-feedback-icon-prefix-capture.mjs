// Captures App's contextual Message and Notification icons in the published React build.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  feedbackIconProfiles, feedbackIconTheme, feedbackTypes, messageIconTypes, observeFeedbackIcons
} from '../feedback-icon-prefix-driver.ts';

const viewport = { width: 1280, height: 780 };

/** Mounts both queues under a live App context and gives them distinct body portals. */
async function mount(page, scripts, profile) {
  await page.setContent('<div id="mount"></div><div id="feedback-message-portal"></div><div id="feedback-notification-portal"></div>');
  for (const content of scripts) {
    await page.addScriptTag({ content });
  }

  const version = await page.evaluate(({ profile, theme, feedbackTypes, messageIconTypes }) => {
    const { React, ReactDOM, antd } = window;
    const { createElement: h, useState } = React;
    const { App, ConfigProvider } = antd;
    const message = { stack: false,
      getContainer: () => document.getElementById('feedback-message-portal'),
      prefixCls: profile.id === 'canonical' ? undefined : profile.message };
    const notification = { stack: false,
      getContainer: () => document.getElementById('feedback-notification-portal'),
      prefixCls: profile.id === 'canonical' ? undefined : profile.notification };

    /** Issues the same contextual calls as the Svelte fixture. */
    function Actions() {
      const { message, notification } = App.useApp();
      const [closeEvents, setCloseEvents] = useState([]);

      /** Opens non-expiring notices whose state can be inspected through provider changes. */
      function show() {
        for (const type of messageIconTypes) {
          message.open({ key: type, type, content: `Message ${type}`, duration: 0,
            className: `feedback-message-${type}` });
        }
        for (const type of feedbackTypes) {
          notification[type]({ key: type, title: `Notification ${type}`, duration: 0,
            className: `feedback-notification-${type}`,
            onClose: () => setCloseEvents(events => [...events, `notification:${type}`]) });
        }
        const authored = h('svg', { width: 12, height: 12, viewBox: '0 0 12 12' },
          h('circle', { cx: 6, cy: 6, r: 4 }));
        message.success({ key: 'authored', content: 'Authored icon', icon: authored, duration: 0,
          className: 'feedback-message-authored', classNames: { icon: 'authored-icon-slot' },
          styles: { icon: { color: 'rgb(17, 34, 51)' } } });
      }

      /** Completes the existing loading notice without opening another one. */
      function replaceLoading() {
        message.success({ key: 'loading', content: 'Loading finished', duration: 0,
          className: 'feedback-message-loading' });
      }

      return h(React.Fragment, null,
        h('button', { type: 'button', onClick: show }, 'Open feedback'),
        h('button', { type: 'button', id: 'feedback-replace-loading', onClick: replaceLoading },
          'Finish loading'),
        h('output', { id: 'feedback-close-events' }, closeEvents.join(',')));
    }

    /** Changes only the icon namespace while App and both holders retain their identity. */
    function Fixture() {
      const [namespace, setNamespace] = useState('glyph');
      const [reset, setReset] = useState(false);
      return h('main', { 'data-feedback-icons': reset ? 'anticon' : namespace },
        h('input', { id: 'feedback-icon-namespace', 'aria-label': 'Feedback icon prefix',
          defaultValue: 'glyph', onInput: event => setNamespace(event.currentTarget.value) }),
        h('button', { id: 'feedback-default-icons', type: 'button', onClick: () => setReset(true) },
          'Use default namespace'),
        h(ConfigProvider, { iconPrefixCls: namespace, prefixCls: profile.root,
          direction: profile.direction, theme },
        h(ConfigProvider, { iconPrefixCls: reset ? 'anticon' : '' },
        h(App, { message, notification }, h(Actions)))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, { profile, theme: feedbackIconTheme, feedbackTypes, messageIconTypes });
  assert.equal(version, antDesignReactReference.version);
}

/** Keeps each measured profile in a fresh document with its own style cache. */
async function capture(browser, scripts, profiles = feedbackIconProfiles, reducedMotion = 'no-preference') {
  const { locale, timeZone: timezoneId } = antDesignReactReference;
  const samples = {};
  for (const profile of profiles) {
    const page = await browser.newPage({ viewport, locale, timezoneId, reducedMotion });
    page.setDefaultTimeout(8000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', message => {
      if (['error', 'warning'].includes(message.type())) errors.push(message.text());
    });

    try {
      await mount(page, scripts, profile);
      samples[profile.id] = await observeFeedbackIcons(page, profile);
      assert.deepEqual(errors, [], profile.id);
    }
    catch (error) {
      throw new Error(profile.id, { cause: error });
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
  const reduced = await capture(browser, scripts, [feedbackIconProfiles[0]], 'reduce');
  const loader = reduced.canonical.initial.messages.find(entry => entry.type === 'loading');
  assert.ok(loader);
  const { animationName, animationDuration, svgAnimation } = loader.glyph;
  const reference = { ...antDesignReactReference, viewport, repeat: 2, profiles: feedbackIconProfiles,
    reducedLoading: { animationName, animationDuration, svgAnimation } };
  writeFileSync(output, JSON.stringify({ reference, result }, null, 2) + '\n');
}
finally {
  await browser.close();
}
