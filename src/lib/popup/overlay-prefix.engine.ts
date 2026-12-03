// Applies local overlay classes without moving their CSS variables or outer integrations.
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';

const popconfirmIconRule = /^\.ant-popconfirm [^{}\n]+ \.anticon\{[^{}\n]+\}/m;
const popconfirmSelector = /\.ant-popconfirm(?!-css-var\b)([-\w]*)( \.anticon(?=\{))?/g;

/** Reuses the prebuilt rules when the component and icon namespaces are canonical. */
export function getOverlayPrefixCss(
  kind: 'tooltip' | 'popover' | 'popconfirm',
  prefix: string,
  template: string,
  iconPrefix = defaultIconPrefix
) {
  const original = `ant-${kind}`;
  const customIcons = kind === 'popconfirm' && iconPrefix !== defaultIconPrefix;
  if (prefix === original && !customIcons) {
    return undefined;
  }

  if (kind === 'popconfirm') {
    return renderPopconfirmRules(prefix, template, iconPrefix);
  }

  const componentSelector = new RegExp(`\\.${original}(?!-css-var\\b)`, 'g');

  return template
    .replace(componentSelector, () => `.${prefix}`)
    .replace(/<\/style/gi, '<\\/style');
}

/** Applies the icon rule only in its owning slot, even when popups share component classes. */
function renderPopconfirmRules(prefix: string, template: string, iconPrefix: string) {
  const customIcons = iconPrefix !== defaultIconPrefix;
  const marker = 'data-popconfirm-icon-prefix';
  const scope = customIcons ? `[${marker}=${JSON.stringify(iconPrefix)}]` : `:not([${marker}])`;
  const glyph = customIcons ? iconClassSelector(iconPrefix) : '.anticon';
  const rules = prefix === 'ant-popconfirm' ? template.match(popconfirmIconRule)?.[0] : template;

  return rules?.replace(popconfirmSelector, (_match, suffix: string, icon: string | undefined) => {
    const selector = `.${prefix}${suffix}`;
    return icon === undefined ? selector : `${selector}:where(${scope}) ${glyph}`;
  }).replace(/<\/style/gi, '<\\/style');
}
