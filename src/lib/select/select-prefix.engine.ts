import getTemplate from '../vendor/select-prefix.css.js';
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';

// Only the rules that use the icon class need the additional namespace scope.
const iconRulePattern = /[^{}]*\.anticon(?![-\w])[^{}]*\{[^{}]*\}/g;
let iconRules: string | undefined;
let componentRules: string | undefined;

/** Select owners classes, private variables and nested Input/Typography namespaces are independent. */
export function getSelectPrefixCss(prefix: string, rootPrefix: string, iconPrefix = defaultIconPrefix) {
  const standardComponent = prefix === 'ant-select' && rootPrefix === 'ant';
  if (standardComponent && iconPrefix === defaultIconPrefix) {
    return undefined;
  }

  const owner = `[data-ant-select-prefix=${JSON.stringify(prefix)}]`
    + `[data-ant-select-root-prefix=${JSON.stringify(rootPrefix)}]`;
  const scope = `:where(${owner})`;
  const iconMarker = iconPrefix === defaultIconPrefix ? ':not([data-ant-select-icon-prefix])'
    : `[data-ant-select-icon-prefix=${JSON.stringify(iconPrefix)}]`;
  const namespace = rootPrefix.replaceAll('.', '');
  const roots = new Set(['', '-dropdown', '-dropdown-rtl', '-rtl', '-in-form-item',
    '-status-error', '-status-warning', '-status-success', '-status-validating', '-has-feedback',
    '-focused', '-disabled', '-sm', '-lg', '-single', '-multiple', '-show-search', '-allow-clear',
    '-show-arrow', '-open', '-customize', '-customize-input', '-outlined', '-filled', '-borderless',
    '-underlined', '-compact-item', '-compact-first-item', '-compact-last-item']);
  const privateNames = new Set(['border-radius', 'border-color', 'border-size', 'background-color',
    'font-size', 'line-height', 'font-height', 'color', 'affix-color', 'height', 'padding-horizontal',
    'padding-vertical', 'multi-item-background', 'multi-item-border-color', 'multi-item-border-radius',
    'multi-item-height', 'multi-padding-base', 'multi-padding-vertical', 'multi-item-padding-horizontal']);
  /** Applies the owner namespace to a set of rules with the appropriate scope. */
  function renderRules(source: string, ruleScope: string) {
    return source.replace(
      /\.ant-select([-\w]*)|\.ant-typography|\.anticon(?![-\w])|--ant-select-([-\w]+)|\.ant-input([-\w]*)|"ant-select"|" ant-select"/g,
      (match, suffix: string | undefined, variable: string | undefined, input: string | undefined) => {
        if (variable !== undefined) {
          return privateNames.has(variable) ? `--${namespace}-select-${variable}` : match;
        }
        if (input !== undefined) {
          return `.${rootPrefix}-input${input}`;
        }
        if (match === '.ant-typography') {
          return `.${rootPrefix}-typography`;
        }
        if (match === '.anticon') {
          return iconPrefix === defaultIconPrefix ? match : iconClassSelector(iconPrefix);
        }
        if (suffix === '-css-var') {
          return `.ant-select-css-var${ruleScope}`;
        }
        if (suffix !== undefined) {
          return `.${prefix}${suffix}${roots.has(suffix) ? ruleScope : ''}`;
        }

        return match === '"ant-select"' ? `"${prefix}"` : `" ${prefix}"`;
      }
    );
  }

  iconRules ??= getTemplate().match(iconRulePattern)?.join('') ?? '';
  const iconCss = renderRules(iconRules, `:where(${owner}${iconMarker})`);
  if (standardComponent) {
    return iconCss.replace(/<\/style/gi, '<\\/style');
  }

  // Native container owns compact geometry; the values coincide with the canonical bridge theme.
  const native = `.${prefix}-compact-item${scope}{border-radius:var(--ant-border-radius);}`
    + `.${prefix}-compact-item.${prefix}-lg${scope}{border-radius:var(--ant-border-radius-lg);}`
    + `.${prefix}-compact-item.${prefix}-sm${scope}{border-radius:var(--ant-border-radius-sm);}`
    + `.${prefix}-compact-item${scope}:focus-within:not(:hover){z-index:3;}`
    + `.${prefix}-compact-item.${prefix}-disabled${scope}{z-index:0;}`;

  componentRules ??= getTemplate().replace(iconRulePattern, '');
  return (renderRules(componentRules, scope) + iconCss + native).replace(/<\/style/gi, '<\\/style');
}
