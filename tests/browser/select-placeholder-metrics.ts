/** Reads the rendered hint, including the element boundary and the search visibility state. */
export function readSelectPlaceholder(host: Element) {
  const hint = host.querySelector('.ant-select-placeholder');
  if (!hint) {
    return null;
  }

  return {
    text: hint.textContent,
    marker: hint.querySelector('[data-placeholder-marker]')?.localName ?? null,
    visible: getComputedStyle(hint).visibility !== 'hidden'
  };
}

/** Only scalar hints become native attributes. A replacement editor can supply its own text. */
export function expectedNativePlaceholder(
  content: string, hint: ReturnType<typeof readSelectPlaceholder>, sourceAttribute: string | null
) {
  return content === 'text' || content === 'zero' ? hint?.text ?? sourceAttribute : null;
}
