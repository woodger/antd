import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLImgAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { GetContainer, RenderEmptyContent } from '../types';
import type { ImagePreviewGroupSemanticProps } from './image-preview-group.types';

export interface ImageTransform {
  x: number;
  y: number;
  rotate: number;
  scale: number;
  flipX: boolean;
  flipY: boolean;
}
export type ImageTransformAction =
  'flipY'
  | 'flipX'
  | 'rotateLeft'
  | 'rotateRight'
  | 'zoomIn'
  | 'zoomOut'
  | 'close'
  | 'prev'
  | 'next'
  | 'wheel'
  | 'doubleClick'
  | 'move'
  | 'dragRebound'
  | 'reset'
  | 'touchZoom';
export interface ImageInfo {
  url?: string;
  alt?: string;
  width?: string | number;
  height?: string | number;
}

/** Artwork for preview controls. An empty value leaves the control without a glyph. */
export type ImagePreviewIcons = Partial<Record<
  'rotateLeft' | 'rotateRight' | 'zoomIn' | 'zoomOut' | 'close' | 'prev' | 'next' | 'flipX' | 'flipY',
  Snippet | false | null
>>;

/** Actions viewer; onActive adopts a relative offset of the index in the group. */
export interface ImagePreviewActions {
  onActive: (offset: number) => void;
  onFlipY: () => void;
  onFlipX: () => void;
  onRotateLeft: () => void;
  onRotateRight: () => void;
  onZoomOut: () => void;
  onZoomIn: () => void;
  onClose: () => void;
  onReset: () => void;
}

/** Renderable preview buttons with their current action, label, and disabled state. */
export interface ImagePreviewActionIcons {
  prevIcon?: Snippet;
  nextIcon?: Snippet;
  flipYIcon: Snippet;
  flipXIcon: Snippet;
  rotateLeftIcon: Snippet;
  rotateRightIcon: Snippet;
  zoomOutIcon: Snippet;
  zoomInIcon: Snippet;
}

export interface ImagePreviewRenderInfo {
  icons: ImagePreviewActionIcons;
  transform: ImageTransform;
  current: number;
  total: number;
  image: ImageInfo;
  actions: ImagePreviewActions;
}

export interface ImagePreviewImageRenderInfo {
  transform: ImageTransform;
  image: ImageInfo;
  current?: number;
}

/** Атрибуты исходного изображения и fallback, применяемый к его копии. */
export interface ImagePreviewImageNodeProps extends Omit<HTMLImgAttributes, 'children' | 'style'> {
  fallback?: string;
  style?: CSSStyle;
}

/** Атрибуты панели. Переданный children заменяет стандартные кнопки. */
export interface ImagePreviewActionsNodeProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'style'> {
  children?: RenderEmptyContent;
  style?: CSSStyle;
}

type PreviewRenderResult<Override> = Exclude<RenderEmptyContent, readonly RenderEmptyContent[]>
  | Override | readonly PreviewRenderResult<Override>[];

export type ImagePreviewImageRenderResult = PreviewRenderResult<{
  imageNode: ImagePreviewImageNodeProps;
}>;
export type ImagePreviewActionsRenderResult = PreviewRenderResult<{
  actionsNode: ImagePreviewActionsNodeProps;
}>;

export interface ImagePreviewImageRenderer {
  /** Получает снимок атрибутов изображения до выбора fallback. */
  render: (
    original: Snippet,
    info: ImagePreviewImageRenderInfo,
    props: Readonly<ImagePreviewImageNodeProps>
  ) => ImagePreviewImageRenderResult;
}

export interface ImagePreviewActionsRenderer {
  /** Передаёт исходную панель, кнопки и действия активного viewer. */
  render: (
    original: Snippet,
    info: ImagePreviewRenderInfo,
    props: Readonly<ImagePreviewActionsNodeProps>
  ) => ImagePreviewActionsRenderResult;
}

/** Positions authored content on the thumbnail's preview cover. */
export interface ImageCoverConfig {
  coverNode?: RenderEmptyContent;
  placement?: 'top' | 'bottom' | 'center';
}

/** Viewer settings: visibility, conversions, focus trap and render snippets. */
export interface ImagePreviewConfig {
  /** Overrides the image source in the viewer. */
  src?: string;
  /** Overrides the preview image description. A nonempty value also names the viewer. */
  alt?: string;
  /** Managed visibility; onOpenChange requests its change from the owner. */
  open?: boolean;
  /** Overrides the provider's popup container. Browser getters receive no arguments. */
  getContainer?: GetContainer;
  onOpenChange?: (open: boolean) => void;
  /** Reports visibility after preview motion has finished. */
  afterOpenChange?: (open: boolean) => void;
  /** CSS name for appear, enter, and leave. An empty string disables preview motion. */
  motionName?: string;
  /** Reports transform and action through queue requestAnimationFrame. */
  onTransform?: (info: { transform: ImageTransform; action: ImageTransformAction; }) => void;
  scaleStep?: number;
  minScale?: number;
  maxScale?: number;
  wheel?: boolean;
  movable?: boolean;
  focusTrap?: boolean;
  mask?: boolean | { enabled?: boolean; blur?: boolean; closable?: boolean; };
  /** Passive button content. False and null hide the close button. */
  closeIcon?: RenderEmptyContent;
  /** Accepted by Ant Design's preview config, whose wrapper supplies the built-in artwork. */
  icons?: ImagePreviewIcons;
  /** Passive thumbnail content or placement options. False hides the cover. */
  cover?: RenderEmptyContent | ImageCoverConfig;
  zIndex?: number;
  /** Receives the original action bar and viewer context. */
  actionsRender?: Snippet<[Snippet, ImagePreviewRenderInfo]> | ImagePreviewActionsRenderer;
  /** Receives the original image and current transform. */
  imageRender?: Snippet<[Snippet, ImagePreviewImageRenderInfo]> | ImagePreviewImageRenderer;
}

