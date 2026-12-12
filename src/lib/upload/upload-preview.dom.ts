// Ant Design 6.6.8; MIT, vendor/LICENSE.ant-design.
// Picture lists render local files without attaching a canvas to the page.
// Only raster previews borrow a blob URL. The caller owns the original file.
const previewSize = 200;

// GIFs keep their animation and SVGs are decoded from a data URL.
function readImageData(file: Blob) {
  return new Promise<string>(resolve => {
    const reader = new FileReader();
    reader.onload = () => resolve(typeof reader.result === 'string' ? reader.result : '');
    reader.onerror = reader.onabort = () => resolve('');
    reader.readAsDataURL(file);
  });
}

// Wait for the browser to decode the source before reading its dimensions.
function loadImage(source: string) {
  return new Promise<HTMLImageElement | undefined>(resolve => {
    const image = new Image();
    image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(undefined);
    image.src = source;
  });
}

// Center the image in the transparent square without changing its aspect ratio.
function drawPreview(context: CanvasRenderingContext2D, image: HTMLImageElement) {
  const { width, height } = image;
  const scale = previewSize / Math.max(width, height);
  const drawWidth = width > height ? previewSize : width * scale;
  const drawHeight = width > height ? height * scale : previewSize;
  const offsetX = (previewSize - drawWidth) / 2;
  const offsetY = (previewSize - drawHeight) / 2;

  context.drawImage(image, offsetX, offsetY, drawWidth, drawHeight);
}

// An empty result lets the list fall back to the file URL or its icon.
export async function previewImage(file: File | Blob): Promise<string> {
  if (!file.type?.startsWith('image/')) {
    return '';
  }
  if (file.type.startsWith('image/gif')) {
    return readImageData(file);
  }

  const canvas = document.createElement('canvas');
  canvas.width = previewSize;
  canvas.height = previewSize;
  const context = canvas.getContext('2d');
  if (!context) {
    return '';
  }

  const svg = file.type.startsWith('image/svg+xml');
  const source = svg ? await readImageData(file) : URL.createObjectURL(file);
  if (!source) {
    return '';
  }

  try {
    const image = await loadImage(source);
    if (!image) {
      return '';
    }

    drawPreview(context, image);
    return canvas.toDataURL();
  } finally {
    if (!svg) {
      URL.revokeObjectURL(source);
    }
  }
}
