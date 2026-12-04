import type { BreadcrumbMenuItem, BreadcrumbMenuProps, DropdownClickInfo } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, expectTypeOf, it } from 'vitest';
import BreadcrumbMenuFixtures from '../../browser/fixtures/BreadcrumbMenuFixtures.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-breadcrumb-menu-reference.json';
import triggers from '../../reference/ant-design-breadcrumb-trigger-reference.json';

it('pins menu configuration evidence to the published Ant Design archive', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });
  expect(triggers.reference).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision
  });
  expect(triggers.reference.archives.at(-1)?.sha256).toBe(registry.upstream.archiveSha256);
});

it('renders the closed menu with its initial selection and no callbacks during SSR', () => {
  expectTypeOf<BreadcrumbMenuProps['onClick']>().toEqualTypeOf<BreadcrumbMenuItem['onClick']>();
  expectTypeOf<NonNullable<BreadcrumbMenuProps['onClick']>>()
    .toEqualTypeOf<(info: DropdownClickInfo) => void>();

  const { body: markup } = render(BreadcrumbMenuFixtures);
  const body = markup.replace(/<!--[\s\S]*?-->/g, '');
  const popup = body.match(/<div\b[^>]*data-ant-dropdown-popup="[^"]*"[^>]*>/)?.[0];
  const selected = body.match(/<a\b[^>]*data-command="direct"[^>]*>/)?.[0];
  const title = body.match(/<a\b[^>]*data-trail-title="parent"[^>]*>[^]*?<\/a>/)?.[0];

  expect(body).toContain('href="#parent"');
  expect(title).toContain('Parent');
  expect(title).not.toContain('breadcrumb-arrow');
  expect(body).toContain('breadcrumb-arrow');
  expect(popup).toContain('hidden=""');
  expect(selected).toContain(`href="${reference.initial.href}"`);
  expect(selected).toContain('ant-dropdown-menu-item-selected');
  expect(body).toContain('role="separator"');
  expect(body).toContain('aria-label="Breadcrumb menu events">[]</output>');
});
