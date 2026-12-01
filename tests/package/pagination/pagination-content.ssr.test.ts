import type { PaginationContent, PaginationProps, RenderEmptyContent } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import Fixture from '../../browser/fixtures/PaginationContentFixtures.svelte';

it('renders structured pager icons and quick-jump confirmation on the server', () => {
  expectTypeOf<readonly RenderEmptyContent[]>().toExtend<PaginationContent>();
  expectTypeOf<PaginationProps['nextIcon']>().toEqualTypeOf<PaginationContent | undefined>();

  const markup = render(Fixture, { props: { simple: false } }).body.replace(/<!--.*?-->/g, '');

  expect(markup).toContain('Prev 0</button>');
  expect(markup).toContain('Next <em>Page</em> 0</button>');
  expect(markup).toContain('Jump 0</button>');
  expect(markup).toContain('Forward 0</button>');
  expect(markup).toContain('Go <strong data-go-mark="">First</strong> 0</button>');
});
