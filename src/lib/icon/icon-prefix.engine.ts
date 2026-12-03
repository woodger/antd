// Keeps the icon namespace independent of component prefixes and matches the upstream reset.
export const defaultIconPrefix = 'anticon';

/** Builds the public base, glyph, and optional animation classes of a built-in icon. */
export function prefixedIconClass(prefix: string, name: string, spin = false): string {
  return `${prefix} ${prefix}-${name}${spin ? ` ${prefix}-spin` : ''}`;
}

/** Matches a class token without treating punctuation in a configured prefix as CSS syntax. */
export function iconClassSelector(className: string): string {
  return `[class~=${JSON.stringify(className)}]`;
}

/** Selects the marked selector branches from flat generated rules with simple selector lists. */
export function selectScopedIconRules(css: string, scope: string): string {
  const rules: string[] = [];
  for (const line of css.split('\n')) {
    if (!line.includes(scope)) {
      continue;
    }

    const boundary = line.indexOf('{');
    const selectors = line.slice(0, boundary).split(',');
    const scopedSelectors = selectors.filter(selector => selector.includes(scope));
    rules.push(scopedSelectors.join(',') + line.slice(boundary));
  }

  return rules.join('\n');
}

/** Prepares the flat status component stylesheet and its icon-dependent rules. */
export function createStatusPrefixStyles(
  template: string,
  component: 'alert' | 'progress' | 'result',
  rootStates: ReadonlySet<string>
) {
  const baseClass = `ant-${component}`;
  const iconRules = template.match(/[^{}]*\.anticon(?!\w)[^{}]*\{[^{}]*\}/g)?.join('') ?? '';
  const selector = new RegExp(`\\.${baseClass}([-\\w]*)|\\.anticon(?!\\w)([-\\w]*)|"( ?)${baseClass}"`, 'g');

  /** Scopes the active rules and substitutes both namespaces in one pass. */
  return function statusPrefixStyles(prefix: string, iconPrefix = defaultIconPrefix): string | undefined {
    const customComponent = prefix !== baseClass;
    const customIcons = iconPrefix !== defaultIconPrefix;
    if (!customComponent && !customIcons) {
      return undefined;
    }

    const owner = customComponent ? `[data-ant-${component}-prefix]` : '';
    const iconMarker = `data-ant-${component}-icon-prefix`;
    const icons = customIcons ? `[${iconMarker}=${JSON.stringify(iconPrefix)}]` : `:not([${iconMarker}])`;
    const scope = `:where(${owner}${icons})`;
    const rules = customComponent ? template : iconRules;
    return rules.replace(selector, (
      match, suffix: string | undefined, glyphSuffix: string | undefined, leadingSpace: string | undefined
    ) => {
      if (suffix !== undefined) {
        return suffix === '-css-var' ? `.${baseClass}-css-var${scope}`
          : `.${prefix}${suffix}${rootStates.has(suffix) ? scope : ''}`;
      }
      if (glyphSuffix !== undefined) {
        return customIcons ? iconClassSelector(`${iconPrefix}${glyphSuffix}`) : match;
      }
      return `"${leadingSpace ?? ''}${prefix}"`;
    }).replace(/<\/style/gi, '<\\/style');
  };
}

/** The default reset and loadingCircle keyframes already ship in styles.css. */
export function getIconPrefixCss(prefix: string): string | undefined {
  if (prefix === defaultIconPrefix) {
    return undefined;
  }

  const icon = iconClassSelector(prefix);
  const iconContent = iconClassSelector(`${prefix}-icon`);
  const spin = iconClassSelector(`${prefix}-spin`);
  const css = `${icon} {
  display: inline-flex;
  align-items: center;
  color: inherit;
  font-style: normal;
  line-height: 0;
  text-align: center;
  text-transform: none;
  vertical-align: -0.125em;
  text-rendering: optimizeLegibility;
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}
${icon} > * {
  line-height: 1;
}
${icon} svg {
  display: inline-block;
  vertical-align: inherit;
}
${icon}::before {
  display: none;
}
${icon} ${iconContent} {
  display: block;
}
${icon}[tabindex] {
  cursor: pointer;
}
${spin} {
  animation-name: loadingCircle;
  animation-duration: 1s;
  animation-iteration-count: infinite;
  animation-timing-function: linear;
}`;
  return css.replace(/<\/style/gi, '<\\/style');
}
