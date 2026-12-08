import type { Snippet } from 'svelte';
import type { HTMLAttributes, HTMLCanvasAttributes, SVGAttributes } from 'svelte/elements';
import type { CSSStyle } from '../style/inline-style.types';
import type { RenderEmptyContent } from '../types';

export type QRCodeErrorLevel = 'L' | 'M' | 'Q' | 'H';
export type QRStatus = 'active' | 'expired' | 'loading' | 'scanned';

/** The first three labels QRCode; ConfigProvider.locale.qrcode are combined into fields. */
export interface QRCodeLocale {
  expired: string;
  refresh: string;
  scanned: string;
}

/** Low-level image settings rc-qrcode; QRCode uses icon/iconSize. */
export interface ImageSettings {
  src: string;
  height: number;
  width: number;
  excavate: boolean;
  x?: number;
  y?: number;
  opacity?: number;
  crossOrigin?: 'anonymous' | 'use-credentials' | '';
}

/** Type rc-qrcode for compatibility; low-level React renderers are not exported. */
export interface QRProps {
  value: string | string[];
  boostLevel?: boolean;
  size?: number;
  level?: QRCodeErrorLevel;
  bgColor?: string;
  fgColor?: string;
  style?: string;
  marginSize?: number;
  imageSettings?: ImageSettings;
  title?: string;
  minVersion?: number;
}

export type QRPropsCanvas = QRProps & Omit<HTMLCanvasAttributes, keyof QRProps>;
export type QRPropsSvg = QRProps & Omit<SVGAttributes<SVGSVGElement>, keyof QRProps>;

/** Status renderers receive the inactive status, resolved labels, and current refresh callback. */
export interface StatusRenderInfo {
  status: Exclude<QRStatus, 'active'>;
  locale: QRCodeLocale;
  onRefresh?: () => void;
}

/** Computes the contents of the status cover. An empty result leaves the cover empty. */
export interface QRCodeStatusRenderer {
  render: (info: StatusRenderInfo) => RenderEmptyContent;
}

export interface QRCodeSlots<SlotValue = string> {
  root?: SlotValue;
  cover?: SlotValue;
}

/** Callback receives allowed type/size/status/bordered/errorLevel/bgColor. */
export type QRCodeSemantic<SlotValue = string> = QRCodeSlots<SlotValue>
  | ((info: { props: QRCodeProps; }) => QRCodeSlots<SlotValue> | undefined);

/** Root/cover decoration; nested ConfigProvider.qrcode replaces the object in its entirety. */
export interface QRCodeConfig {
  class?: string;
  style?: CSSStyle;
  classNames?: QRCodeSemantic;
  styles?: QRCodeSemantic<CSSStyle>;
}

/** QRCode Ant Design 6.6.8 from canvas/SVG; children and title are not transferred to drawing. */
export interface QRCodeProps extends Omit<HTMLAttributes<HTMLDivElement>, 'style' | 'class'> {
  /** Local prefix root/cover/status classes; blank line inherits ConfigProvider prefix. */
  prefixCls?: string;
  /** An empty line does not create DOM; the array sets individual segments, including an empty array. */
  value: string | string[];
  /** By default canvas; SVG is fully generated at SSR, canvas is drawn after mount. */
  type?: 'canvas' | 'svg';
  /** Bitmap size and fallback root width/height, by default 160. */
  size?: number;
  /** By default, the text color of the current theme; style.color does not change the modules. */
  /** Token themes use the global colorText. Component aliases leave module colors unchanged. */
  color?: string;
  bgColor?: string;
  /** Definition M. */
  errorLevel?: QRCodeErrorLevel;
  /** By default true: Increases the correction if the version stays the same. */
  boostLevel?: boolean;
  /** Quiet zone in modules: floor and clamp from the bottom to 0; by default 0. */
  marginSize?: number;
  /** The image is loaded from crossOrigin=anonymous; in SVG the place is carved before download. */
  icon?: string;
  /** By default 40 × 40 px; 0 preserves fallback rc-qrcode to 10% from size. */
  iconSize?: number | { width: number; height: number; };
  /** By default true; false preserves a transparent boundary without padding/radius. */
  bordered?: boolean;
  status?: QRStatus;
  onRefresh?: () => void;
  /** Replaces the default content of the inactive status cover. */
  statusRender?: Snippet<[StatusRenderInfo]> | QRCodeStatusRenderer;
  class?: string;
  rootClassName?: string;
  /** After semantic root; only width/height plain style are also transmitted canvas/SVG. */
  style?: CSSStyle;
  classNames?: QRCodeSemantic;
  styles?: QRCodeSemantic<CSSStyle>;
  /** Compatible alias; native onclick has priority. */
  onClick?: HTMLAttributes<HTMLDivElement>['onclick'];
  /** Native root ref instead of React QRCodeRef; cleared at an empty value and unmount. */
  nativeElement?: HTMLDivElement;
}
