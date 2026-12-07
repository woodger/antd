/** Reads the existing slots and authored fragments in both runtime renderers. */
export function readStepsContent() {
  const rows = document.querySelectorAll('[data-step-content-fixture] .ant-steps > .ant-steps-item');

  /** Keeps an absent slot distinct from a slot containing empty text. */
  function readSlot(item: Element, name: string) {
    const element = item.querySelector(`.ant-steps-item-${name}`);
    if (!element) {
      return null;
    }

    const number = name === 'icon' && element.querySelector('.ant-steps-item-icon-number');
    return {
      text: number ? number.textContent : element.textContent,
      fragments: [...element.querySelectorAll('[data-step-content-fragment]')].map(node => node.localName)
    };
  }

  return [...rows].map(row => ({
    title: readSlot(row, 'title'),
    subtitle: readSlot(row, 'subtitle'),
    content: readSlot(row, 'content'),
    icon: readSlot(row, 'icon')
  }));
}
