// Factor repeated selectors and declarations at extraction time. The generated module needs
// no bundler hooks or browser APIs, and expands the template only for custom configurations.
const firstCode = 33;
const lastCode = 125; // Reserve ~~ for literal sibling selectors and text.
const maxTokens = 24;
const minimumSaving = 24;

// Rank sequences of CSS tokens by the number of characters a two-byte reference could save.
function repeatedFragments(css) {
  const words = css.match(/[A-Za-z0-9_]+|./gs) ?? [];
  const counts = new Map();

  for (let start = 0; start < words.length; start++) {
    let text = '';
    const end = Math.min(start + maxTokens, words.length);
    for (let index = start; index < end; index++) {
      text += words[index];
      if (text.length >= 6) counts.set(text, (counts.get(text) ?? 0) + 1);
    }
  }

  const candidates = [];
  for (const [text, count] of counts) {
    const saving = (text.length - 2) * (count - 1);
    if (saving > minimumSaving) candidates.push({ text, saving });
  }

  return candidates.sort((a, b) => b.saving - a.saving);
}

// Keep references separate from source text so later matches cannot consume an earlier code.
function encodeTemplate(css) {
  let parts = [css];
  const fragments = [];
  for (const { text } of repeatedFragments(css)) {
    const code = firstCode + fragments.length;
    if (code > lastCode) break;

    const next = [];
    let matches = 0;
    for (const part of parts) {
      if (typeof part !== 'string' || !part.includes(text)) {
        next.push(part);
        continue;
      }

      const [first, ...rest] = part.split(text);
      next.push(first);
      for (const tail of rest) next.push(code, tail);
      matches += rest.length;
    }

    // Earlier replacements can overlap the candidate, so count the remaining matches.
    if ((matches - 1) * (text.length - 2) > minimumSaving) {
      fragments.push(text);
      parts = next;
    }
  }

  const source = parts.map(part => typeof part === 'string'
    ? part.replaceAll('~', '~~')
    : '~' + String.fromCharCode(part));
  return { source: source.join(''), fragments };
}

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

// Store only invariant CSS in the module cache. Per-instance prefixes and tokens never enter it.
export function templateModule(recipe, stylesheet) {
  const grid = recipe.id === 'grid-responsive' ? gridColumns(stylesheet) : undefined;
  const { source, fragments } = encodeTemplate(grid?.base ?? stylesheet);
  const lines = [
    recipe.header,
    '/** @type {string | undefined} */',
    'let cached;',
    '',
    '/** Expand the verified stylesheet once, on the first custom configuration. */',
    'export default function getCss() {',
    '  if (cached !== undefined) return cached;',
    '  const fragments = ' + JSON.stringify(fragments) + ';',
    '  const source = ' + JSON.stringify(source) + ';',
    '  const base = source.replace(/~(.)/g, (_, code) =>',
    '    code === "~" ? "~" : fragments[code.charCodeAt(0) - ' + firstCode + ']);'
  ];
  if (grid) {
    lines.push(
      '  const columns = base.slice(' + grid.start + ').replaceAll("\\n", "");',
      '  const sizes = ' + JSON.stringify(grid.sizes) + ';',
      '  let css = base;',
      '  for (const [width, size] of sizes) {',
      '    const rules = columns.replaceAll("-xs-", "-" + size + "-");',
      '    css += "@media (min-width: " + width + "px){" + rules + "}\\n";',
      '  }',
      '  cached = css;'
    );
  }
  else {
    lines.push('  cached = base;');
  }
  return [...lines, '  return cached;', '}', ''].join('\n');
}
