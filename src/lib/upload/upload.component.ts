import UploadRoot from './Upload.svelte';
import Dragger from './UploadDragger.svelte';
import { UPLOAD_LIST_IGNORE } from './upload.engine';

const Upload: typeof UploadRoot & {
  Dragger: typeof Dragger;
  LIST_IGNORE: typeof UPLOAD_LIST_IGNORE;
} = Object.assign(UploadRoot, { Dragger, LIST_IGNORE: UPLOAD_LIST_IGNORE } as const);
type Upload<T = unknown> = UploadRoot<T>;

export default Upload;
