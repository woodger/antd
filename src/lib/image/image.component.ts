import ImageRoot from './Image.svelte';
import PreviewGroup from './ImagePreviewGroup.svelte';

const Image: typeof ImageRoot & {
  PreviewGroup: typeof PreviewGroup;
} = Object.assign(ImageRoot, { PreviewGroup });
type Image = ImageRoot;

export default Image;
