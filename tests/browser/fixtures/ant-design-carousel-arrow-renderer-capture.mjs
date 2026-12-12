import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  carouselArrowSlides, carouselArrowViewport, observeCarouselArrowRenderer
} from '../carousel/carousel-arrow-renderer-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Mounts the published Carousel with authored void and link arrows. */
async function mount(page) {
  const version = await page.evaluate(slides => {
    const h = React.createElement;

    /** Forwards the cloned props to a native input after consuming slide metadata. */
    function Previous({ currentSlide: _currentSlide, slideCount: _slideCount, ...rest }) {
      return h('input', rest);
    }

    /** Displays the grouped index and optionally omits the last arrow. */
    function Next({ hideUnavailable, currentSlide, slideCount, ...rest }) {
      if (hideUnavailable && !rest.onClick) {
        return null;
      }

      return h('a', { ...rest, 'data-current-slide': currentSlide, 'data-slide-count': slideCount,
        'data-enabled': String(Boolean(rest.onClick)) }, `Advance ${currentSlide} / ${slideCount}`);
    }

    /** Keeps both authored elements inside the same finite slider as its render state changes. */
    function Owner() {
      const [hideUnavailable, hide] = React.useState(false);
      const [authoredClicks, setAuthoredClicks] = React.useState(0);
      const [authoredFocus, setAuthoredFocus] = React.useState(0);
      const [events, setEvents] = React.useState([]);
      const authored = {
        className: 'authored-arrow', style: { display: 'inline', color: 'red' }, 'data-role': 'author',
        onClick: () => setAuthoredClicks(count => count + 1),
        onFocus: () => setAuthoredFocus(count => count + 1)
      };
      const prevArrow = h(Previous, { ...authored, id: 'custom-previous', type: 'button', value: 'Back',
        'aria-label': 'Previous group', title: 'Previous group title' });
      const nextArrow = h(Next, { ...authored, id: 'custom-next', href: '#native-next-link',
        'aria-label': 'Next group', title: 'Next group title', hideUnavailable });

      return h('section', { id: 'carousel-arrow-renderer' },
        h('button', { type: 'button', onClick: () => hide(true) }, 'Hide unavailable next arrow'),
        h('output', { 'data-authored-clicks': '' }, authoredClicks),
        h('output', { 'data-authored-focus': '' }, authoredFocus),
        h('output', { 'data-arrow-events': '' }, JSON.stringify(events)),
        h('div', { style: { width: 420 } }, h(antd.Carousel, {
          arrows: true, infinite: false, dots: false, speed: 0, slidesPerRow: 2, slidesToShow: 2,
          slidesToScroll: 2, prevArrow, nextArrow,
          beforeChange: (from, to) => setEvents(trace => [...trace, `before:${from}:${to}`]),
          afterChange: index => setEvents(trace => [...trace, `after:${index}`])
        }, slides.map(slide => h('div', { key: slide }, slide)))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, carouselArrowSlides);
  assert.equal(version, antDesignReactReference.version);
}

/** Samples hook inputs and the presence of each arrow during server rendering. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(`JSON.stringify(['first', 'last', 'omit', 'hidden', 'single'].map(mode => {
    const h = React.createElement;
    const slides = ${JSON.stringify(carouselArrowSlides)};
    const calls = [];
    const initialSlide = mode === 'last' || mode === 'omit' ? 2 : 0;
    const Previous = ({ currentSlide, slideCount, ...rest }) => h('button', rest, 'Back');
    const Next = ({ currentSlide, slideCount, ...rest }) => {
      const navigable = typeof rest.onClick === 'function';
      calls.push([currentSlide, slideCount, navigable]);
      return mode === 'omit' && !navigable ? null : h('a', rest, 'Forward');
    };
    const body = ReactDOMServer.renderToStaticMarkup(h(antd.Carousel, {
      initialSlide, arrows: mode !== 'hidden', infinite: false, dots: false,
      slidesPerRow: 2, slidesToShow: 2, slidesToScroll: 2,
      prevArrow: h(Previous, { id: 'server-arrow-prev', type: 'button' }),
      nextArrow: h(Next, { id: 'server-arrow-next', href: '#next' })
    }, (mode === 'single' ? slides.slice(0, 1) : slides).map(slide => h('div', { key: slide }, slide))));
    const arrows = Array.from(body.matchAll(/<(button|a)\\b[^>]*id="server-arrow-(prev|next)"/g),
      match => [match[1], match[2]]);
    return { mode, calls, arrows };
  }))`, context);
  return JSON.parse(result);
}

/** Captures navigation with the verified UMD build and rejects source diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: carouselArrowViewport, locale, timezoneId: timeZone });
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
    const frames = await observeCarouselArrowRenderer(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`React Carousel arrow capture failed: ${diagnostics.join('\n')}`, { cause: error });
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
    viewport: carouselArrowViewport, browser: browser.version() };
  writeFileSync(output, JSON.stringify({ reference, ssr, frames }, null, 2) + '\n');
}
finally {
  await browser.close();
}
