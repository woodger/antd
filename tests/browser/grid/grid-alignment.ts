// The React snapshots use flex-start/end. CSSOM can serialize these as flow-start/end.
interface GridSample {
  row: Record<string, string>;
}

/** Resolve only the reference row's flex alignment in the test browser, leaving actual CSS intact. */
export function resolveGridAlignment(samples: GridSample[]) {
  const probe = document.createElement('div');
  probe.style.all = 'initial';
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.display = 'flex';
  document.body.append(probe);

  try {
    const computed = getComputedStyle(probe);
    for (const { row } of samples) {
      if (row.display !== 'flex') continue;

      for (const property of ['align-items', 'justify-content']) {
        const value = row[property];
        if (value !== 'flex-start' && value !== 'flex-end') continue;

        probe.style.setProperty(property, value);
        row[property] = computed.getPropertyValue(property);
      }
    }
    return samples;
  }
  finally {
    probe.remove();
  }
}
