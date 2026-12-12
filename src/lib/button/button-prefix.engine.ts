import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import getTemplate from '../vendor/button-prefix.css.js';

// Only custom icon namespaces need the glyph alignment rules from the full template.
let iconRules: string | undefined;

/** Button, private token variables, and glyphs have independent namespaces. */
export function getButtonPrefixCss(prefix: string, rootPrefix = 'ant', iconPrefix = defaultIconPrefix) {
  const customComponent = prefix !== 'ant-btn' || rootPrefix !== 'ant';
  const customIcons = iconPrefix !== defaultIconPrefix;
  if (!customComponent && !customIcons) {
    return undefined;
  }

  const owner = customComponent
    ? `[data-ant-button-prefix=${JSON.stringify(prefix)}][data-ant-button-global=${JSON.stringify(rootPrefix)}]`
    : '[data-ant-button-root]';
  const namespace = rootPrefix.replaceAll('.', '');
  let css = customComponent ? renderRules(getTemplate(), prefix, namespace, `:where(${owner})`) : '';
  if (customIcons) {
    iconRules ??= (getTemplate().match(/[^{}]* \.anticon(?![-\w])[^{}]*\{[^{}]*\}/g)?.join('') ?? '')
      .replaceAll(':where(.ant-btn-css-var)', '');
    const scope = `:where(${owner}[data-ant-button-icon-prefix=${JSON.stringify(iconPrefix)}])`;
    css += renderRules(iconRules, prefix, namespace, scope, iconClassSelector(iconPrefix));
  }
  return css.replace(/<\/style/gi, '<\\/style');
}

/** Scopes rules to the Button owner while preserving the icon wrapper's local class. */
function renderRules(
  rules: string,
  prefix: string,
  namespace: string,
  scope: string,
  icon = '.anticon'
): string {
  return rules.replace(
    /\.ant-btn([-\w]*)|--ant-btn-|"ant-btn"|" ant-btn"|\.anticon(?![-\w])/g,
    (match, suffix: string | undefined) => {
      if (suffix !== undefined) {
        if (suffix === '-css-var') {
          return `.ant-btn-css-var${scope}`;
        }

        const child = suffix === '-icon' || suffix.startsWith('-loading-icon');

        return `.${prefix}${suffix}${child ? '' : scope}`;
      }
      if (match === '--ant-btn-') {
        return `--${namespace}-btn-`;
      }
      if (match === '.anticon') {
        return icon;
      }
      return match === '"ant-btn"' ? `"${prefix}"` : `" ${prefix}"`;
    }
  );
}
