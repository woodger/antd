import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLButtonAttributes, SvelteHTMLElements } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';

export type CarouselContent = string | number | bigint | boolean | null | undefined | Snippet
  | readonly CarouselContent[];
export type CarouselEffect = 'scrollx' | 'fade';
export type DotPlacement = 'top' | 'bottom' | 'start' | 'end';
export type CarouselLazyLoad = 'ondemand' | 'progressive' | 'anticipated';
export type CarouselSwipeDirection = 'left' | 'right' | 'up' | 'down' | 'vertical';
export type CarouselAutoplayState = 'playing' | 'paused' | 'hovered' | 'focused' | null;
export type CarouselPlayType = 'update' | 'leave' | 'blur' | 'play' | 'playing';

/** One original div. The width property supplies the authored width for variableWidth. */
export interface CarouselItem {
  children?: CarouselContent;
  width?: number | string;
  class?: string;
  style?: CSSStyle;
  attributes?: Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'class' | 'style'>;
}

type CarouselElementTag = keyof HTMLElementTagNameMap | 'svg';

/** An authored native child. Slick preserves its tag and applies the layout for each clone. */
export type CarouselItemElement = {
  [Tag in CarouselElementTag]: Pick<CarouselItem, 'children' | 'width' | 'class' | 'style'> & {
    tag: Tag;
    root?: never;
    attributes?: Omit<SvelteHTMLElements[Tag], 'children' | 'class' | 'style'>;
  };
}[CarouselElementTag];

export interface CarouselItemRootProps {
  class?: string;
  style: string;
  /** Override supplied when Slick groups the slide. Responsive unslick leaves it undefined. */
  tabindex?: number;
}

/** A custom child component can apply Slick's resolved props to its own root. */
export interface CarouselItemRoot extends Omit<CarouselItem, 'attributes'> {
  root: Snippet<[props: CarouselItemRootProps, children: Snippet]>;
  tag?: never;
  attributes?: never;
}

export type CarouselSlideItem = (CarouselItem & { tag?: never; root?: never; })
  | CarouselItemElement | CarouselItemRoot;

/** Root props for a custom arrow. onClick is omitted for a disabled direction. */
export interface CarouselArrowProps {
  class: string;
  className: string;
  style: string;
  onClick?: (event?: MouseEvent) => void;
  currentSlide: number;
  slideCount: number;
  'data-role': 'none';
}

/** Authored arrow element. Slick supplies class, style, data-role, and onclick. */
export type CarouselArrowElement = {
  [Tag in CarouselElementTag]: {
    children?: CarouselContent;
    attributes?: Omit<SvelteHTMLElements[Tag], 'children' | 'style'> & { style?: CSSStyle; };
  } & (Tag extends 'button' ? { tag?: Tag; } : { tag: Tag; });
}[CarouselElementTag];

export interface CarouselArrowRenderer {
  /** Produces an element from the current arrow props, or leaves the slot empty. */
  render(props: CarouselArrowProps): CarouselArrowElement | false | null | undefined;
}

export type CarouselArrow = CarouselArrowElement | CarouselArrowRenderer
  | Snippet<[props: CarouselArrowProps]>;

/** Props for the root element of the dots list. */
export interface CarouselDotsProps {
  class: string;
  className: string;
  onMouseEnter?: () => void;
  onMouseOver?: () => void;
  onMouseLeave?: () => void;
}

/** Navigation command for the original dot index. */
export interface CarouselPagingProps {
  onClick: (event: MouseEvent) => void;
}

/** Native paging button. Slick supplies its click handler. */
export interface CarouselPagingButton {
  children?: CarouselContent;
  style?: CSSStyle;
  attributes?: Omit<HTMLButtonAttributes, 'children' | 'style'>;
}

export interface CarouselPagingRenderer {
  /** Returns a native button description or a snippet that applies the navigation command. */
  render(index: number, props: CarouselPagingProps): CarouselPagingButton | Snippet;
}

/** A dot and its active state before the list renderer selects and orders the dots. */
export interface CarouselDot {
  readonly index: number;
  readonly active: boolean;
  /** Value returned by the object's customPaging renderer, when supplied. */
  readonly paging?: CarouselPagingButton | Snippet;
}

