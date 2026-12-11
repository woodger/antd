import type { Snippet } from 'svelte';
import type { CSSStyle } from '../style/inline-style.types';
import type { RenderEmptyContent } from '../types';
import type {
  ImageElementData, ImagePreviewConfig, ImagePreviewIcons, ImageSemantic
} from './image.types';
export type ImagePreviewGroupItem = string | ImageElementData;

export interface ImagePreviewCountRenderer {
  /** Вычисляет подпись счётчика из номера от единицы и размера группы. */
  render: (current: number, total: number) => RenderEmptyContent;
}

/** Setting the total viewer ImagePreviewGroup and the managed image index. */
export interface ImagePreviewGroupConfig extends Omit<
  ImagePreviewConfig,
  'onOpenChange' | 'cover'
> {
  /** Managed zero-based index; default for local state — 0. */
  current?: number;
  onChange?: (current: number, previous: number) => void;
  onOpenChange?: (open: boolean, info: { current: number; }) => void;
  /** Receives a one-based number and the full number of images. */
  countRender?: Snippet<[number, number]> | ImagePreviewCountRenderer;
}
/** General preview for explicit items or registered children Image. */
export interface ImagePreviewGroupProps {
  /** The group's Basic Image Prefix, as in Ant Design; the viewer adds -preview, children are independent. */
  previewPrefixCls?: string;
  /** An explicit list, including an empty one, takes precedence over registering child Image. */
  items?: readonly ImagePreviewGroupItem[];
  /** Replaces the artwork record used by the child-opened viewer when preview is false. */
  icons?: ImagePreviewIcons;
  /** @defaultValue true */
  preview?: boolean | ImagePreviewGroupConfig;
  classNames?: ImageSemantic<ImagePreviewGroupSemanticProps>;
  styles?: ImageSemantic<ImagePreviewGroupSemanticProps, CSSStyle>;
  fallback?: string;
  children?: Snippet;
}

/** As in PreviewGroup, the viewer configuration is outside the semantic resolver input. */
export type ImagePreviewGroupSemanticProps = Omit<ImagePreviewGroupProps, 'preview' | 'previewPrefixCls'>;
