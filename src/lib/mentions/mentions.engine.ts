// Streamlines Mentions variants and calculates text changes around the carriage.
import type { MentionsConfig, MentionsEntity, MentionsOption } from './mentions.types';
import type { PopupSourceAlign } from '../popup/popup-position.engine';

/** KeywordTrigger placements from rc-mentions 1.12.0 (MIT, vendor/LICENSE.rc-mentions). */
export const mentionPopupPlacements = {
  bottomRight: { points: ['tl', 'br'], offset: [0, 4], overflow: { adjustX: 1, adjustY: 1 } },
  bottomLeft: { points: ['tr', 'bl'], offset: [0, 4], overflow: { adjustX: 1, adjustY: 1 } },
  topRight: { points: ['bl', 'tr'], offset: [0, -4], overflow: { adjustX: 1, adjustY: 1 } },
  topLeft: { points: ['br', 'tl'], offset: [0, -4], overflow: { adjustX: 1, adjustY: 1 } }
} satisfies Record<string, PopupSourceAlign>;

// Locate the last matching trigger when several mention prefixes are enabled.
export function getMentionMeasure(text: string, prefixes: readonly string[]) {
  return prefixes.reduce((last, prefix) => {
    const location = text.lastIndexOf(prefix);
    return location > last.location ? { location, prefix } : last;
  }, { location: -1, prefix: '' });
}
// Disallow a separator inside the active mention query.
export function validateMentionSearch(text: string, split = ' ') {
  return !split || !text.includes(split);
}
/** Empty importance participates in the search in the same way as absent. */
export function filterMentionOption(text: string, option: MentionsOption) {
  const value = option.value ?? '';
  return value.toLowerCase().includes(text.toLowerCase());
}

export interface MentionMenuRow {
  option: MentionsOption;
  menuKey: string;
  domKey: string;
}

/** Saves the original selection key and gives each repetition its own key Svelte. */
export function buildMentionMenuRows(options: readonly MentionsOption[]): MentionMenuRow[] {
  const occurrences = new Map<string, number>();
  const rows: MentionMenuRow[] = [];
  for (const option of options) {
    const menuKey = String(option.key ?? option.value);
    const occurrence = occurrences.get(menuKey) ?? 0;
    occurrences.set(menuKey, occurrence + 1);
    rows.push({ option, menuKey, domKey: `${menuKey}:${occurrence}` });
  }
  return rows;
}

/** Counts reusable text after the caret without consuming part of a separator. */
function getSuffixOverlap(existingSuffix: string, suggestedSuffix: string, split: string) {
  if (split && existingSuffix.startsWith(split)) {
    return 0;
  }

  const overlapLimit = Math.min(existingSuffix.length, suggestedSuffix.length);
  let matchedLength = 0;
  let separatorEnd = 0;
  while (matchedLength < overlapLimit) {
    if (
      matchedLength >= separatorEnd &&
      split.length > 1 &&
      existingSuffix.startsWith(split, matchedLength)
    ) {
      separatorEnd = matchedLength + split.length;
    }

    const existingCharacter = existingSuffix[matchedLength];
    const suggestedCharacter = suggestedSuffix[matchedLength];
    if (existingCharacter.toLowerCase() !== suggestedCharacter.toLowerCase()) {
      break;
    }

    matchedLength++;
  }

  return matchedLength < separatorEnd ? separatorEnd - split.length : matchedLength;
}

/** Inserts the selected value with complete separators and a UTF-16 caret offset. */
export function replaceMention(
  text: string,
  { location, prefix, target, selectionStart, split }: {
    location: number;
    prefix: string;
    target: string;
    selectionStart: number;
    split: string;
  }
) {
  let before = text.slice(0, location);
  if (split && before.endsWith(split)) {
    before = before.slice(0, -split.length);
  }
  if (before) {
    before += split;
  }

  const existingSuffix = text.slice(selectionStart);
  const suggestedSuffix = target.slice(selectionStart - location - prefix.length);
  const suffixOverlap = getSuffixOverlap(existingSuffix, suggestedSuffix, split);
  let rest = existingSuffix.slice(suffixOverlap);
  if (split && rest.startsWith(split)) {
    rest = rest.slice(split.length);
  }

  const head = `${before}${prefix}${target}${split}`;
  return { text: head + rest, selection: head.length };
}

// Extract prefix and value pairs from the configured token boundaries.
export function getMentions(value = '', {
  prefix = '@',
  split = ' '
}: MentionsConfig = {}): MentionsEntity[] {
  const prefixes = typeof prefix === 'string' ? [prefix] : prefix;
  return value.split(split).flatMap(part => {
    const token = prefixes.find(item => part.startsWith(item));
    const text = token === undefined ? '' : part.slice(token.length);
    return token !== undefined && text ? [{ prefix: token, value: text }] : [];
  });
}