/** Root element for the dots. Slick supplies its class and hover handlers. */
export interface CarouselDotsElement {
  /** Defaults to ul. */
  tag?: keyof HTMLElementTagNameMap;
  /** Selects and orders the original dots. Defaults to all dots in their original order. */
  items?: readonly CarouselDot[];
  /** Wraps or replaces the selected dots inside the custom root. */
  children?: Snippet<[dots: Snippet]>;
  style?: CSSStyle;
  attributes?: Omit<HTMLAttributes<HTMLElement>, 'children' | 'style'>;
}

export interface CarouselDotsRenderer {
  /** Receives the original dots after customPaging has run for each dot. */
  render(dots: readonly CarouselDot[], props: CarouselDotsProps): CarouselDotsElement;
}

/** Delegated react-slick 2.0.0 Settings. Defaults are defined in the implementation. */
export interface CarouselSlickSettings {
  /** Physical Left and Right keys outside input, textarea, and select. @defaultValue true */
  accessibility?: boolean;
  /** Height of the current slide after browser measurements. @defaultValue false */
  adaptiveHeight?: boolean;
  /** Called after speed elapses. An interrupted transition reports the previous index. */
  afterChange?: (currentSlide: number) => void;
  /** A snippet applies root props explicitly. A renderer returns the root and its dot order. */
  appendDots?: Snippet<[dots: Snippet, props: CarouselDotsProps]> | CarouselDotsRenderer;
  /** @defaultValue false */
  arrows?: boolean;
  asNavFor?: CarouselRef | null;
  /** The JavaScript autoplay interval is autoplaySpeed + 50ms. @defaultValue 3000 */
  autoplaySpeed?: number;
  autoplay?: boolean;
  /** Runs before currentSlide changes and before the callback for newly loaded lazy slides. */
  beforeChange?: (currentSlide: number, nextSlide: number) => void;
  centerMode?: boolean;
  centerPadding?: string;
  children?: CarouselContent;
  class?: string;
  cssEase?: string;
  /** A snippet applies onClick explicitly. A renderer can return a button with onClick applied. */
  customPaging?: Snippet<[index: number, props: CarouselPagingProps]> | CarouselPagingRenderer;
  dots?: boolean;
  dotsClass?: string;
  /** Mouse drag. Touch separately uses swipe and touchMove. @defaultValue false */
  draggable?: boolean;
  /** Retained upstream prop. The CSS transition uses cssEase. */
  easing?: string;
  edgeFriction?: number;
  fade?: boolean;
  focusOnSelect?: boolean;
  infinite?: boolean;
  /** Reapplied when the prop or root RTL setting changes. @defaultValue 0 */
  initialSlide?: number;
  lazyLoad?: CarouselLazyLoad;
  nextArrow?: CarouselArrow;
  onEdge?: (direction: CarouselSwipeDirection) => void;
  onInit?: () => void;
  /** Indexes include upstream Slick's leading and trailing clones. */
  onLazyLoad?: (slidesToLoad: number[]) => void;
  onLazyLoadError?: () => void;
  onReInit?: () => void;
  onSwipe?: (direction: CarouselSwipeDirection) => void;
  pauseOnDotsHover?: boolean;
  pauseOnFocus?: boolean;
  pauseOnHover?: boolean;
  prevArrow?: CarouselArrow;
  /** Registered on mount. The breakpoint is applied on the matchMedia event. */
  responsive?: readonly CarouselResponsiveObject[];
  /** Positive integer. Rows are grouped into logical slides. @defaultValue 1 */
  rows?: number;
  rtl?: boolean;
  /** Retained upstream prop. react-slick does not use it to change the tag. */
  slide?: string;
  /** Positive integer. @defaultValue 1 */
  slidesPerRow?: number;
  /** Positive number. @defaultValue 1 */
  slidesToScroll?: number;
  /** Positive number. @defaultValue 1 */
  slidesToShow?: number;
  /** CSS transition and afterChange timer duration in ms. @defaultValue 500 */
  speed?: number;
  swipeToSlide?: boolean;
  swipe?: boolean;
  swipeEvent?: (direction: CarouselSwipeDirection) => void;
  touchMove?: boolean;
  touchThreshold?: number;
  useCSS?: boolean;
  useTransform?: boolean;
  variableWidth?: boolean;
  vertical?: boolean;
  verticalSwiping?: boolean;
  waitForAnimate?: boolean;
}

