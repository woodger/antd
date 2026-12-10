// Converts CSS time expressions into milliseconds for DOM effects driven by Web Animations.
// The browser resolves CSS units, arithmetic, and inherited values in the effect's own document.
const timePattern = /^([+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?)(ms|s)$/i;

/** Reads a single serialized CSS time, including the signed result of a calculation. */
function milliseconds(value: string): number | undefined {
  const parts = timePattern.exec(value);
  if (!parts) {
    return undefined;
  }

  const duration = Number(parts[1]) * (parts[2].toLowerCase() === 's' ? 1000 : 1);
  return Number.isFinite(duration) ? duration : undefined;
}

/** Resolves a CSS function without modifying the animated element's own styles. */
export function resolveMotionDurationExpression(node: Element, value: string): number | undefined {
  if (!value.includes('(')) {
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

  // A constant expression can be simplified by the CSS parser while the probe is still detached.
  const canonical = specified.startsWith('calc(') ? specified.slice(5, -1) : specified;
  const duration = milliseconds(canonical);
  if (duration !== undefined) {
    return Math.max(0, duration);
  }

  const view = document.defaultView;
  if (!node.isConnected || !view) {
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
    return milliseconds(view.getComputedStyle(probe).transitionDuration);
  }
  finally {
    probe.remove();
  }
}

/** Preserves numeric custom-property values and applies the caller's fallback when unresolved. */
export function readMotionDuration(node: Element, value: string, fallback: number): number {
  const token = value.trim();
  const parsed = Number.parseFloat(token) * (token.endsWith('ms') ? 1 : 1000);
  if (Number.isFinite(parsed) && parsed >= 0) {
    return parsed;
  }

  return resolveMotionDurationExpression(node, token) ?? fallback;
}
