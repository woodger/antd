// Keeps Switch styles scoped by component and icon namespace.
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import template from '../vendor/switch-prefix.css.js';

const rootStates = new Set(['', '-small', '-checked', '-disabled', '-loading', '-rtl']);
const loadingRules = template.match(/^\.ant-switch[^{}\n]*\.ant-switch-loading-icon[^{}\n]*\{[^{}\n]+\}/gm);

/** Reuses prebuilt styles and preserves the order of the base, checked, and small rules. */
export function getSwitchPrefixCss(prefix: string, iconPrefix = defaultIconPrefix) {
  const customComponent = prefix !== 'ant-switch';
  const customIcons = iconPrefix !== defaultIconPrefix;
  if (!customComponent && !customIcons) {
    return undefined;
  }

  const component = `[data-ant-switch-prefix=${JSON.stringify(prefix)}]`;
  const icons = customIcons ? `[data-ant-switch-icon-prefix=${JSON.stringify(iconPrefix)}]` : '';
  const scope = `:where(${component}${icons})`;
  const glyph = customIcons ? iconClassSelector(iconPrefix) : '.anticon';
  const rules = customComponent ? template : loadingRules?.join('\n') ?? '';

  return rules.replace(/\.ant-switch([-\w]*)|\.anticon(?![-\w])/g, (_match, suffix?: string) => {
    return suffix === undefined ? glyph : `.${prefix}${suffix}${rootStates.has(suffix) ? scope : ''}`;
  }).replace(/<\/style/gi, '<\\/style');
}
