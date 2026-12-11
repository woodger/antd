<script lang="ts">
  import { Carousel, type CarouselArrowElement, type CarouselArrowRenderer } from '@woodger/antd';
  import { carouselArrowSlides } from '../carousel/carousel-arrow-renderer-driver';

  let hideUnavailable = $state(false);
  let authoredClicks = $state(0);
  let authoredFocus = $state(0);
  let events = $state<string[]>([]);

  const previous: CarouselArrowElement = {
    tag: 'input',
    attributes: {
      id: 'custom-previous',
      type: 'button',
      value: 'Back',
      'aria-label': 'Previous group',
      title: 'Previous group title',
      class: 'authored-arrow',
      style: { display: 'inline', color: 'red' },
      'data-role': 'author',
      onclick: () => { authoredClicks++; },
      onfocus: () => { authoredFocus++; }
    }
  };

  const next: CarouselArrowRenderer = {
    /** Hides the end arrow on request and exposes the navigation state on the native link. */
    render({ currentSlide, slideCount, onClick }) {
      if (hideUnavailable && !onClick) {
        return null;
      }

      return {
        tag: 'a',
        children: ['Advance ', currentSlide, ' / ', slideCount],
        attributes: {
          id: 'custom-next',
          href: '#native-next-link',
          'aria-label': 'Next group',
          title: 'Next group title',
          class: 'authored-arrow',
          style: 'display:inline;color:red',
          'data-role': 'author',
          'data-current-slide': currentSlide,
          'data-slide-count': slideCount,
          'data-enabled': String(Boolean(onClick)),
          onclick: () => { authoredClicks++; },
          onfocus: () => { authoredFocus++; }
        }
      };
    }
  };
</script>

<section id="carousel-arrow-renderer">
  <button type="button" onclick={() => { hideUnavailable = true; }}>Hide unavailable next arrow</button>
  <output data-authored-clicks>{authoredClicks}</output>
  <output data-authored-focus>{authoredFocus}</output>
  <output data-arrow-events>{JSON.stringify(events)}</output>
  <div style="width:420px">
    <Carousel children={carouselArrowSlides} arrows infinite={false} dots={false} speed={0}
      slidesPerRow={2} slidesToShow={2} slidesToScroll={2} prevArrow={previous} nextArrow={next}
      beforeChange={(from, to) => events.push(`before:${from}:${to}`)}
      afterChange={index => events.push(`after:${index}`)} />
  </div>
</section>
