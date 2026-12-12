// Public inputs and DOM measurements shared by the React capture and the Svelte fixture.
export const reportRows = [{ key: 1, score: 2 }, { key: 2, score: 1 }];

/** Drops the role and Braille fields on update to check removal from retained elements. */
export function reportFields(updated: boolean) {
  const details = updated ? { 'aria-description': 'Revised' } : {
    'aria-description': 'Draft',
    'aria-braillelabel': 'Draft',
    'aria-brailleroledescription': 'Section'
  };
  const items = [
    { title: 'Inbox', href: '#inbox', role: updated ? undefined : 'link' as const, ...details },
    { title: 'Review', role: updated ? undefined : 'note' as const, ...details }
  ];
  const heading = updated ? {} : { 'aria-colindextext': 'Score column', 'aria-colindex': 1 };
  const cell = updated ? {} : { 'aria-colindextext': 'Score', 'aria-colindex': 1 };
  const row = updated ? {} : { 'aria-rowindextext': 'First result', 'aria-rowindex': 2 };
  return { details, items, heading, cell, row };
}

/** Reads attributes on their semantic owners without depending on popup or layout wrappers. */
export function readReportFields() {
  /** Preserves empty attributes while omitting absent ones from the snapshot. */
  function fields(element: Element | null, includeRole = true) {
    if (!element) throw new Error('Missing ARIA attribute owner');
    const names = [
      'aria-description', 'aria-braillelabel', 'aria-brailleroledescription', 'aria-sort',
      'aria-colindextext', 'aria-rowindextext', 'aria-colindex', 'aria-rowindex'
    ];
    if (includeRole) names.push('role');
    const present = names.filter(name => element.hasAttribute(name));
    return Object.fromEntries(present.map(name => [name, element.getAttribute(name)]));
  }

  const table = document.querySelector('#report');
  const first = table?.querySelector('tr[data-row-key="1"]');
  if (!table || !first) throw new Error('Missing report data');

  return {
    breadcrumb: fields(document.querySelector('nav.ant-breadcrumb')),
    links: Array.from(document.querySelectorAll('.ant-breadcrumb-link'), node => fields(node)),
    group: fields(document.querySelector('.ant-tag-checkable-group')),
    tag: fields(document.querySelector('#draft-tag')),
    checkable: fields(document.querySelector('#draft-check'), false),
    drawer: fields(document.querySelector('[aria-label="Details"]'), false),
    owner: fields(table),
    tables: Array.from(table.querySelectorAll('table'), node => fields(node)),
    header: fields(table.querySelector('thead tr')),
    columns: Array.from(table.querySelectorAll('thead th'), node => fields(node)),
    row: fields(first),
    cell: fields(first.querySelector('td'))
  };
}
