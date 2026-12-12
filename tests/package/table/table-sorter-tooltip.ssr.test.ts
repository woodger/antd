import { render } from 'svelte/server';
import { Table } from '@woodger/antd';
import { expect, it } from 'vitest';
import registry from '../../porting-registry';
import Fixture from '../../browser/fixtures/TableSorterTooltipFixture.svelte';
import contentSource from '../../browser/fixtures/ant-design-table-sorter-tooltip-content-reference.json';
import source from '../../browser/fixtures/ant-design-table-sorter-tooltip-reference.json';

it('matches the pinned archive for the independent sorter tooltip states', () => {
  const { version, revision, archiveSha256 } = registry.upstream;
  expect(source.reference).toMatchObject({ version, revision, archiveSha256, repeat: 2 });
  expect(source.cases).toHaveLength(14);
  expect(source.cases.reduce((count, entry) => count + entry.states.length, 0)).toBe(50);
  expect(contentSource.reference).toMatchObject({ version, revision, repeat: 2 });
});

it.each(['default', 'disabled', 'icon-target'])(
  'renders the %s sort button without mounting a closed tooltip',
  profileId => {
    const { body } = render(Fixture, { props: { profileId } });

    expect(body.match(/<button\b/g)).toHaveLength(1);
    expect(body).toContain('ant-table-column-sorter');
    expect(body).not.toContain('role="tooltip"');
    const descriptionId = body.match(/<button\b[^>]*aria-describedby="([^"]+)"/)?.[1];
    expect(descriptionId).toBeTruthy();
    expect(body).toContain(
      `<span id="${descriptionId}" role="note" aria-label="Ascending" hidden=""></span>`
    );
  }
);

it('renders the initial controlled hint hidden for hydration', () => {
  const { body } = render(Fixture, { props: { profileId: 'controlled' } });

  expect(body.match(/<button\b/g)).toHaveLength(1);
  expect(body).toContain('role="tooltip" popover="manual" hidden=""');
  expect(body).toContain('Ascending');
  expect(body).toContain('ant-table-column-sorters-tooltip-target-sorter');
});

for (const target of ['full-header', 'sorter-icon'] as const) {
  it.each([undefined, true])(`renders a titleless ${target} body with open=%s`, open => {
    let calls = 0;
    const popup = {
      render() {
        calls += 1;
        return 'Direct sorter help';
      }
    };
    const showSorterTooltip = {
      target, title: null, defaultOpen: true, popup, ...(open === undefined ? {} : { open })
    };

    const row = { key: 0, score: 2 };
    const { body } = render(Table<typeof row>, {
      props: {
        columns: [{
          title: 'Score', dataIndex: 'score', sorter: (left, right) => left.score - right.score
        }],
        dataSource: [row],
        pagination: false,
        showSorterTooltip
      }
    });

    expect(calls).toBe(open === true ? 1 : 0);
    expect(body).toContain('ant-table-column-sorter');
    expect(body.includes('role="tooltip" popover="manual" hidden=""')).toBe(open === true);
    expect(body).not.toContain('Direct sorter help');
  });
}
