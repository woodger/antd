import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import base from '../vendor/menu-prefix.css.js';
import theme from '../vendor/menu-theme-prefix.css.js';
import motion from '../vendor/menu-motion-prefix.css.js';

const iconRules = base.match(/[^{}]*\.anticon(?!\w)[^{}]*\{[^{}]*\}/g)?.join('') ?? '';
const roots = new Set(['', '-light', '-dark', '-inline', '-vertical', '-horizontal',
  '-inline-collapsed', '-root', '-rtl', '-submenu', '-submenu-popup']);

/** Saves a common namespace motion; the key frames coincide with all Menu. */
export function getMenuMotionCss(rootPrefix: string) {
  if (rootPrefix === 'ant') {
    return undefined;
  }

  return motion.replace(/"ant"|\.ant-(?=motion-collapse|slide-up|slide-down|zoom-big)/g, match =>
    match === '"ant"' ? JSON.stringify(rootPrefix) : `.${rootPrefix}-`
  ).replace(/<\/style/gi, '<\\/style');
}

/** Keeps owner styles and icon selectors scoped to the menu and its portaled content. */
export function getMenuPrefixCss(prefix: string, rootPrefix: string, iconPrefix = defaultIconPrefix) {
  const customComponent = prefix !== 'ant-menu' || rootPrefix !== 'ant';
  const customIcons = iconPrefix !== defaultIconPrefix;
  if (!customComponent && !customIcons) {
    return undefined;
  }

  const owner = `[data-ant-menu-prefix=${JSON.stringify(prefix)}]`
    + `[data-ant-menu-root-prefix=${JSON.stringify(rootPrefix)}]`;
  let css = customComponent ? renderRules(`${base}\n${theme}`, prefix, rootPrefix, `:where(${owner})`) : '';
  if (customIcons) {
    const scope = `:where(${owner}[data-ant-menu-icon-prefix=${JSON.stringify(iconPrefix)}])`;
    css += renderRules(iconRules, prefix, rootPrefix, scope, iconPrefix);
  }

  return css.replace(/<\/style/gi, '<\\/style');
}

/** Preserves canonical tokens and rewrites layout and glyph selectors in one pass. */
function renderRules(
  rules: string,
  prefix: string,
  rootPrefix: string,
  scope: string,
  iconPrefix = defaultIconPrefix
) {
  return rules.replace(
    /\.ant-menu([-\w]*)|\.ant-(layout-header|typography[-\w]*)|"ant-menu"|" ant-menu"|\.anticon(?!\w)([-\w]*)/g,
    (match, suffix: string | undefined, shared: string | undefined, glyph: string | undefined) => {
      if (glyph !== undefined) {
        return iconPrefix === defaultIconPrefix ? match : iconClassSelector(`${iconPrefix}${glyph}`);
      }
      if (shared !== undefined) {
        return `.${rootPrefix}-${shared}`;
      }
      if (suffix === '-css-var') {
        return `.ant-menu-css-var${scope}`;
      }
      if (suffix !== undefined) {
        return `.${prefix}${suffix}${roots.has(suffix) || suffix.startsWith('-submenu-placement-') ? scope : ''}`;
      }

      return match === '"ant-menu"' ? `"${prefix}"` : `" ${prefix}"`;
    }
  );
}
