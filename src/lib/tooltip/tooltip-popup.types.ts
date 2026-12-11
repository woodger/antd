import type { ZIndexLayer } from '../popup/z-index-context.svelte';
import type { PopupPoint } from '../popup/popup-geometry.dom';
import type { PreparedTooltipSemantics } from './tooltip-semantic.engine';
import type {
  AdjustOverflow, TooltipArrow, TooltipColor, TooltipContent, TooltipPlacement, TooltipProps
} from './tooltip.types';

/** Entrances Tooltip and its built-in options. */
export interface TooltipPopupProps {
  title: TooltipContent;
  contentAvailable?: boolean;
  color?: TooltipColor;
  prefixCls?: string;
  openClassName?: string;
  destroyOnHidden?: boolean;
  fresh?: boolean;
  open: boolean;
  id?: string;
  disabled?: boolean;
  forceRender?: boolean;
  zIndex?: number;
  zIndexLayer?: ZIndexLayer;
  /** The trigger supplies its initial style setting when the popup mounts later. */
  runtimeStyles?: boolean;
  anchor?: Element;
  /** Триггер портала, доступный до инициализации позиционирования. */
  portalAnchor?: Element;
  describe?: Element | ((id: string) => () => void);
  trigger?: Element;
  alignPoint?: TooltipProps['alignPoint'];
  anchorPoint?: PopupPoint;
  onViewportChange?: () => void;
  placement?: TooltipPlacement;
  align?: TooltipProps['align'];
  builtinPlacements?: TooltipProps['builtinPlacements'];
  onPopupAlign?: TooltipProps['onPopupAlign'];
  arrow?: TooltipArrow;
  autoAdjustOverflow?: boolean | AdjustOverflow;
  getPopupContainer?: (trigger: HTMLElement) => HTMLElement | ShadowRoot;
  /** Реактивные входы владельца, которые могут обновить результат поиска хоста. */
  observeContainerInputs?: () => void;
  /** Регистрирует панель для обновлений разметки из обработчиков владельца. */
  registerContainerRefresh?: (refresh: () => void) => () => void;
  semanticProps?: Omit<TooltipProps, 'children'>;
  /** A lazy owner can resolve the callback results before the surface exists. */
  preparedSemantics?: PreparedTooltipSemantics;
  ownerClassName?: string;
  sourceAnchor?: boolean;
  /** Use upstream placement when a separate tooltip has a configured popup container. */
  sourcePortalGeometry?: boolean;
  unique?: boolean;
  outsideEvents?: 'pointer' | 'mouse';
  /** Matches native control presses that suppress the corresponding mousedown. */
  outsidePointerPress?: (event: PointerEvent) => boolean;
  onDismiss: (reason: 'escape' | 'outside') => void;
  onHoverChange?: (hovered: boolean) => void;
}
