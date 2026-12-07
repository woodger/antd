// Keeps Upload rules in the owning scope, with separate component, icon, and fade namespaces.
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import template from '../vendor/upload-prefix.css.js';

const roots = new Set(['-wrapper', '-picture-card-wrapper', '-picture-circle-wrapper', '-rtl']);
const iconRules = Array.from(
  template.matchAll(/([^{}]*\.anticon(?!\w)[^{}]*)\{([^{}]*)\}/g),
  ([, selectors, declarations]) => {
    // In mixed rules the text color and overlay keep their original stylesheet order.
    const glyphs = selectors.split(',').filter(selector => /\.anticon(?!\w)/.test(selector));
    return `${glyphs.join(',')}{${declarations}}`;
  }
).join('\n');

/** Uses the prebuilt rules for canonical classes and adds the selected namespace as needed. */
export function getUploadPrefixCss(prefix: string, rootPrefix = 'ant', iconPrefix = defaultIconPrefix) {
  const customComponent = prefix !== 'ant-upload' || rootPrefix !== 'ant';
  const customIcons = iconPrefix !== defaultIconPrefix;
  if (!customComponent && !customIcons) {
    return undefined;
  }

  const owner = `[data-ant-upload-prefix=${JSON.stringify(prefix)}]`;
  let css = customComponent ? renderRules(template, prefix, rootPrefix, `:where(${owner})`) : '';
  if (customIcons) {
    const scope = `:where(${owner}[data-ant-upload-icon-prefix=${JSON.stringify(iconPrefix)}])`;
    css += renderRules(iconRules, prefix, rootPrefix, scope, iconPrefix);
  }

  return css.replace(/<\/style/gi, '<\\/style');
}

/** Rewrites original selectors in one pass so literal namespace values stay intact. */
function renderRules(rules: string, prefix: string, rootPrefix: string, scope: string, icon?: string) {
  return rules.replace(
    /\.ant-upload([-\w]*)|\.anticon(?!\w)([-\w]*)|\.ant-fade\b|"ant-upload"|" ant-upload"/g,
    (match, suffix: string | undefined, glyphSuffix: string | undefined) => {
      if (glyphSuffix !== undefined) {
        return icon === undefined ? match : iconClassSelector(`${icon}${glyphSuffix}`);
      }
      if (match === '.ant-fade') {
        return `.${rootPrefix}-fade`;
      }
      if (suffix === '-css-var') {
        return `.ant-upload-css-var${scope}`;
      }
      if (suffix !== undefined) {
        return `.${prefix}${suffix}${roots.has(suffix) ? scope : ''}`;
      }

      return match === '"ant-upload"' ? `"${prefix}"` : `" ${prefix}"`;
    }
  );
}
