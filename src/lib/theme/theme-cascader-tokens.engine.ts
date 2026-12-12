// Cascader defaults translate shared control metrics into option and menu dimensions.

import type { AliasToken } from './theme-token.types';

// Base cascader option padding on control height and text metrics.
export function prepareCascaderTokens(token: AliasToken) {
  const padding = Math.round((token.controlHeight - token.fontSize * token.lineHeight) / 2);

  return {
    controlWidth: 184,
    controlItemWidth: 111,
    dropdownHeight: 180,
    optionSelectedBg: token.controlItemBgActive,
    optionSelectedFontWeight: token.fontWeightStrong,
    optionPadding: `${padding}px ${token.paddingSM}px`,
    menuPadding: token.paddingXXS,
    optionSelectedColor: token.colorText
  };
}
