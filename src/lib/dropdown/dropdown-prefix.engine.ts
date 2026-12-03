// Isolates Dropdown rules on panel prefixes, Menu and ConfigProvider.
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import template from '../vendor/dropdown-prefix.css.js';
import motion from '../vendor/dropdown-motion.css.js';

const triggerIconRule = template.match(/\.ant-dropdown-trigger\.ant-btn>\.anticon-down,[^{}]+\{[^{}]+\}/)?.[0] ?? '';

/** Reaches the Button through the native trigger wrapper and retains the icon size token. */
export function getDropdownTriggerIconCss(prefix: string, rootPrefix: string, iconPrefix: string) {
  if (rootPrefix === 'ant' && iconPrefix === defaultIconPrefix) {
    return undefined;
  }

  const scope = `[data-ant-dropdown-prefix=${JSON.stringify(prefix)}]`
    + `[data-ant-dropdown-root-prefix=${JSON.stringify(rootPrefix)}]`
    + `[data-ant-dropdown-icon-prefix=${JSON.stringify(iconPrefix)}]`;
  const trigger = `.${prefix}-trigger:where(${scope}) > .${rootPrefix}-btn`;
  return triggerIconRule.replace(/\.ant-dropdown-trigger\.ant-btn|\.ant-btn-icon|\.anticon-down/g, match => {
    if (match === '.ant-dropdown-trigger.ant-btn') return trigger;
    if (match === '.ant-btn-icon') return `.${rootPrefix}-btn-icon`;
    return iconClassSelector(`${iconPrefix}-down`);
  }).replace(/<\/style/gi, '<\\/style');
}

/** Total prefix specifies the name of the phase, the local restricts placement overrides. */
export function getDropdownMotionCss(prefix: string, rootPrefix: string) {
  if (prefix === 'ant-dropdown' && rootPrefix === 'ant') return motion;

  return motion.replace(/"ant-dropdown"|"ant"|\.ant-dropdown|\.ant-slide-/g, match => {
    if (match === '"ant-dropdown"') return JSON.stringify(prefix);
    if (match === '"ant"') return JSON.stringify(rootPrefix);
    return match === '.ant-dropdown' ? `.${prefix}` : `.${rootPrefix}-slide-`;
  }).replace(/<\/style/gi, '<\\/style');
}

/** Dropdown owns menu prefix; Button namespace and canonical tokens remain independent. */
export function getDropdownPrefixCss(prefix: string, rootPrefix: string, menuPrefix?: string) {
  const defaultMenu = `${prefix}-menu`;
  const menu = menuPrefix || defaultMenu;
  if (prefix === 'ant-dropdown' && rootPrefix === 'ant' && menu === defaultMenu) {
    return undefined;
  }

  const menuScope = menu === defaultMenu ? ''
    : `[data-ant-dropdown-menu-prefix=${JSON.stringify(menu)}]`;
  const scope = `:where([data-ant-dropdown-prefix=${JSON.stringify(prefix)}]`
    + `[data-ant-dropdown-root-prefix=${JSON.stringify(rootPrefix)}]${menuScope})`;
  const roots = new Set(['', '-trigger', '-menu-vertical', '-menu-submenu']);

  return template.replace(/\.ant-dropdown([-\w]*)|\.ant-btn([-\w]*)/g,
    (_match, suffix: string | undefined, buttonSuffix: string | undefined) => {
      if (buttonSuffix !== undefined) {
        return `.${rootPrefix}-btn${buttonSuffix}`;
      }
      if (suffix === '-css-var' || suffix === '-menu-css-var') {
        return `.ant-dropdown${suffix}${scope}`;
      }

      const part = suffix ?? '';
      const name = part.startsWith('-menu') ? `${menu}${part.slice(5)}` : `${prefix}${part}`;
      return `.${name}${roots.has(part) || part.startsWith('-placement-') ? scope : ''}`;
    }).replace(/<\/style/gi, '<\\/style');
}
