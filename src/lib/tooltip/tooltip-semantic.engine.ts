// Resolves the callback inputs and slots of a Tooltip before its popup mounts.
import type { ConfigContext } from '../config-provider/config-context';
import { getOverlaySemantics } from '../popup/overlay-semantic.engine';
import type { CSSStyle } from '../style/inline-style.types';
import {
  getTooltipArrow, getTooltipDefaultPlacements, getTooltipPlacementConfig, type TooltipPlacementTokens
} from './tooltip.engine';
import type { TooltipConfig, TooltipProps, TooltipSemanticProps, TooltipSlots } from './tooltip.types';

type TooltipSemanticInput = Omit<TooltipProps, 'children'>
  & Pick<TooltipSemanticProps, 'trigger' | 'mouseEnterDelay' | 'mouseLeaveDelay'>;

export interface PreparedTooltipSemantics {
  classNames: TooltipSlots;
  styles: TooltipSlots<CSSStyle>;
  builtinPlacements: TooltipSemanticProps['builtinPlacements'];
}

/** Static slots can wait for the popup. Callbacks also run while its owner is closed. */
export function hasTooltipSemanticCallbacks(
  props?: Pick<TooltipProps, 'classNames' | 'styles'>,
  inherited?: TooltipConfig
) {
  return typeof props?.classNames === 'function' || typeof props?.styles === 'function'
    || typeof inherited?.classNames === 'function' || typeof inherited?.styles === 'function';
}

/** Merges callback options without calling the portal getter or evaluating the content producer. */
export function prepareTooltipSemantics(
  props: TooltipSemanticInput,
  config: Pick<ConfigContext, 'tooltip' | 'getPopupContainer'>,
  tokens: TooltipPlacementTokens
): PreparedTooltipSemantics {
  const inherited = config.tooltip;
  let builtinPlacements = props.builtinPlacements;
  if (!builtinPlacements) {
    const arrow = getTooltipArrow(props.arrow, inherited?.arrow);
    const source = getTooltipPlacementConfig(arrow, tokens);
    builtinPlacements = getTooltipDefaultPlacements(source, props.autoAdjustOverflow);
  }

  const resolved: TooltipSemanticProps = {
    ...props,
    getPopupContainer: props.getPopupContainer || props.getTooltipContainer || config.getPopupContainer,
    destroyOnHidden: props.destroyOnHidden ?? false,
    builtinPlacements
  };
  const slots = getOverlaySemantics(inherited, props.classNames, props.styles, resolved);
  return { ...slots, builtinPlacements };
}
