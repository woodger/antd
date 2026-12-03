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
