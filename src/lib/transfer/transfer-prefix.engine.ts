import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import template from '../vendor/transfer-prefix.css.js';

const iconRulePattern = /[^{}]*\.anticon(?!\w)[^{}]*\{[^{}]*\}/g;
const iconRules = template.match(iconRulePattern)?.join('') ?? '';
const componentRules = template.replace(iconRulePattern, '');
const roots = new Set(['', '-customize-list', '-status-error', '-status-warning', '-rtl']);

/** Registers owner classes and the rules for the active icon namespace. */
export function getTransferPrefixCss(
  prefix: string,
  rootPrefix: string,
  iconPrefix = defaultIconPrefix
) {
  const customComponent = prefix !== 'ant-transfer' || rootPrefix !== 'ant';
  const customIcons = iconPrefix !== defaultIconPrefix;
  if (!customComponent && !customIcons) {
    return undefined;
  }

  const owner = `[data-ant-transfer-prefix=${JSON.stringify(prefix)}]`
    + `[data-ant-transfer-root-prefix=${JSON.stringify(rootPrefix)}]`;
  const iconMarker = customIcons
    ? `[data-ant-transfer-icon-prefix=${JSON.stringify(iconPrefix)}]`
    : ':not([data-ant-transfer-icon-prefix])';
  const css = customComponent
    ? renderRules(componentRules, prefix, rootPrefix, `:where(${owner})`, iconPrefix) : '';
  const iconScope = `:where(${owner}${iconMarker})`;
  const glyphCss = renderRules(iconRules, prefix, rootPrefix, iconScope, iconPrefix);
  return (css + glyphCss).replace(/<\/style/gi, '<\\/style');
}

/** Applies the component, shared control, and glyph namespaces in one pass. */
function renderRules(
  rules: string,
  prefix: string,
  rootPrefix: string,
  scope: string,
  iconPrefix: string
) {
  return rules.replace(
    /\.ant-transfer([-\w]*)|\.ant-(btn|input|pagination|table)([-\w]*)|"ant-transfer"|" ant-transfer"|\.anticon(?!\w)([-\w]*)/g,
    (match, suffix: string | undefined, common: string | undefined, part: string | undefined,
      glyph: string | undefined) => {
      if (glyph !== undefined) {
        return iconPrefix === defaultIconPrefix ? match : iconClassSelector(`${iconPrefix}${glyph}`);
      }
      if (common !== undefined) {
        return `.${rootPrefix}-${common}${part ?? ''}`;
      }
      if (suffix === '-css-var') {
        return `.ant-transfer-css-var${scope}`;
      }
      if (suffix !== undefined) {
        return `.${prefix}${suffix}${roots.has(suffix) ? scope : ''}`;
      }

      return match === '"ant-transfer"' ? `"${prefix}"` : `" ${prefix}"`;
    }
  );
}