export interface CarouselResponsiveObject {
  breakpoint: number;
  settings: CarouselSlickSettings | 'unslick';
}

/** Ant Design Carousel. items supplies slide metadata. children can be a snippet or an array. */
export interface CarouselProps extends Omit<
  CarouselSlickSettings,
  'dots' | 'dotsClass' | 'autoplay' | 'verticalSwiping'
> {
  /** Takes precedence over children. Snippets are not inspected as a React virtual tree. */
  items?: readonly CarouselSlideItem[];
  effect?: CarouselEffect;
  style?: CSSStyle;
  /** A nonempty local prefix takes precedence. Otherwise uses ConfigProvider.prefixCls. */
  prefixCls?: string;
  rootClassName?: string;
  id?: string;
  /** Present in upstream types but does not control the current slide. Use ref.goTo. */
  slickGoTo?: number;
  dotPlacement?: DotPlacement;
  dots?: boolean | { class?: string; className?: string; };
  /** @defaultValue false */
  autoplay?: boolean | { dotDuration?: boolean; };
  /** @defaultValue false */
  waitForAnimate?: boolean;
  /** Available after mount. Methods preserve the deferred call behavior of upstream Slick. */
  ref?: CarouselRef;
  /** Outer Carousel div. Supports bind:nativeElement. */
  nativeElement?: HTMLDivElement;
}

/** Observable state from the original innerSlider. In RTL, the index is mirrored. */
export interface CarouselState {
  /** Slick leaves undefined after a transition with useCSS=false. */
  animating: boolean | undefined;
  autoplaying: CarouselAutoplayState;
  currentDirection: number;
  currentLeft: number | null;
  currentSlide: number;
  direction: number;
  dragging: boolean;
  edgeDragged: boolean;
  initialized: boolean;
  lazyLoadedList: number[];
  listHeight: number | null;
  listWidth: number | null;
  scrolling: boolean;
  slideCount: number;
  slideHeight: number | null;
  slideWidth: number | string | null;
  swipeLeft: number | null;
  swiped: boolean;
  swiping: boolean;
  touchObject: CarouselTouchObject;
  trackStyle: Record<string, string | number | undefined>;
  trackWidth: number;
  targetSlide: number;
}

export interface CarouselTouchObject {
  startX?: number;
  startY?: number;
  curX?: number;
  curY?: number;
  swipeLength?: number;
}

/** Methods of the delegated slider. A state object and DOM refs replace the React instance. */
export interface CarouselInnerSlider {
  readonly list: HTMLDivElement | undefined;
  readonly track: { readonly node: HTMLDivElement | undefined; };
  readonly state: Readonly<CarouselState>;
  slickNext: () => void;
  slickPrev: () => void;
  slickGoTo: (slide: number, dontAnimate?: boolean) => void;
  slickPause: () => void;
  slickPlay: () => void;
  slideHandler: (index: number, dontAnimate?: boolean) => void;
  autoPlay: (playType?: CarouselPlayType) => void;
  pause: (pauseType: 'paused' | 'hovered' | 'focused') => void;
}

export interface CarouselRef {
  readonly nativeElement: HTMLDivElement | undefined;
  /** Methods run on a timer. Indexes and direction preserve Slick's RTL semantics. */
  goTo: (slide: number, dontAnimate?: boolean) => void;
  next: () => void;
  prev: () => void;
  autoPlay: (playType?: 'update' | 'leave' | 'blur') => void;
  /** Omitted in responsive unslick mode. Regular mode exposes the typed slider API. */
  readonly innerSlider: CarouselInnerSlider | undefined;
}

/** Inherited class and style apply to the inner slick-slider, as in Ant Design. */
export interface CarouselConfig {
  class?: string;
  style?: CSSStyle;
}

export interface CarouselLocale {
  prevSlide: string;
  nextSlide: string;
}
