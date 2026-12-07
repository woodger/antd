// Resolves Card and delegated component classes separately from the action icon namespace.
import { defaultIconPrefix, iconClassSelector, selectScopedIconRules } from '../icon/icon-prefix.engine';
import template from '../vendor/card-prefix.css.js';

const defaultActionIconScope = ':where(:not([data-ant-card-icon-prefix]))';
const actionIconRules = selectScopedIconRules(template, defaultActionIconScope);
const actionIconSelector = /\.ant-card(-actions)?(?![-\w])|:where\(:not\(\[data-ant-card-icon-prefix\]\)\)|\.anticon(?![-\w])/g;

const rootStates = new Set([
  '-bordered', '-hoverable', '-contain-grid', '-contain-tabs', '-loading', '-small',
  '-type-inner', '-rtl'
]);

/** Card, Grid, and Meta owner prefixes are independent of the shared prefix used by delegated Typography and Tabs. */
export function getCardPrefixCss(prefix: string, rootPrefix = 'ant') {
  if (prefix === 'ant-card' && rootPrefix === 'ant') {
    return undefined;
  }

  const scope = `:where([data-ant-card-prefix=${JSON.stringify(prefix)}][data-ant-card-global=${JSON.stringify(rootPrefix)}])`;

  return template.replace(
    /\.ant-card([-\w]*)|\.ant-(typography|tabs-top)(?![-\w])|"ant-card"|" ant-card"/g,
    (match, suffix: string | undefined, delegated: string | undefined) => {
      if (suffix !== undefined) {
        if (suffix === '-css-var') {
          return `.ant-card-css-var${scope}`;
        }
        return `.${prefix}${suffix}${rootStates.has(suffix) ? scope : ''}`;
      }
      if (delegated) {
        return `.${rootPrefix}-${delegated}`;
      }
      return match === '"ant-card"' ? `"${prefix}"` : `" ${prefix}"`;
    }
  ).replace(/<\/style/gi, '<\\/style');
}

/** Generates the icon-dependent rules for the action list owned by the current Card. */
export function getCardActionIconCss(prefix: string, iconPrefix: string): string | undefined {
  if (iconPrefix === defaultIconPrefix) {
    return undefined;
  }

  const scope = `:where([data-ant-card-icon-prefix=${JSON.stringify(iconPrefix)}])`;
  const icon = iconClassSelector(iconPrefix);
  const css = actionIconRules.replace(actionIconSelector, (selector, suffix: string | undefined) => {
    if (selector === defaultActionIconScope) {
      return scope;
    }
    if (selector === '.anticon') {
      return icon;
    }
    return `.${prefix}${suffix ?? ''}`;
  });

  return css.replace(/<\/style/gi, '<\\/style');
}
