import {
  Transfer, TransferList, TransferSearch, type TransferFooterRenderer,
  type TransferListComponentProps, type TransferListRenderer, type TransferProps,
  type TransferSelectAllLabel
} from '@woodger/antd';
import { render } from 'svelte/server';
import { describe, expect, expectTypeOf, it } from 'vitest';
import TransferSectionRenderersRtl from '../../browser/fixtures/TransferSectionRenderersRtl.svelte';
import {
  readSearchLayout, searchLayoutProps, readTransferSectionMarkup,
  transferSectionProfiles, transferSectionRecords, transferSectionSsrResults
} from '../../browser/transfer/transfer-section-renderers-driver';
import reference from '../../reference/ant-design-transfer-section-renderers-reference.json';

type RecordType = typeof transferSectionRecords[number];

expectTypeOf<TransferProps<RecordType>['children']>()
  .toEqualTypeOf<TransferListRenderer<RecordType> | undefined>();
expectTypeOf<TransferListComponentProps<RecordType>['renderList']>()
  .toEqualTypeOf<TransferListRenderer<RecordType> | undefined>();
expectTypeOf<TransferProps<RecordType>['footer']>()
  .toEqualTypeOf<TransferFooterRenderer<RecordType> | undefined>();
expectTypeOf<TransferListComponentProps<RecordType>['footer']>()
  .toEqualTypeOf<TransferFooterRenderer<RecordType> | undefined>();

describe.each(transferSectionProfiles)('Transfer section renderers in %s', profile => {
  it.each(transferSectionSsrResults)('matches the React section with $mode', result => {
    const sample = reference.ssr.find(entry => entry.profile === profile && entry.mode === result.mode);
    if (!sample) {
      throw new Error(`Missing React Transfer renderers reference for ${profile}/${result.mode}`);
    }

    const calls: unknown[] = [];
    const footer: TransferFooterRenderer<RecordType> = { render(list, { direction }) {
      calls.push(['footer', direction, list.direction, list.dataSource.map(item => item.key),
        list.checkedKeys, Boolean(list.pagination), typeof list.handleFilter, typeof list.handleClear]);
      return result.footer;
    } };
    const renderList: TransferListRenderer<RecordType> = { render(info) {
      const rows = info.filteredRenderItems.map((row, index) =>
        [row.item === info.filteredItems[index], row.item.group, row.renderedText]);
      calls.push(['body', info.direction, info.filteredItems.map(item => item.key), rows,
        info.selectedKeys, 'checkedKeys' in info, 'handleFilter' in info, 'handleClear' in info]);
      return result.body;
    } };
    const label: TransferSelectAllLabel = ({ selectedCount, totalCount }) => {
      calls.push(['label', selectedCount, totalCount]);
      return totalCount;
    };
    const common = {
      dataSource: transferSectionRecords,
      showSearch: { defaultValue: 'Alpha' },
      pagination: { pageSize: 1 },
      disabled: false,
      showSelectAll: false,
      render(item: RecordType) {
        calls.push(['row', item.key]);
        return { label: item.title, value: item.title };
      },
      footer
    };
    const locale = { itemUnit: 'record', itemsUnit: 'records', notFoundContent: 'No records' };
    const standalone: TransferListComponentProps<RecordType> = {
      ...common, ...locale, prefixCls: 'ant-transfer', direction: 'left', titleText: '', renderList,
      selectAllLabel: label, checkedKeys: [0], classNames: {}, styles: {},
      handleFilter() {}, handleClear() {}, onItemSelect() {}, onItemSelectAll() {}, onScroll() {}
    };
    const transfer: TransferProps<RecordType> = {
      ...common, locale, selectedKeys: [0], children: renderList, selectAllLabels: [label, label]
    };

    const { body } = profile === 'rtl'
      ? render(TransferSectionRenderersRtl, { props: { transfer } })
      : render(TransferList<RecordType>, { props: standalone });

    expect(calls).toEqual(sample.calls);
    expect(readTransferSectionMarkup(body)).toEqual(sample.markup);
  });
});

it('matches Transfer search modifiers, body slots and the standalone placeholder', () => {
  const enabled = render(Transfer, { props: { ...searchLayoutProps, showSearch: true } });
  const hidden = render(Transfer, { props: searchLayoutProps });
  const standalone = render(TransferSearch);

  expect(readSearchLayout(enabled.body, hidden.body, standalone.body)).toEqual(reference.search);
});
