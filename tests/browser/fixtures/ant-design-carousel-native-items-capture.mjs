import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  carouselItemBreakpoint, carouselItemKeys, carouselItemViewport, carouselItemWidths,
  observeCarouselNativeItems
} from '../carousel/carousel-native-items-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Mounts the published Carousel with native form elements and a composite child. */
async function mount(page) {
  const version = await page.evaluate(({ breakpoint, keys, widths }) => {
    const h = React.createElement;

    /** Forwards the props applied by Slick through a user-owned component. */
    function CustomRoot({ onAction, children, ...props }) {
      return h('section', props, h('button', { type: 'button', onClick: onAction }, children));
    }

    /** Controls authored defaults without replacing the carousel or its keyed slides. */
    function Owner() {
      const ref = React.useRef(null);
      const attached = React.useRef(0);
      const [changed, updateDefaults] = React.useState(false);
      const [events, setEvents] = React.useState([]);
      const [reported, setReported] = React.useState(0);
      const trackField = React.useCallback(node => { attached.current += node ? 1 : -1; }, []);
      const record = event => setEvents(previous => [...previous, event]);
      const items = keys.map((key, index) => ({ key, 'data-authored-item': key,
        className: `authored-${key}`, style: { width: widths[index], paddingInlineStart: 5 } }));
      const slides = [
        h('a', { ...items[0], href: '#native-slide-link', tabIndex: 2,
          onClick(event) {
            event.preventDefault();
            record('link');
          } }, 'Slide link'),
        h('input', { ...items[1], 'aria-label': 'Slide field', type: 'text', tabIndex: 3,
          defaultValue: changed ? 'New field' : 'Field seed', ref: trackField }),
        h(CustomRoot, { ...items[2], tabIndex: 4, onAction: () => record('custom') }, 'Custom action'),
        h('svg', { ...items[3], viewBox: '0 0 10 10', 'aria-label': 'Slide glyph' },
          h('path', { d: 'M0 0L8 8' })),
        h('textarea', { ...items[4], 'aria-label': 'Slide note', tabIndex: 5,
          defaultValue: changed ? '\nNew note' : '\nNote seed' }),
        h('select', { ...items[5], 'aria-label': 'Slide choice', tabIndex: 6, defaultValue: 'second' },
          h('option', { value: 'first' }, 'First choice'),
          h('option', { value: 'second' }, 'Second choice'))
      ];

      return h('section', { id: 'carousel-native-items' },
        ...[0, 1, 2].map(index => h('button', { type: 'button', key: index,
          onClick: () => ref.current?.goTo(index) }, `Visit group ${index + 1}`)),
        h('button', { type: 'button', onClick: () => updateDefaults(true) }, 'Update defaults'),
        h('button', { type: 'button', onClick: () => setReported(attached.current) }, 'Read field attachments'),
        h('output', { 'data-item-events': '' }, JSON.stringify(events)),
        h('output', { 'data-item-attachments': '' }, reported),
        h('div', { style: { width: 400 } }, h(antd.Carousel, { ref, slidesPerRow: 2, speed: 0,
          dots: false, responsive: [{ breakpoint, settings: 'unslick' }],
          beforeChange: (previous, next) => record(`before:${previous}:${next}`),
          afterChange: index => record(`after:${index}`)
        }, slides)));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, { breakpoint: carouselItemBreakpoint, keys: carouselItemKeys, widths: carouselItemWidths });
  assert.equal(version, antDesignReactReference.version);
}

/** Measures the CSS track and the repeated authored tags before client measurements. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(`JSON.stringify([false, true].map(variableWidth => {
    const h = React.createElement;
    const widths = ${JSON.stringify(carouselItemWidths)};
    const body = ReactDOMServer.renderToStaticMarkup(h(antd.Carousel, {
      variableWidth, slidesPerRow: variableWidth ? 1 : 2, dots: false
    }, [
      h('a', { key: 'link', style: { width: widths[0] }, 'data-server-item': 'link' }, 'Link'),
      h('input', { key: 'field', style: { width: widths[1] }, 'data-server-item': 'field',
        defaultValue: 'Draft seed' }),
      h('svg', { key: 'glyph', style: { width: widths[3] }, 'data-server-item': 'glyph',
        viewBox: '0 0 10 10' }, h('path', { d: 'M0 0L8 8' }))
    ]));
    const track = body.match(/class="slick-track" style="([^"]*)"/)?.[1];
    const nodes = Array.from(body.matchAll(/<(a|input|svg)\\b[^>]*data-server-item="[^"]+"[^>]*>/g),
      match => match[1]);
    return { variableWidth, track, nodes };
  }))`, context);
  return JSON.parse(result);
}

/** Captures the DOM and native interactions without loading the Svelte package. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ locale, timezoneId: timeZone, viewport: carouselItemViewport });
  page.setDefaultTimeout(8000);
  const diagnostics = [];
  page.on('pageerror', error => diagnostics.push(error.message));
  page.on('console', message => {
    if (['warning', 'error'].includes(message.type())) diagnostics.push(message.text());
  });

  try {
    await page.setContent('<main id="mount"></main>');
    for (const content of scripts) await page.addScriptTag({ content });

    await mount(page);
    const frames = await observeCarouselNativeItems(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`React Carousel native items capture failed: ${diagnostics.join('\n')}`, { cause: error });
  }
  finally {
    await page.close();
  }
}

const output = process.argv[2];
assert.ok(output, 'Pass a reference output path');
const ssr = captureServer();
assert.deepEqual(captureServer(), ssr);
const scripts = loadAntDesignReactScripts();
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_EXECUTABLE_PATH });
try {
  const frames = await capture(browser, scripts);
  assert.deepEqual(await capture(browser, scripts), frames);
  const reference = { ...antDesignReactReference, reactSlickRange: '~2.0.0', repeat: 2,
    viewport: carouselItemViewport, browser: browser.version() };
  writeFileSync(output, JSON.stringify({ reference, ssr, frames }, null, 2) + '\n');
}
finally {
  await browser.close();
}
