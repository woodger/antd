// Preserves the canonical tokens while scoping link and icon rules to their active namespaces.
import { defaultIconPrefix, iconClassSelector } from '../icon/icon-prefix.engine';
import template from '../vendor/breadcrumb-prefix.css.js';

const defaultIconScope = ':where(:not([data-ant-breadcrumb-icon-prefix]))';
const selector = /\.ant-breadcrumb([-\w]*)|"( ?)ant-breadcrumb"|:where\(:not\(\[data-ant-breadcrumb-icon-prefix\]\)\)|\.anticon(?![-\w])/g;
const iconRules = selectIconRules(template);

/** The flat recipe shares one declaration for icon and bare SVG siblings. */
function selectIconRules(css: string): string {
  const rules: string[] = [];
  for (const line of css.split('\n')) {
    if (!line.includes(defaultIconScope)) {
      continue;
    }

    const boundary = line.indexOf('{');
    const selectors = line.slice(0, boundary).split(',');
    const scopedSelectors = selectors.filter(selector => selector.includes(defaultIconScope));
    rules.push(scopedSelectors.join(',') + line.slice(boundary));
  }

  return rules.join('\n');
}

/** Uses one substitution pass so a configured class cannot be reinterpreted as a source selector. */
function localizeBreadcrumbRules(rules: string, prefix: string, iconPrefix = defaultIconPrefix) {
  const scope = prefix === 'ant-breadcrumb' ? ''
    : `:where([data-ant-breadcrumb-prefix=${JSON.stringify(prefix)}])`;
  const customIcons = iconPrefix !== defaultIconPrefix;
  const iconScope = customIcons
    ? `:where([data-ant-breadcrumb-icon-prefix=${JSON.stringify(iconPrefix)}])`
    : defaultIconScope;
  const icon = customIcons ? iconClassSelector(iconPrefix) : '.anticon';

  const localized = rules.replace(
    selector,
    (match, suffix: string | undefined, space: string | undefined) => {
      if (suffix !== undefined) {
        return suffix === '-css-var' ? `.ant-breadcrumb-css-var${scope}` : `.${prefix}${suffix}`;
      }
      if (space !== undefined) {
        return `"${space}${prefix}"`;
      }
      return match === defaultIconScope ? iconScope : icon;
    }
  );
  return localized.replace(/<\/style/gi, '<\\/style');
}

/** Keeps canonical tokens and icon rules scoped to the owner of a custom component prefix. */
export function getBreadcrumbPrefixCss(prefix: string) {
  if (prefix === 'ant-breadcrumb') {
    return undefined;
  }

  return localizeBreadcrumbRules(template, prefix);
}

/** Adds only icon rules for the configured prefix, including spacing in the native trigger title. */
export function getBreadcrumbIconPrefixCss(prefix: string, iconPrefix: string) {
  if (iconPrefix === defaultIconPrefix) {
    return undefined;
  }

  // The native trigger wraps the title, so the link sibling rule needs this additional selector.
  const title = `[data-ant-breadcrumb-root]${defaultIconScope} .breadcrumb-overlay-title`;
  const rules = `${iconRules}
${title} > .anticon + :is(span, a) {
  margin-inline-start: var(--ant-margin-xxs);
}`;
  return localizeBreadcrumbRules(rules, prefix, iconPrefix);
}
