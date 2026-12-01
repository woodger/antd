// Resolves Button's appearance, loading phase, and authored label content.
import type { Snippet } from 'svelte';
import type {
  ButtonColor,
  ButtonConfig,
  ButtonContent,
  ButtonLoading,
  ButtonType,
  ButtonVariant
} from './button.types';
const types: Record<ButtonType, readonly [ButtonColor | 'link', ButtonVariant]> = {
  default: ['default', 'outlined'],
  primary: ['primary', 'solid'],
  dashed: ['default', 'dashed'],
  text: ['default', 'text'],
  link: ['link', 'link']
};
// Applies the explicit pair before type and danger, then checks context. Ghost changes solid to
// outlined.
export function buttonAppearance(
  type?: ButtonType,
  danger = false,
  color?: ButtonColor,
  variant?: ButtonVariant,
  ghost = false,
  context?: Pick<ButtonConfig, 'color' | 'variant'>
): { color: ButtonColor | 'link'; variant: ButtonVariant; } {
  let parsed: readonly [ButtonColor | 'link', ButtonVariant];
  if (color && variant) {
    parsed = [color, variant];
  }
  else if (type || danger) {
    const pair = types[type || 'default'];
    parsed = danger ? ['danger', pair[1]] : pair;
  }
  else if (variant === 'solid') {
    parsed = ['primary', 'solid'];
  }
  else if (context?.color && context.variant) {
    parsed = [context.color, context.variant];
  }
  else if (context?.variant === 'solid') {
    parsed = ['primary', 'solid'];
  }
  else {
    parsed = ['default', 'outlined'];
  }
  return { color: parsed[0], variant: ghost && parsed[1] === 'solid' ? 'outlined' : parsed[1] };
}
// Distinguishes delayed loading from immediate indicator display.
export function buttonLoading(loading: ButtonLoading): { loading: boolean; delay: number; } {
  if (typeof loading === 'object' && loading !== null) {
    const delay = typeof loading.delay === 'number' ? loading.delay : 0;
    return { loading: delay <= 0, delay };
  }
  return { loading: Boolean(loading), delay: 0 };
}
// Treats numeric 0 as content and keeps missing values and false empty.
export function buttonHasContent(content: ButtonContent): boolean {
  return content !== undefined && content !== null && content !== false && content !== '';
}

/** Flattens arrays and joins adjacent text while counting authored children for CJK spacing. */
export function buttonLabel(value: readonly ButtonContent[]) {
  const parts: (string | number | Snippet)[] = [];
  let childCount = 0;
  let text: string | number | undefined;

  // An empty string can join a run but contributes no part on its own.
  function flushText() {
    if (text !== undefined && text !== '') {
      parts.push(text);
    }
    text = undefined;
  }

  // Nullish values and booleans separate runs. NaN remains a standalone rendered number.
  function visit(child: ButtonContent) {
    if (Array.isArray(child)) {
      for (const entry of child) {
        visit(entry);
      }
      return;
    }
    if (typeof child === 'string' || (typeof child === 'number' && !Number.isNaN(child))) {
      childCount++;
      text = text === undefined ? child : `${text}${child}`;
      return;
    }

    flushText();
    if (typeof child === 'function' || typeof child === 'number') {
      childCount++;
      parts.push(child);
    }
  }

  visit(value);
  flushText();
  return { parts, single: childCount === 1 };
}

// Recognizes exactly two ideographs in the supported range for autoInsertSpace.
export function buttonTwoCN(value: string): boolean {
  return /^[\u4E00-\u9FA5]{2}$/.test(value);
}
// Inserts a space only between two ideographs when the behavior is enabled.
export function buttonText(value: string, insert: boolean): string {
  return insert && buttonTwoCN(value) ? value.split('').join(' ') : value;
}
