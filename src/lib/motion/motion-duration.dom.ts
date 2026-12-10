// Converts CSS time expressions into milliseconds for DOM effects driven by Web Animations.
// The browser resolves CSS units, arithmetic, and inherited values in the effect's own document.
import { parseCssDuration, parseCssTime } from './motion-duration.engine';

/** Resolves CSS functions, comments, and escapes without changing the animated element's styles. */
export function resolveMotionDurationExpression(node: Element, value: string): number | undefined {
  if (!value.includes('(') && !value.includes('/*') && !value.includes('\\')) {
    return undefined;
  }

  const document = node.ownerDocument;
  const probe = document.createElement('span');
  const style = probe.style;
  style.transitionDuration = value;
  const specified = style.transitionDuration;
  if (!specified) {
    return undefined;
  }

  // The CSS parser can normalize literals and simplify constant expressions while detached.
  const canonical = specified.startsWith('calc(') ? specified.slice(5, -1) : specified;
  const duration = parseCssTime(canonical);
  if (duration !== undefined) {
    return Math.max(0, duration);
  }

  const view = document.defaultView;
  if (!specified.includes('(') || !node.isConnected || !view) {
    return undefined;
  }

  // Relative units and variables need a computed style in the same scope as the effect.
  style.removeProperty('transition-duration');
  style.setProperty('all', 'unset', 'important');
  style.setProperty('display', 'none', 'important');
  style.setProperty('animation-name', 'none', 'important');
  style.setProperty('transition-property', 'none', 'important');
  style.setProperty('transition-duration', specified, 'important');
  node.append(probe);
  try {
    return parseCssTime(view.getComputedStyle(probe).transitionDuration);
  }
  finally {
    probe.remove();
  }
}

/** Preserves numeric custom-property values and applies the caller's fallback when unresolved. */
export function readMotionDuration(node: Element, value: string, fallback: number): number {
  const token = value.trim();
  const duration = parseCssDuration(token) ?? resolveMotionDurationExpression(node, token);
  if (duration !== undefined) {
    return duration;
  }

  const parsed = Number.parseFloat(token) * (token.endsWith('ms') ? 1 : 1000);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}
