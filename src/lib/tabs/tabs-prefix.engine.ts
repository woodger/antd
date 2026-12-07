// Scopes the extracted Tabs selectors without changing token variables or shared keyframes.
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import template from '../vendor/tabs-prefix.css.js';

const rootStates = new Set([
  '-top', '-bottom', '-left', '-right', '-small', '-large', '-card', '-editable',
  '-editable-card', '-centered', '-rtl', '-mobile'
]);
const iconRules = template.match(/[^{}]*\.anticon(?![-\w])[^{}]*\{[^{}]*\}/g)?.join('') ?? '';

/** Resolves separate Tabs, slide motion, and icon namespaces for this owner. */
export function getTabsPrefixCss(prefix: string, rootPrefix = 'ant', iconPrefix = defaultIconPrefix) {
  const customComponent = prefix !== 'ant-tabs' || rootPrefix !== 'ant';
  const customIcons = iconPrefix !== defaultIconPrefix;
  if (!customComponent && !customIcons) {
    return undefined;
  }

  const owner = `[data-ant-tabs-prefix=${JSON.stringify(prefix)}]`
    + `[data-ant-tabs-global=${JSON.stringify(rootPrefix)}]`;
  let css = customComponent ? renderRules(template, prefix, rootPrefix, `:where(${owner})`) : '';
  if (customIcons) {
    const scope = `:where(${owner}[data-ant-tabs-icon-prefix=${JSON.stringify(iconPrefix)}])`;
    css += renderRules(iconRules, prefix, rootPrefix, scope, iconClassSelector(iconPrefix));
  }

  return css.replace(/<\/style/gi, '<\\/style');
}

/** Rewrites the selectors while retaining canonical CSS variables and motion keyframes. */
function renderRules(rules: string, prefix: string, rootPrefix: string, scope: string, icon = '.anticon') {
  return rules.replace(
    /\.ant-tabs([-\w]*)|\.ant-slide-(up|down)([-\w]*)|\.anticon(?![-\w])|"ant-tabs"|" ant-tabs"/g,
    (match, suffix: string | undefined, slide: string | undefined, phase: string | undefined) => {
      if (match === '.anticon') return icon;
      if (suffix !== undefined) {
        if (suffix === '-css-var') {
          return `.ant-tabs-css-var${scope}`;
        }
        return `.${prefix}${suffix}${rootStates.has(suffix) ? scope : ''}`;
      }
      if (slide) {
        return `.${rootPrefix}-slide-${slide}${phase}`;
      }
      return match === '"ant-tabs"' ? `"${prefix}"` : `" ${prefix}"`;
    }
  );
}
