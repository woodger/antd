import { Splitter } from '@woodger/antd';
import { render } from 'svelte/server';
import { expect, it } from 'vitest';
import SplitterPanelFixtures from '../../browser/fixtures/SplitterPanelFixtures.svelte';
import registry from '../../porting-registry';
import reference from '../../reference/ant-design-splitter-panels-reference.json';

it('exposes the pinned Panel member and renders a standalone declaration without panel content', () => {
  expect(reference.source).toMatchObject({
    version: registry.upstream.version,
    revision: registry.upstream.revision,
    archiveSha256: registry.upstream.archiveSha256,
    bundle: 'package/dist/antd.min.js'
  });
  expect(Object.hasOwn(Splitter, 'Panel')).toBe(true);
  expect(typeof Splitter.Panel).toBe(reference.api.panel);

  const { body } = render(Splitter.Panel, { props: { children: 'Standalone' } });

  expect(body.replaceAll(/<!--[\s\S]*?-->/g, '')).toBe(reference.api.standalone);
});

it.each(['local', 'controlled'] as const)('renders %s panel declarations on the server', mode => {
  const expected = reference.ssr[mode];
  const { body: markup } = render(SplitterPanelFixtures, { props: {
    controlled: mode === 'controlled'
  } });
  const body = markup.replaceAll(/<!--[\s\S]*?-->/g, '');
  const panels = body.match(/<div\b[^>]*class="ant-splitter-panel [^"]*"[^>]*>/g) ?? [];

  expect(panels).toHaveLength(expected.length);
  for (const [index, panel] of expected.entries()) {
    const element = panels[index];
    expect(element).toContain(`declared-panel-${panel.id}`);
    expect(element).toContain(`flex-basis:${panel.basis};flex-grow:${panel.grow}`);
    expect(element).toContain(`background-color:${panel.background}`);
    expect(body).toContain(`data-declared-label="${panel.id}">${panel.label}</strong>`);
    expect(body).toContain(`value="${panel.draft}"`);
  }
  expect(body).toContain('splitter-input-2 splitter-has-children');
  expect(body).toContain('<output aria-label="Panel events">[]</output>');
});

it('uses the explicit items array even when it is empty', () => {
  const { body } = render(SplitterPanelFixtures, { props: { source: 'empty' } });

  expect(body).toContain('splitter-input-0');
  expect(body).not.toContain('data-ant-splitter-panel-declarations');
  expect(body).not.toContain('data-declared-label');
});

it.each(['panels', 'items'] as const)('renders composed %s and the dragger before measurement', source => {
  const { body } = render(SplitterPanelFixtures, { props: { composed: true, source } });
  const markup = body.replaceAll(/<!--[\s\S]*?-->/g, '');

  expect(markup).toContain('Panel 0: <strong data-declared-label="alpha">Alpha</strong>');
  expect(markup).toContain('Panel 0: <strong data-declared-label="beta">Beta</strong>');
  expect(markup).toContain('0 <strong data-splitter-fragment="Drag">Drag</strong>');
  expect(markup).not.toMatch(/data-splitter-fragment="(?:Fold|Expand)"/);
});

it('collects nested panels only for their own splitter', () => {
  const { body } = render(SplitterPanelFixtures, { props: { nested: true } });

  expect(body.match(/data-ant-splitter-panel-declarations=/g)).toHaveLength(2);
  expect(body.match(/role="separator"/g)).toHaveLength(2);
  expect(body).toContain('splitter-input-2');
  expect(body).toContain('flex-basis:25%;flex-grow:0');
  expect(body).toContain('Inner start');
  expect(body).toContain('Inner end');
});
