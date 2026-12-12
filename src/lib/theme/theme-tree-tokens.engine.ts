// TreeSelect and Tree share node metrics. Tree adds the directory-specific palette.

import type { AliasToken } from './theme-token.types';

// Use the compact control height for the shared tree node defaults.
export function prepareTreeSelectTokens(token: AliasToken) {
  return {
    titleHeight: token.controlHeightSM,
    switcherSize: token.controlHeightSM,
    indentSize: token.controlHeightSM,
    nodeHoverBg: token.controlItemBgHover,
    nodeHoverColor: token.colorText,
    nodeSelectedBg: token.controlItemBgActive,
    nodeSelectedColor: token.colorText
  };
}

// Extend the shared node metrics with directory selection colors.
export function prepareTreeTokens(token: AliasToken) {
  return {
    ...prepareTreeSelectTokens(token),
    directoryNodeSelectedColor: token.colorTextLightSolid,
    directoryNodeSelectedBg: token.colorPrimary
  };
}
