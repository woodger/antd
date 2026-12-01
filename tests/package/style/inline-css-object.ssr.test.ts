import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import AvatarCssObjects from '../../browser/fixtures/AvatarCssObjects.svelte';
import BadgeCssObjects from '../../browser/fixtures/BadgeCssObjects.svelte';
import SkeletonCssObjects from '../../browser/fixtures/SkeletonCssObjects.svelte';

test('Avatar and AvatarGroup render CSS objects before the overflow portal opens', () => {
  const { body } = render(AvatarCssObjects);

  expect(body).toContain('font-weight:600');
  expect(body).toContain('width:32px');
  expect(body).toContain('--probe-owner:group');
  expect(body).not.toContain('[object Object]');
});

test('Badge renders CSS objects on its native root, counted indicator, Snippet and Ribbon', () => {
  const { body } = render(BadgeCssObjects);

  expect(body).toContain('box-shadow:0 0 0 1px #228833 inset');
  expect(body).toContain('--probe-badge:custom');
  expect(body).toContain('background:#456789');
  expect(body).not.toContain('[object Object]');
});

test('Skeleton renders CSS objects on its separate host, placeholder and primitives', () => {
  const { body } = render(SkeletonCssObjects);

  expect(body).toContain('outline-offset:11px;--probe-host:local');
  expect(body).toContain('--probe-context:yes');
  expect(body).toContain('line-height:34px');
  expect(body).not.toContain('[object Object]');
});
