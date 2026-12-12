// Reconstruct the React item's width without reading the Svelte menu or its styles.
interface MenuIconMetrics {
  fontFamily: string;
  fontSize: string;
  fontWeight: string;
  minWidth: string;
  widthWithoutIcon: number;
  archivedIconWidth: number;
}

/** Let CSSOM serialize both the archived width and the system font's current star advance. */
export function measureMenuIconWidth(metrics: MenuIconMetrics) {
  const probe = document.createElement('span');
  probe.style.all = 'initial';
  probe.style.position = 'fixed';
  probe.style.visibility = 'hidden';
  probe.style.display = 'inline-flex';
  probe.style.width = 'max-content';
  probe.style.paddingLeft = `${metrics.widthWithoutIcon}px`;
  probe.style.boxSizing = 'border-box';
  probe.style.fontFamily = metrics.fontFamily;
  probe.style.fontSize = metrics.fontSize;
  probe.style.fontWeight = metrics.fontWeight;

  const icon = document.createElement('span');
  icon.style.display = 'inline-flex';
  icon.style.minWidth = metrics.minWidth;
  icon.textContent = '★';
  probe.append(icon);
  document.body.append(probe);

  try {
    const width = getComputedStyle(probe).width;
    icon.style.width = `${metrics.archivedIconWidth}px`;
    const archivedWidth = getComputedStyle(probe).width;

    return { width, archivedWidth };
  }
  finally {
    probe.remove();
  }
}
