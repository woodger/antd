// Captures Ant Design Pagination after the owner replaces unrelated props in its callbacks.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  actOnLocalPager, paginationLocalStateCases, readLocalPager
} from '../pagination/pagination-local-state-driver.ts';

const viewport = { width: 1000, height: 720 };
const { version, locale, timeZone } = antDesignReactReference;

/** Mounts a stock Pagination with the specified defaults and live prop replacement. */
function mountProbe(profile) {
  const h = React.createElement;
  const showSizeChanger = {
    'aria-label': 'Page size', virtual: false,
    options: [{ value: 10, label: 'Ten' }, { value: 20, label: 'Twenty' }, { value: 50, label: 'Fifty' }]
  };

  /** Owns callback revision and leaves the page and size to Pagination. */
  function Probe() {
    const canReduce = profile.reducedTotal !== undefined || profile.reducedSize !== undefined;
    const [reduced, setReduced] = React.useState(false);
    const [events, setEvents] = React.useState([]);
    const [revision, setRevision] = React.useState(0);
    return h('section', { id: 'pagination-local-state' },
      h(antd.ConfigProvider, { theme: { token: { motion: false } } },
        h(antd.Pagination, {
          total: reduced ? profile.reducedTotal ?? profile.total : profile.total,
          simple: profile.simple, defaultCurrent: profile.defaultCurrent, showSizeChanger,
          ...(profile.reducedSize !== undefined && { pageSize: reduced ? profile.reducedSize : 10 }),
          prefixCls: profile.prefixCls, hideOnSinglePage: profile.hideOnSinglePage,
          showQuickJumper: profile.quick, ...(profile.ownUndefined ? { current: undefined, pageSize: undefined } : {}),
          className: `pager-revision-${revision}`,
          onShowSizeChange(page, size) {
            setEvents(previous => [...previous, ['size', page, size]]);
            if (profile.replaceOnSize) ReactDOM.flushSync(() => setRevision(value => value + 1));
          },
          onChange(page, size) {
            setEvents(previous => [...previous, ['change', page, size]]);
            if (!profile.replaceOnSize) setRevision(value => value + 1);
          }
        })),
      canReduce && h('button', {
        id: 'shrink-pager', onClick: () => setReduced(true)
      }, 'Shrink'),
      canReduce && h('button', {
        id: 'restore-pager', onClick: () => setReduced(false)
      }, 'Restore'),
      h('button', { id: 'leave-pager', type: 'button' }, 'Leave the pager'),
      h('output', { id: 'pagination-local-events' }, JSON.stringify(events)));
  }

  ReactDOM.createRoot(document.getElementById('root')).render(h(Probe));
}

/** Samples a fresh browser page after each native interaction has settled. */
async function capture(browser, profile, scripts) {
  const page = await browser.newPage({ viewport, locale, timezoneId: timeZone });
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main id="root"></main>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.deepEqual(await page.evaluate(() => [antd.version, document.compatMode]), [version, 'CSS1Compat']);
    await page.evaluate(mountProbe, profile);
    await page.waitForSelector('#pagination-local-state ul[class*="pager-revision-"]');
    const frames = [{ action: 'mount', ...await readLocalPager(page, profile.prefixCls) }];
    for (const action of profile.actions) {
      await actOnLocalPager(page, action, profile.prefixCls);
      await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
      frames.push({ action, ...await readLocalPager(page, profile.prefixCls) });
    }
    assert.deepEqual(errors, [], profile.id);
    return frames;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2] ?? new URL('../../reference/ant-design-pagination-local-state-reference.json', import.meta.url);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
const cases = {};
try {
  for (const profile of paginationLocalStateCases) {
    const frames = await capture(browser, profile, scripts);
    assert.deepEqual(await capture(browser, profile, scripts), frames, profile.id);
    cases[profile.id] = frames;
  }
}
finally {
  await browser.close();
}

const reference = { ...antDesignReactReference, viewport, repeat: 2 };
const metadata = JSON.stringify(reference, null, 2).replaceAll('\n', '\n  ');
const profiles = Object.entries(cases).map(([id, frames]) =>
  `    "${id}": [\n${frames.map(frame => `      ${JSON.stringify(frame)}`).join(',\n')}\n    ]`);
writeFileSync(output, `{\n  "reference": ${metadata},\n  "cases": {\n${profiles.join(',\n')}\n  }\n}\n`);
