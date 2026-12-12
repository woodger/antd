// InputNumber sizing derives text padding and handle metrics from a single theme snapshot.

import { FastColor } from '../color/fast-color.engine';
import { AggregationColor } from '../color/color';
import { isBrightColor } from '../color-picker/color-picker.engine';
import { getAlphaColor } from './theme-alias.engine';
import { presetColors, type AliasToken } from './theme-token.types';
import type {
  ButtonComponentToken,
  InputComponentToken,
  InputNumberComponentToken
} from './theme-component-token.types';

/** Initial Button prepareComponentToken, including runtime preset shadow keys. */
export function prepareButtonTokens(token: AliasToken & Partial<ButtonComponentToken>) {
  const contentFontSize = token.contentFontSize ?? token.fontSize;
  const contentFontSizeSM = token.contentFontSizeSM ?? token.fontSize;
  const contentFontSizeLG = token.contentFontSizeLG ?? token.fontSizeLG;
  const solidBackground = new AggregationColor(token.colorBgSolid);
  const solidTextColor = isBrightColor(solidBackground, '#fff')
    ? '#000' : '#fff';
  const shadows: Record<string, string> = {};
  for (const color of presetColors) {
    shadows[`${color}ShadowColor`] = `0 ${token.controlOutlineWidth}px 0 ${getAlphaColor(
      token[`${color}1`], token.colorBgContainer
    )}`;
  }

  return {
    ...shadows,
    fontWeight: 400,
    iconGap: token.marginXS,
    defaultShadow: `0 ${token.controlOutlineWidth}px 0 ${token.colorFillQuaternary}`,
    primaryShadow: `0 ${token.controlOutlineWidth}px 0 ${token.controlOutline}`,
    dangerShadow: `0 ${token.controlOutlineWidth}px 0 ${token.colorErrorOutline}`,
    primaryColor: token.colorTextLightSolid,
    dangerColor: token.colorTextLightSolid,
    defaultGhostColor: token.colorBgContainer,
    ghostBg: 'transparent',
    defaultGhostBorderColor: token.colorBgContainer,
    paddingInline: token.paddingContentHorizontal - token.lineWidth,
    paddingInlineLG: token.paddingContentHorizontal - token.lineWidth,
    paddingInlineSM: 8 - token.lineWidth,
    onlyIconSize: 'inherit',
    onlyIconSizeSM: 'inherit',
    onlyIconSizeLG: 'inherit',
    linkHoverBg: 'transparent',
    textTextColor: token.colorText,
    textTextHoverColor: token.colorText,
    textTextActiveColor: token.colorText,
    textHoverBg: token.colorFillTertiary,
    defaultColor: token.colorText,
    defaultBg: token.colorBgContainer,
    defaultBorderColor: token.colorBorder,
    defaultBorderColorDisabled: token.colorBorder,
    defaultHoverBg: token.colorBgContainer,
    defaultHoverColor: token.colorPrimaryHover,
    defaultHoverBorderColor: token.colorPrimaryHover,
    defaultActiveBg: token.colorBgContainer,
    defaultActiveColor: token.colorPrimaryActive,
    defaultActiveBorderColor: token.colorPrimaryActive,
    solidTextColor,
    contentFontSize,
    contentFontSizeSM,
    contentFontSizeLG,
    defaultBgDisabled: token.colorBgContainerDisabled,
    dashedBgDisabled: token.colorBgContainerDisabled
  };
}

