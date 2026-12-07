// Scopes FloatButton geometry, Button variables, and glyph sizing to their owners.
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import template from '../vendor/float-button-prefix.css.js';

const rootStates = new Set([
  '-rtl', '-individual', '-pure', '-progress', '-icon-only', '-square', '-circle',
  '-group', '-group-rtl', '-group-individual', '-group-menu-mode', '-group-top',
  '-group-bottom', '-group-left', '-group-right'
]);
const iconSizeRules = template.match(/^\.[^{}\n]+ \.anticon\{[^{}\n]+\}/gm);
const prefixSelector = /\.ant-float-btn([-\w]*)|\.ant-btn([-\w]*)|\.anticon(?!\w)([-\w]*)|--ant-(float-btn|btn)-|"ant-float-btn"|" ant-float-btn"/g;

/** Reuses the prebuilt component rules and adds the active icon namespace as needed. */
export function getFloatButtonPrefixCss(prefix: string, rootPrefix = 'ant', iconPrefix = defaultIconPrefix) {
  const customComponent = prefix !== 'ant-float-btn' || rootPrefix !== 'ant';
  const customIcons = iconPrefix !== defaultIconPrefix;
  if (!customComponent && !customIcons) {
    return undefined;
  }

  const componentOwner = `[data-ant-float-prefix=${JSON.stringify(prefix)}]`;
  const globalOwner = `[data-ant-float-global=${JSON.stringify(rootPrefix)}]`;
  const owner = componentOwner + globalOwner;
  let css = '';
  if (customComponent) {
    // Give geometry priority over Button while keeping margins below Compact edge rules.
    const rules = template.replace(
      /^(\.ant-float-btn:where\(\.ant-float-btn-css-var\))\{([^}]+)\}/gm,
      (rule, selector: string, declarations: string) =>
        `${rule}\n${selector}[data-ant-float-root]{${declarations.replace('margin:0;', '')}}`
    );
    css = renderRules(rules, prefix, rootPrefix, `:where(${owner})`);
  }

  if (customIcons && iconSizeRules) {
    const iconOwner = `[data-ant-float-icon-prefix=${JSON.stringify(iconPrefix)}]`;
    const rules = iconSizeRules.join('\n');
    css += renderRules(rules, prefix, rootPrefix, `:where(${owner}${iconOwner})`, iconPrefix);
  }

  return css.replace(/<\/style/gi, '<\\/style');
}

/** Rewrites original selectors once so configured class tokens are never reinterpreted. */
function renderRules(rules: string, prefix: string, rootPrefix: string, scope: string, icon?: string) {
  const namespace = rootPrefix.replace(/\./g, '');

  return rules.replace(prefixSelector, (
    match, suffix: string | undefined, button: string | undefined, glyph: string | undefined,
    variable: string | undefined
  ) => {
    if (glyph !== undefined) {
      return icon === undefined ? match : iconClassSelector(`${icon}${glyph}`);
    }
    if (suffix !== undefined) {
      if (suffix === '-css-var') {
        return `.ant-float-btn-css-var:is([data-ant-float-root],[data-ant-float-group])${scope}`;
      }
      if (suffix === '') {
        return `.${prefix}${scope}`;
      }
      return `.${prefix}${suffix}${rootStates.has(suffix) ? scope : ''}`;
    }
    if (button !== undefined) {
      return `.${rootPrefix}-btn${button}`;
    }
    if (variable) {
      return `--${namespace}-${variable}-`;
    }

    return match === '"ant-float-btn"' ? `"${prefix}"` : `" ${prefix}"`;
  });
}
