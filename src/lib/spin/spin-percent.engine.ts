/** Initial usePercent buckets; after the last threshold the value no longer grows. */
export function advanceSpinPercent(percent: number) {
  for (const [limit, step] of [[30, 0.05], [70, 0.03], [96, 0.01]]) {
    if (percent <= limit) {
      return percent + (100 - percent) * step;
    }
  }
  return percent;
}

// Translate bounded progress into the dash pattern of the spinner ring.
export function spinProgress(percent: number) {
  const value = Math.max(Math.min(percent, 100), 0);
  const circumference = 80 * Math.PI;

  return {
    value,
    offset: String(circumference / 4),
    dash: `${circumference * value / 100} ${circumference * (100 - value) / 100}`
  };
}
