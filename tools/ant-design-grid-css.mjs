// Reuse the verified xs grid rules for each larger breakpoint in the runtime stylesheet.

// Each media block repeats the xs columns without line breaks. Reject upstream changes to
// that pattern, including changes to the unprefixed zero-width push and pull rules.
function gridColumns(css) {
  const [base, ...queries] = css.split('@media ');
  const start = base.indexOf('.ant-col-xs-24:');
  if (start < 0 || !queries.length) {
    throw new Error('Missing responsive Grid columns');
  }

  const columns = base.slice(start).replaceAll('\n', '');
  const sizes = queries.map(query => {
    const match = /^\(min-width: (\d+)px\)\{\.ant-col-(\w+)-24:/.exec(query);
    if (!match) throw new Error('Unexpected Grid breakpoint');

    const [, width, size] = match;
    const rules = columns.replaceAll('-xs-', '-' + size + '-');
    if (query !== '(min-width: ' + width + 'px){' + rules + '}\n') {
      throw new Error('Unexpected Grid column rules for ' + size);
    }
    return [Number(width), size];
  });

  return { base, sizes, start };
}

// Cache only the unscoped template. Each grid applies its own media thresholds and prefix.
export function gridTemplateModule(recipe, stylesheet) {
  const { base, sizes, start } = gridColumns(stylesheet);

  return [
    recipe.header,
    '/** @type {string | undefined} */',
    'let cached;',
    '',
    '/** Expand the verified column rules on the first custom configuration. */',
    'export default function getCss() {',
    '  if (cached !== undefined) return cached;',
    '  const base = ' + JSON.stringify(base) + ';',
    '  const columns = base.slice(' + start + ').replaceAll("\\n", "");',
    '  const sizes = ' + JSON.stringify(sizes) + ';',
    '  let css = base;',
    '  for (const [width, size] of sizes) {',
    '    const rules = columns.replaceAll("-xs-", "-" + size + "-");',
    '    css += "@media (min-width: " + width + "px){" + rules + "}\\n";',
    '  }',
    '  cached = css;',
    '  return cached;',
    '}',
    ''
  ].join('\n');
}
