import { Pagination, type PaginationItemType } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';

it('builds the window before suppressing unrelated page controls', () => {
  const { body } = render(Pagination, { props: {
    total: 200, current: 6, showSizeChanger: true,
    itemRender: { render(page, type, original) {
      if (type === 'jump-prev' || type === 'prev') return 0;
      if (type === 'jump-next') return [0, original];
      if (type === 'page' && page === 5) return null;
      return original;
    } },
    showTotal: { render: () => 0 },
    components: { sizeChanger: { render: () => undefined } }
  } });
  const markup = body.replace(/<!--[\s\S]*?-->/g, '').replace(/>\s+</g, '><');

  expect(markup).toMatch(/class="ant-pagination-total-text\b[^"]*">0<\/li>/);
  expect(markup).toMatch(/ant-pagination-item-4\b/);
  expect(markup).toMatch(/ant-pagination-item-7 ant-pagination-item-before-jump-next\b/);
  expect(markup).not.toMatch(/ant-pagination-item-5\b|ant-pagination-jump-prev\b/);
  expect(markup).not.toContain('data-ant-pagination-prev');
  expect(markup).toMatch(/ant-pagination-jump-next-custom-icon\b[^>]*>0<button/);
  expect(markup).toMatch(/data-ant-pagination-options[^>]*><\/li>/);
});

it('gives showTotal the empty range and omits hidden item and selector output', () => {
  const totals: Array<[number, [number, number]]> = [];
  const items: PaginationItemType[] = [];
  const { body } = render(Pagination, { props: {
    hideOnSinglePage: true, showSizeChanger: true,
    itemRender: { render(_page, type, original) {
      items.push(type);
      return original;
    } },
    showTotal: { render(total, range) {
      totals.push([total, range]);
      return 0;
    } }
  } });

  expect(totals).toEqual([[0, [0, 0]]]);
  expect(items).toEqual([]);
  expect(body).not.toContain('<nav');
});

it('resolves both jump results before applying jump visibility or boundary rules', () => {
  const calls: Array<[PaginationItemType, number]> = [];
  const { body } = render(Pagination, { props: {
    total: 200, showPrevNextJumpers: false, showLessItems: true,
    itemRender: { render(page, type, original) {
      if (type === 'jump-prev' || type === 'jump-next') calls.push([type, page]);
      return original;
    } }
  } });

  expect(calls).toEqual([['jump-prev', 1], ['jump-next', 4]]);
  expect(body).not.toMatch(/ant-pagination-jump-(prev|next)\b/);
});