/** Атрибуты стандартной полосы и содержимое её копии. */
export interface ImageProgressRailProps
  extends Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'style'> {
  style?: CSSStyle;
  children?: RenderEmptyContent;
}

/** Выводит стандартную полосу с заменой указанных свойств. */
export interface ImageProgressRailOverride {
  rail: ImageProgressRailProps;
}

export type ImageProgressRenderResult = Exclude<RenderEmptyContent, readonly RenderEmptyContent[]>
  | ImageProgressRailOverride | readonly ImageProgressRenderResult[];

export interface ImageProgressRenderer {
  /**
   * Вычисляет содержимое по округлённому проценту. При неопределённом прогрессе
   * передаёт null вместо полосы и её свойств, а также нулевой процент.
   */
  render: (
    rail: Snippet | null,
    percent: number,
    railProps: Readonly<ImageProgressRailProps> | null
  ) => ImageProgressRenderResult;
}

/** The owner supplies progress independently of the image request. */
export interface ImageProgressConfig {
  percent?: number;
  /** Receives the default rail and the current rounded percentage. */
  render?: Snippet<[Snippet, number]> | ImageProgressRenderer;
}

/** Owner-managed loading progress with the standard or custom progress markup. */
export interface ImagePlaceholderConfig {
  progress?: boolean | ImageProgressConfig;
}

/** Built-in loading background, authored content, or owner-supplied progress. */
export type PlaceholderType = NonNullable<RenderEmptyContent> | ImagePlaceholderConfig;

type ImageProgressSlot = 'root' | 'content' | 'rail' | 'indicator';
type ImageProgressSlots<SlotValue> = Partial<Record<ImageProgressSlot, SlotValue>>;
export type ImageProgressClassNames = ImageProgressSlots<string>;
export type ImageProgressStyles = ImageProgressSlots<CSSStyle>;

/** Class names or inline CSS for the nodes owned by the preview. */
export interface ImagePopupSlots<SlotValue = string> {
  root?: SlotValue;
  mask?: SlotValue;
  body?: SlotValue;
  footer?: SlotValue;
  actions?: SlotValue;
  close?: SlotValue;
}

/** Semantic fields for the thumbnail, its loading surface, and the preview. */
export interface ImageSlots<SlotValue = string> {
  root?: SlotValue;
  image?: SlotValue;
  cover?: SlotValue;
  placeholder?: { progress?: ImageProgressSlots<SlotValue>; };
  popup?: ImagePopupSlots<SlotValue>;
}

/** Image resolvers receive the effective preview with resolved mask visibility and artwork. */
export type ImageSemanticProps = Omit<ImageProps, 'preview' | 'nativeElement' | 'imageElement'> & {
  preview: (Omit<ImagePreviewConfig, 'mask' | 'icons'> & {
    mask: boolean;
    icons: Readonly<Record<keyof ImagePreviewIcons, Snippet>>;
  }) | null;
};

export type ImageSemantic<Props = ImageSemanticProps, SlotValue = string> = ImageSlots<SlotValue>
  | ((info: { props: Props; }) => ImageSlots<SlotValue> | undefined);

/** ConfigProvider.image. An explicit record replaces the inherited settings. */
export interface ImageConfig {
  class?: string;
  style?: CSSStyle;
  fallback?: string;
  classNames?: ImageSemantic<ImageSemanticProps | ImagePreviewGroupSemanticProps>;
  styles?: ImageSemantic<ImageSemanticProps | ImagePreviewGroupSemanticProps, CSSStyle>;
  preview?: Pick<ImagePreviewConfig, 'mask' | 'closeIcon'>;
}

/** Native image with fallback/placeholder and interactive preview. */
export interface ImageProps extends Omit<
  HTMLImgAttributes,
  'width'
  | 'height'
  | 'class'
  | 'style'
  | 'onerror'
  | 'onload'
  | 'onclick'
  | 'onkeydown'
  | 'placeholder'
  | 'children'
> {
  /** Local CSS-prefix Image; blank string inherits ConfigProvider, the default viewer adds -preview. */
  prefixCls?: string;
  /** Full prefix viewer; undefined gives prefixCls + -preview, an empty line is saved. */
  previewPrefixCls?: string;
  width?: number | string;
  height?: number | string;
  /** @defaultValue true */
  preview?: boolean | ImagePreviewConfig;
  fallback?: string;
  /** Active progress occupies the Image root until the owner disables it. */
  placeholder?: PlaceholderType | null;
  rootClassName?: string;
  classNames?: ImageSemantic;
  /** Semantic CSS. The ordinary thumbnail applies the separate `style` prop to its img. */
  styles?: ImageSemantic<ImageSemanticProps, CSSStyle>;
  class?: string;
  style?: CSSStyle;
  onError?: (event: Event) => void;
  onLoad?: (event: Event) => void;
  onClick?: (event: MouseEvent) => void;
  onKeyDown?: (event: KeyboardEvent) => void;
  /** The native ref is available after mount and cleared on unmount. */
  nativeElement?: HTMLElement;
  /** The native ref is available after mount and cleared on unmount. */
  imageElement?: HTMLImageElement;
}
export type ImageElementData = Pick<
  HTMLImgAttributes,
  'src'
  | 'alt'
  | 'crossorigin'
  | 'decoding'
  | 'draggable'
  | 'loading'
  | 'referrerpolicy'
  | 'sizes'
  | 'srcset'
  | 'usemap'
  | 'fetchpriority'
>;
