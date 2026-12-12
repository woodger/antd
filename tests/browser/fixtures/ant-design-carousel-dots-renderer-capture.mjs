import { strict as assert } from 'node:assert';
import { writeFileSync } from 'node:fs';
import { runInContext } from 'node:vm';
import { chromium } from '@playwright/test';
import {
  carouselDotSlides, carouselDotViewport, observeCarouselDotsRenderer
} from '../carousel/carousel-dots-renderer-driver.ts';
import {
  antDesignReactReference, createAntDesignReactServerContext, loadAntDesignReactScripts
} from './ant-design-react-source.mjs';

/** Mounts the published Carousel with the original React element callbacks. */
async function mount(page) {
  const version = await page.evaluate(slides => {
    const h = React.createElement;

    /** Changes the selected dots and pause setting while retaining the same slider. */
    function Owner() {
      const ref = React.useRef(null);
      const [showAll, setShowAll] = React.useState(false);
      const [pauseOnDotsHover, setPauseOnDotsHover] = React.useState(true);
      const [playing, setPlaying] = React.useState('none');
      const [authored, setAuthored] = React.useState(0);
      const [submissions, setSubmissions] = React.useState(0);
      const [events, setEvents] = React.useState([]);
      // Records authored handlers that are expected to be replaced by Slick.
      const ignored = () => setAuthored(count => count + 1);

      /** Returns a native submit button whose click is replaced by the dot command. */
      function customPaging(index) {
        return h('button', { type: 'submit', className: 'authored-pager', 'data-page': index,
          style: { outlineOffset: showAll ? 4 : 2 }, onClick: ignored }, `Group ${index + 1}`);
      }

      /** Reorders the prepared list items and initially omits the middle group. */
      function appendDots(dots) {
        const reversed = [...dots].reverse();
        const items = showAll ? reversed : reversed.filter(dot => dot.key !== '1');
        const heading = h('li', { key: 'heading', style: { display: 'none' },
          'data-list-heading': '' }, 'Available groups');
        return h('ol', { id: 'rendered-carousel-dots', className: 'authored-list',
          'aria-label': 'Slide groups', style: { display: 'flex', marginBlockEnd: 6 },
          onMouseEnter: ignored, onMouseOver: ignored, onMouseLeave: ignored }, heading, ...items);
      }

      return h('section', { id: 'carousel-dots-renderer' },
        h('button', { type: 'button', onClick: () => setShowAll(true) }, 'Show all groups'),
        h('button', { type: 'button', onClick: () => setPauseOnDotsHover(false) }, 'Disable hover pause'),
        h('button', { type: 'button', onClick: () => {
          setPlaying(ref.current.innerSlider.state.autoplaying);
        } }, 'Read playback'),
        h('output', { 'data-playing': '' }, playing),
        h('output', { 'data-authored': '' }, authored),
        h('output', { 'data-submissions': '' }, submissions),
        h('output', { 'data-events': '' }, JSON.stringify(events)),
        h('form', { style: { width: 420 }, onSubmit: event => {
          event.preventDefault();
          setSubmissions(count => count + 1);
        } }, h(antd.Carousel, {
          ref, infinite: false, slidesToShow: 2, slidesToScroll: 2, speed: 0,
          dots: { className: 'dots-skin' }, autoplay: true, autoplaySpeed: 60_000,
          pauseOnHover: false, pauseOnDotsHover, customPaging, appendDots,
          beforeChange: (previous, next) => setEvents(trace => [...trace, `before:${previous}:${next}`]),
          afterChange: index => setEvents(trace => [...trace, `after:${index}`])
        }, slides.map(slide => h('div', { key: slide }, slide)))));
    }

    const root = ReactDOM.createRoot(document.getElementById('mount'));
    ReactDOM.flushSync(() => root.render(h(Owner)));
    return antd.version;
  }, carouselDotSlides);
  assert.equal(version, antDesignReactReference.version);
}

/** Records server callback order and the DOM order after omission and reversal. */
function captureServer() {
  const context = createAntDesignReactServerContext();
  const result = runInContext(`JSON.stringify([true, false, 'single'].map(mode => {
    const h = React.createElement;
    const slides = ${JSON.stringify(carouselDotSlides)};
    const calls = [];
    const body = ReactDOMServer.renderToStaticMarkup(h(antd.Carousel, {
      dots: mode !== false, infinite: false, slidesToShow: 2, slidesToScroll: 2,
      customPaging(index) {
        calls.push(['paging', index]);
        return h('button', { 'data-page': index }, index + 1);
      },
      appendDots(dots) {
        calls.push(['append', dots.map(dot => {
          const button = dot.props.children;
          return [Number(dot.key), dot.props.className === 'slick-active', button.props.children];
        })]);
        const items = dots.slice().reverse().filter(dot => dot.key !== '1');
        return h('ol', { id: 'rendered-carousel-dots', className: 'authored-list' }, items);
      }
    }, (mode === 'single' ? slides.slice(0, 1) : slides).map(slide => h('div', { key: slide }, slide))));
    const pages = Array.from(body.matchAll(/data-page="([0-9]+)"/g), match => Number(match[1]));
    return { mode, calls, pages };
  }))`, context);
  return JSON.parse(result);
}

/** Collects interaction data using the verified UMD build and rejects source diagnostics. */
async function capture(browser, scripts) {
  const { locale, timeZone } = antDesignReactReference;
  const page = await browser.newPage({ viewport: carouselDotViewport, locale, timezoneId: timeZone });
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
    const frames = await observeCarouselDotsRenderer(page);
    assert.deepEqual(diagnostics, []);
    return frames;
  }
  catch (error) {
    throw new Error(`React Carousel capture failed: ${diagnostics.join('\n')}`, { cause: error });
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
    viewport: carouselDotViewport, browser: browser.version() };
  writeFileSync(output, JSON.stringify({ reference, ssr, frames }, null, 2) + '\n');
}
finally {
  await browser.close();
}
