/** Reads the ordered authored fragments and text in each of the three Empty slots. */
export function readEmptyContent() {
  const root = document.querySelector('[data-empty-content-fixture] .ant-empty');

  return ['image', 'description', 'footer'].map(slot => {
    const element = root?.querySelector(`.ant-empty-${slot}`);
    if (!element) {
      return null;
    }

    const fragments = [...element.querySelectorAll('[data-empty-fragment]')];
    return {
      text: element.textContent,
      fragments: fragments.map(node => [node.localName, node.getAttribute('data-empty-fragment')])
    };
  });
}
