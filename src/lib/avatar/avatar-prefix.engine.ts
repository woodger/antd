// Keeps the component prefix independent of the namespace used by authored icons.
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import template from '../vendor/avatar-prefix.css.js';

/** Changes only Avatar componentCls. CSS variables, the marker and Image remain shared. */
export function getAvatarPrefixCss(prefix: string) {
  if (prefix === 'ant-avatar') {
    return undefined;
  }

  return template
    // The shared marker must not reset font-size or aliases on adjacent default Avatars.
    .replace(
      /(^|[\n,])\.ant-avatar-css-var(?=[\s{:.#>+~[]|$)/g,
      (_, separator: string) =>
        `${separator}:is(.ant-avatar,.ant-avatar-group):where(.ant-avatar-css-var)`
    )
    .replace(/\.ant-avatar(?!-css-var\b)/g, () => `.${prefix}`)
    .replace(/"ant-avatar"/g, () => `"${prefix}"`)
    .replace(/" ant-avatar"/g, () => `" ${prefix}"`)
    .replace(/<\/style/gi, '<\\/style');
}

/** Applies the source margin reset to a direct src or to an owned decorative icon. */
export function getAvatarIconMarginCss(iconPrefix: string): string | undefined {
  if (iconPrefix === defaultIconPrefix) {
    return undefined;
  }

  const owner = `.ant-avatar-css-var[data-ant-avatar-icon-prefix=${JSON.stringify(iconPrefix)}]`;
  const icon = iconClassSelector(iconPrefix);
  const css = `${owner} > ${icon},
${owner} > :where(.ant-avatar-icon-content) > ${icon} {
  margin: 0;
}`;
  return css.replace(/<\/style/gi, '<\\/style');
}
