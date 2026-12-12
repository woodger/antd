// Снимает значение символа и преобразование звезды в оригинальном Rate.
import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  observeRateRender, rateRenderDirections, rateRenderViewport, readRateMarkup
} from '../rate/rate-computed-render-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Собирает одни и те же публичные параметры для браузера и SSR. */
function makeRateProps(h, Tooltip, phase, disabled, calls, notify) {
  /** Записывает метаданные, которые получает каждый из двух callbacks. */
  function record(slot, info) {
    const { index, count, value, focused, allowHalf, disabled, prefixCls, onHover, onClick } = info;
    calls.push([
      slot, index, count, value ?? null, focused, allowHalf, disabled, prefixCls,
      typeof onHover === 'function' && typeof onClick === 'function'
    ]);
  }

  /** Не допускает подмены исходной звезды тестовой обёрткой. */
  function assertRateStar(original) {
    if (original.type !== 'li' || original.props.children.props.role !== 'radio') {
      throw new Error('Unexpected original Rate star');
    }
  }

  return {
    'aria-label': 'Computed rating',
    defaultValue: 1.5,
    count: phase === 2 ? 4 : 3,
    allowHalf: true,
    disabled,
    tooltips: ['Automatic one', 'Automatic two', 'Automatic three', 'Automatic four'],
    /** Выдаёт один результат для двух слоёв, включая намеренно пустой символ. */
    character(info) {
      record('character', info);
      if (info.index === 2) {
        return undefined;
      }

      const glyph = h('b', { key: 'glyph', 'data-rate-glyph': '' }, '!');
      return [`r${phase}/${info.index + 1}:${info.value}/`, [false, 0, glyph]];
    },
    /** Копирует, оборачивает или заменяет реальный исходный элемент. */
    characterRender(original, info) {
      assertRateStar(original);
      record('star', info);
      if (phase === 0 && info.index === 2) {
        return null;
      }
      if (info.index === 0 && phase !== 1) {
        return React.cloneElement(original, {
          className: `${original.props.className} copied-rate-star`,
          style: { outlineOffset: 4 },
          'data-rate-copy': '',
          onClick: () => notify('copy click')
        });
      }
      if (info.index === 1) {
        const child = phase === 2
          ? React.cloneElement(original, { 'data-rate-wrapped-copy': '' })
          : original;
        return [h(Tooltip, {
          key: 'tooltip', title: 'Wrapped rating', mouseEnterDelay: 0, mouseLeaveDelay: 0
        }, child), [false, null]];
      }
      if (info.index === 3) {
        const replacement = h('li', { key: 'replacement', 'aria-hidden': true,
          'data-rate-replacement': '' }, 'Replacement');
        return [replacement, [false, 0]];
      }

      return original;
    },
    onChange: notify
  };

}

/** Сохраняет вызовы вычислителей и результат в серверной разметке. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const json = runInContext(`
    const h = React.createElement;
    const makeRateProps = (${makeRateProps.toString()});
    const { ConfigProvider, Rate, Tooltip } = antd;
    JSON.stringify([false, true].map(disabled => {
      const calls = [];
      const props = makeRateProps(h, Tooltip, 0, disabled, calls);
      const body = ReactDOMServer.renderToStaticMarkup(h(ConfigProvider, {
        direction: 'ltr', theme: { token: { motion: false } }
      }, h(Rate, props)));
      return { disabled, calls, body };
    }));
  `, context);
  return JSON.parse(json).map(({ disabled, calls, body }) => ({
    disabled, calls, view: readRateMarkup(body)
  }));
}

/** Управляет оригинальным Rate через React-пропсы без повторного монтирования. */
async function mount(page, scripts, direction) {
  await page.setContent('<main id="mount"></main>');
  for (const script of scripts) {
    await page.addScriptTag({ content: script });
  }
  await page.addScriptTag({ content: `globalThis.makeRateProps = ${makeRateProps.toString()};` });

  const version = await page.evaluate(direction => {
    const { ConfigProvider, Rate, Tooltip } = antd;
    const h = React.createElement;
    const calls = [];
    const events = [];

    /** Отдельно публикует журнал, чтобы чтение само не вызывало рендер Rate. */
    function Fixture() {
      const [phase, setPhase] = React.useState(0);
      const trace = React.useRef(null);
      const eventLog = React.useRef(null);
      const props = makeRateProps(h, Tooltip, phase, false, calls, value => {
        events.push(value);
        eventLog.current.textContent = JSON.stringify(events);
      });
      return h(React.Fragment, null,
        h('button', { id: 'computed-rate-next', onClick: () => setPhase(phase + 1) }, 'Change rating'),
        h('button', { id: 'computed-rate-publish', onClick() {
          trace.current.textContent = JSON.stringify(calls.splice(0));
        } }, 'Read render trace'),
        h('output', { id: 'computed-rate-phase', hidden: true }, phase),
        h('output', { id: 'computed-rate-events', hidden: true, ref: eventLog }, '[]'),
        h('output', { id: 'computed-rate-call-log', hidden: true, ref: trace }),
        h(ConfigProvider, { direction, theme: { token: { motion: false } } }, h(Rate, props)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Fixture)));
    return antd.version;
  }, direction);
  assert.equal(version, antDesignReactReference.version);
}

/** Измеряет один профиль в новом документе с контролем диагностики. */
async function captureBrowser(browser, scripts, direction) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: rateRenderViewport, locale, timezoneId: timeZone });
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['error', 'warning'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await mount(page, scripts, direction);
    const result = await observeRateRender(page, direction);
    assert.deepEqual(diagnostics, [], direction);
    return result;
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass the output path');
const server = captureServer();
assert.deepEqual(captureServer(), server);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const profiles = {};
  for (const direction of rateRenderDirections) {
    const result = await captureBrowser(browser, scripts, direction);
    assert.deepEqual(await captureBrowser(browser, scripts, direction), result, direction);
    profiles[direction] = result;
  }

  const reference = {
    ...antDesignReactReference, viewport: rateRenderViewport, browser: browser.version(), repeat: 2
  };
  writeFileSync(output, JSON.stringify({ reference, server, profiles }, null, 2) + '\n');
}
finally {
  await browser.close();
}
