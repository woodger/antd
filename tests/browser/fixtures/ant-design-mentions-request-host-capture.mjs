// Сверяет хост Mentions и состояние редактора с официальной сборкой React.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { antDesignReactReference, loadAntDesignReactScripts } from './ant-design-react-source.mjs';
import {
  armMentionRequest,
  mentionRequestProfiles,
  performMentionRequest,
  prepareMentionRequest,
  readMentionRequest,
  releaseMentionRequest
} from '../mentions/mentions-request-host-driver.ts';

const viewport = { width: 1020, height: 740 };

/** Монтирует исходный компонент с теми же настройками и пользовательским полем. */
function mount(profile) {
  const h = React.createElement;
  const token = { motion: false };
  const allOptions = [{ value: 'alice', label: 'Alice' }, { value: 'beta', label: 'Beta' }];
  const options = profile.single ? allOptions.slice(0, 1) : allOptions;
  if (profile.action === 'scroll') {
    const remaining = Array.from({ length: 24 }, (_, index) => ({
      value: 'member-' + index,
      label: 'Member ' + index
    }));
    options.push(...remaining);
  }
  const log = document.querySelector('#mention-log');
  const events = [];
  /** Выбирает контейнер по актуальной DOM-метке при стабильном callback. */
  const lookup = () => document.querySelector('[data-mention-target]') ?? document.body;
  /** Добавляет черновик, состояние которого принадлежит списку. */
  const panel = menu => h(React.Fragment, null,
    h('input', { 'aria-label': 'Popup draft', defaultValue: 'initial draft' }), menu);
  let update;
  let accept;

  /** Записывает событие и меняет хост только в выбранном обработчике. */
  function publish(entry, fields) {
    events.push([entry, ...fields]);
    log.textContent = JSON.stringify(events);
    if (log.dataset.armed !== 'yes' || !['mount', 'replace'].includes(profile.host)) return;
    const ownerEvent = profile.ownerEvent ?? (profile.action === 'ArrowDown' ? 'keydown'
      : profile.action === 'input' ? 'change' : 'search');
    if (entry !== ownerEvent) return;

    if (profile.sync) ReactDOM.flushSync(() => update(true));
    else update(true);
  }

  /** Записывает клавишу до обновления активной строки. */
  const onKeyDown = event => publish('keydown', [event.key]);
  /** Принимает начальный префикс управляемого поля и записывает предложенные правки. */
  function onChange(text) {
    if (profile.controlled && text === '@') accept(text);
    publish('change', [text]);
  }
  /** Фиксирует событие отпускания клавиши до вычисления запроса. */
  const onKeyUp = event => publish('keyup', [event.key]);
  /** Сохраняет позицию прокрутки исходного списка до обновления хоста. */
  const onPopupScroll = event => publish('scroll', [String(event.currentTarget.scrollTop)]);
  /** Записывает параметры поиска вместе с найденным префиксом. */
  const onSearch = (text, prefix) => publish('search', [text, prefix]);

  /** Оставляет Mentions и его параметры стабильными при замене хоста. */
  function App() {
    const [second, setSecond] = React.useState(false);
    const [value, setValue] = React.useState('');
    update = setSecond;
    accept = setValue;
    return h('section', null,
      h(antd.ConfigProvider, { theme: { token } },
        h('div', { style: { margin: '100px 230px', width: '200px' } }, h(antd.Mentions, {
          'aria-label': 'Mentions field',
          options,
          value: profile.controlled ? value : undefined,
          filterOption: false,
          popupRender: panel,
          getPopupContainer: lookup,
          onKeyDown,
          onKeyUp,
          onChange,
          onSearch,
          onPopupScroll
        }))),
      (!second || profile.host !== 'replace') && h('div', {
        id: 'mention-first', 'data-mention-host': '',
        'data-mention-target': second ? undefined : ''
      }),
      (second || profile.host === 'passive') && h('div', {
        id: 'mention-second', 'data-mention-host': '',
        'data-mention-target': second ? '' : undefined
      }));
  }

  ReactDOM.flushSync(() => ReactDOM.createRoot(document.querySelector('main')).render(h(App)));
  return antd.version;
}

/** Сохраняет состояние подсказок вокруг действия, пока живы исходные узлы. */
async function recordRequest(page, profile) {
  const nodes = await prepareMentionRequest(page);
  try {
    if (profile.prime) await performMentionRequest(page, profile);
    const before = await readMentionRequest(page, nodes);
    await armMentionRequest(page, profile);
    assert.deepEqual(await readMentionRequest(page, nodes), before);

    await performMentionRequest(page, profile);
    return { before, after: await readMentionRequest(page, nodes) };
  }
  finally {
    await releaseMentionRequest(nodes);
  }
}

/** Изолирует браузерную страницу и её диагностику для каждого профиля. */
async function capture(browser, scripts, profile) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({
    viewport,
    locale,
    timezoneId: timeZone,
    reducedMotion: 'reduce'
  });
  const errors = [];
  const diagnostics = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await page.setContent('<!doctype html><main></main><output id="mention-log">[]</output>');
    for (const content of scripts) await page.addScriptTag({ content });
    assert.equal(await page.evaluate(mount, profile), antDesignReactReference.version);

    const request = await recordRequest(page, profile);
    assert.deepEqual(errors, [], profile.id);
    return { profile, ...request, diagnostics };
  }
  catch (error) {
    throw new Error('Mentions request capture failed for ' + profile.id, { cause: error });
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
  for (const profile of mentionRequestProfiles) {
    const sample = await capture(browser, scripts, profile);
    assert.deepEqual(await capture(browser, scripts, profile), sample, profile.id);
    cases.push(sample);
  }

  const reference = { ...antDesignReactReference, viewport, browser: browser.version(), repeat: 2 };
  writeFileSync(output, JSON.stringify({ reference, cases }, null, 2) + '\n');
}
finally {
  await browser.close();
}
