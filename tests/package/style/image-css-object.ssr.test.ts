import { render } from 'svelte/server';
import { expect, test } from 'vitest';
import { Image } from '@woodger/antd';
import ImageCssObjects from '../../browser/fixtures/ImageCssObjects.svelte';
import source from '../../browser/fixtures/ant-design-image-css-object-reference.json'
  with { type: 'json' };

test('Image serializes CSS objects on thumbnails and keeps generated progress percentage', () => {
  const { body } = render(ImageCssObjects);

  const root = body.match(/probe-root[^>]*style="([^"]*)"/)?.[1];
  const image = body.match(/probe-image[^>]*style="([^"]*)"/)?.[1];
  expect(root).toContain('width:110px');
  expect(root).not.toContain('--probe-provider');
  expect(image).toContain('height:64px');
  expect(image).toContain('--probe-owner:local');
  expect(body).toMatch(/ant-image-progress-wrapper[^>]*style="[^"]*--probe-progress-owner:yes/);
  expect(body).toMatch(/ant-image-progress-rail[^>]*style="[^"]*--progress-percent:37%/);
  expect(body).toContain('aria-valuenow="37"');
});

test('Image CSS nulls clear generated declarations while keeping native img dimensions', () => {
  const { body } = render(Image, { props: {
    src: source.settings.images[0],
    width: 120,
    height: 80,
    preview: false,
    styles: { root: { width: null } },
    style: { height: null }
  } });

  expect(body).not.toContain('width:120px');
  expect(body.match(/height:80px/g)).toHaveLength(1);
  expect(body).toMatch(/<img[^>]*width="120"[^>]*height="80"/);
});
