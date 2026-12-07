// Keeps Badge ownership, the shared ScrollNumber prefix, and the icon namespace independent.
import { defaultIconPrefix, iconClassSelector, selectScopedIconRules } from '../icon/icon-prefix.engine';
import template from '../vendor/badge-prefix.css.js';

const defaultSpinScope = ':where(:not([data-ant-badge-icon-prefix]))';
const spinRules = selectScopedIconRules(template, defaultSpinScope);
const selector = /\.ant-badge(?!-css-var\b)|\.ant-scroll-number|"ant-badge"|" ant-badge"|\.anticon-spin(?![-\w])|:where\(:not\(\[data-ant-badge-icon-prefix\]\)\)/g;

/** Replaces source selectors in one pass so configured aliases cannot match again. */
function localizeBadgeRules(
  rules: string, prefix: string, rootPrefix: string, iconPrefix = defaultIconPrefix
): string {
  const customIcons = iconPrefix !== defaultIconPrefix;
  const spin = customIcons ? iconClassSelector(`${iconPrefix}-spin`) : '.anticon-spin';
  const scope = customIcons
    ? `:where([data-ant-badge-icon-prefix=${JSON.stringify(iconPrefix)}])` : defaultSpinScope;

  const css = rules.replace(selector, match => {
    if (match === '.ant-badge') {
      return `.${prefix}`;
    }
    if (match === '.ant-scroll-number') {
      return `.${rootPrefix}-scroll-number`;
    }
    if (match === '.anticon-spin') {
      return spin;
    }
    if (match === defaultSpinScope) {
      return scope;
    }
    return match === '"ant-badge"' ? `"${prefix}"` : `" ${prefix}"`;
  });
  return css.replace(/<\/style/gi, '<\\/style');
}

/** Uses the local Badge prefix and the provider prefix for ScrollNumber. */
export function getBadgePrefixCss(prefix: string, rootPrefix = 'ant') {
  if (prefix === 'ant-badge' && rootPrefix === 'ant') {
    return undefined;
  }

  return localizeBadgeRules(template, prefix, rootPrefix);
}

/** Applies the positioned keyframe to indicators in the active custom namespace. */
export function getBadgeSpinCss(prefix: string, rootPrefix: string, iconPrefix: string) {
  if (iconPrefix === defaultIconPrefix) {
    return undefined;
  }

  return localizeBadgeRules(spinRules, prefix, rootPrefix, iconPrefix);
}
