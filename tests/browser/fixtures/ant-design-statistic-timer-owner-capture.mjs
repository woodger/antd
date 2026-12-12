// Captures the official Statistic.Timer through synchronous changes from onChange.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  freezeTimerOwnerClock, observeTimerOwner, timerOwnerDeadline, timerOwnerNextDeadline,
  timerOwnerProfiles
} from '../statistic/statistic-timer-owner-driver.ts';

/** Mounts the published Timer with callbacks that remember their owner's render. */
function mount({ profile, deadline, nextDeadline }) {
  const h = React.createElement;
  const output = document.getElementById('timer-owner-events');
  const events = [];

  /** Keeps prior notifications available after the timer has been removed. */
  function record(...event) {
    events.push(event);
    output.textContent = JSON.stringify(events);
  }

  /** Changes the callback, deadline, or mounted content when the selected tick arrives. */
  function Owner() {
    const [revision, setRevision] = React.useState(0);
    const mounted = profile !== 'unmount' || revision === 0;
    const hasFinish = profile === 'remove-handler-at-finish' ? revision === 0
      : profile !== 'add-handler-at-finish' || revision > 0;
    const value = profile === 'retarget' && revision > 0 ? nextDeadline : deadline;

    const content = mounted && h(antd.Statistic.Timer, {
      type: 'countdown', value, format: 'SSS',
      onChange(remaining) {
        record('change', revision, remaining);
        const update = profile === 'replace-before-finish' || remaining < 0;
        if (revision === 0 && profile !== 'plain' && update) {
          ReactDOM.flushSync(() => setRevision(1));
        }
      },
      onFinish: hasFinish ? () => record('finish', revision) : undefined
    });

    return h('section', { id: 'timer-owner-fixture', 'data-revision': revision }, content);
  }

  ReactDOM.createRoot(document.querySelector('main')).render(h(Owner));
  return antd.version;
}

/** Captures real rendering with a deterministic browser clock and records any diagnostics. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone, version } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone });
  page.setDefaultTimeout(8000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) errors.push(message.text());
  });

  try {
    await freezeTimerOwnerClock(page);
    await page.setContent('<!doctype html><main></main><output id="timer-owner-events">[]</output>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, {
      profile, deadline: timerOwnerDeadline, nextDeadline: timerOwnerNextDeadline
    }), version);

    const observation = await observeTimerOwner(page);
    assert.deepEqual(errors, [], profile);
    return { profile, ...observation };
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL(
  '../../reference/ant-design-statistic-timer-owner-reference.json', import.meta.url
);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const cases = [];
  for (const profile of timerOwnerProfiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample);
    cases.push(sample);
  }

  const reference = { ...antDesignReactReference, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