/** Shared Input/TextArea tokens: SM uses lineHeight, LG rounds padding up. */
export function prepareInputTokens(token: AliasToken & Partial<InputComponentToken>) {
  const fontSize = token.inputFontSize || token.fontSize;
  const fontSizeSM = token.inputFontSizeSM || fontSize;
  const fontSizeLG = token.inputFontSizeLG || token.fontSizeLG;
  // Center the text line inside the control after subtracting borders.
  const padding = (height: number, font: number, lineHeight: number, large = false) => {
    const value = ((height - font * lineHeight) / 2) * 10;
    return Math.max((large ? Math.ceil(value) : Math.round(value)) / 10 - token.lineWidth, 0);
  };

  return {
    lineWidthFocus: token.lineWidthFocus === 0 ? 0 : token.lineWidth,
    paddingBlock: padding(token.controlHeight, fontSize, token.lineHeight),
    paddingBlockSM: padding(token.controlHeightSM, fontSizeSM, token.lineHeight),
    paddingBlockLG: padding(token.controlHeightLG, fontSizeLG, token.lineHeightLG, true),
    paddingInline: token.paddingSM - token.lineWidth,
    paddingInlineSM: token.controlPaddingHorizontalSM - token.lineWidth,
    paddingInlineLG: token.controlPaddingHorizontal - token.lineWidth,
    addonBg: token.colorFillAlter,
    activeBorderColor: token.colorPrimary,
    hoverBorderColor: token.colorPrimaryHover,
    activeShadow: `0 0 0 ${token.controlOutlineWidth}px ${token.controlOutline}`,
    errorActiveShadow: `0 0 0 ${token.controlOutlineWidth}px ${token.colorErrorOutline}`,
    warningActiveShadow: `0 0 0 ${token.controlOutlineWidth}px ${token.colorWarningOutline}`,
    hoverBg: token.colorBgContainer,
    activeBg: token.colorBgContainer,
    inputFontSize: fontSize,
    inputFontSizeLG: fontSizeLG,
    inputFontSizeSM: fontSizeSM
  };
}

// Translate handle visibility and control sizing into InputNumber defaults.
export function prepareInputNumberTokens(token: AliasToken & Partial<InputNumberComponentToken>) {
  const handleVisible = token.handleVisible ?? 'auto';
  const handleWidth = token.controlHeightSM - token.lineWidth * 2;

  return {
    ...prepareInputTokens(token),
    controlWidth: 90,
    handleWidth,
    handleFontSize: token.fontSize / 2,
    handleVisible,
    handleActiveBg: token.colorFillAlter,
    handleBg: token.colorBgContainer,
    filledHandleBg: new FastColor(token.colorFillSecondary).onBackground(token.colorBgContainer)
      .toHexString(),
    handleHoverColor: token.colorPrimary,
    handleBorderColor: token.colorBorder,
    handleOpacity: handleVisible === true ? 1 : 0,
    handleVisibleWidth: handleVisible === true ? handleWidth : 0
  };
}

/** The dot size is calculated from fontSizeLG and wireframe to final radioSize/dotSize overrides. */
export function prepareRadioTokens(token: AliasToken) {
  const radioSize = token.fontSizeLG;
  const dotSize = token.wireframe ? radioSize - 8 : radioSize - (4 + token.lineWidth) * 2;

  return {
    radioSize,
    dotSize,
    dotColorDisabled: token.colorTextDisabled,
    buttonSolidCheckedColor: token.colorTextLightSolid,
    buttonSolidCheckedBg: token.colorPrimary,
    buttonSolidCheckedHoverBg: token.colorPrimaryHover,
    buttonSolidCheckedActiveBg: token.colorPrimaryActive,
    buttonBg: token.colorBgContainer,
    buttonCheckedBg: token.colorBgContainer,
    buttonColor: token.colorText,
    buttonCheckedBgDisabled: token.controlItemBgActiveDisabled,
    buttonCheckedColorDisabled: token.colorTextDisabled,
    buttonPaddingInline: token.padding - token.lineWidth,
    wrapperMarginInlineEnd: token.marginXS,
    radioColor: token.wireframe ? token.colorPrimary : token.colorWhite,
    radioBgColor: token.wireframe ? token.colorBgContainer : token.colorPrimary
  };
}

/** Source Switch metrics use fixed padding=2, including a small option. */
export function prepareSwitchTokens(token: AliasToken) {
  const height = token.fontSize * token.lineHeight;
  const heightSM = token.controlHeight / 2;
  const padding = 2;
  const handleSize = height - padding * 2;
  const handleSizeSM = heightSM - padding * 2;

  return {
    trackHeight: height,
    trackHeightSM: heightSM,
    trackMinWidth: handleSize * 2 + padding * 4,
    trackMinWidthSM: handleSizeSM * 2 + padding * 2,
    trackPadding: padding,
    handleBg: token.colorWhite,
    handleSize,
    handleSizeSM,
    handleShadow: `0 2px 4px 0 ${new FastColor('#00230b').setA(.2).toRgbString()}`,
    innerMinMargin: handleSize / 2,
    innerMaxMargin: handleSize + padding + padding * 2,
    innerMinMarginSM: handleSizeSM / 2,
    innerMaxMarginSM: handleSizeSM + padding + padding * 2
  };
}
