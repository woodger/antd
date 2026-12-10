// Converts CSS time literals to milliseconds independently of the DOM.
const timePattern = /^([+-]?(?:\d*\.)?\d+(?:e[+-]?\d+)?)(ms|s)$/i;

/** Reads a CSS time, including signed values produced by calculations. */
export function parseCssTime(value: string): number | undefined {
  const parts = timePattern.exec(value.trim());
  if (!parts) {
    return undefined;
  }

  const unit = parts[2].toLowerCase();
  const duration = Number(parts[1]) * (unit === 's' ? 1000 : 1);
  return Number.isFinite(duration) ? duration : undefined;
}

/** Accepts non-negative time literals for CSS duration properties. */
export function parseCssDuration(value: string): number | undefined {
  const duration = parseCssTime(value);
  return duration !== undefined && duration >= 0 ? Math.max(0, duration) : undefined;
}
