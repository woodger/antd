import FormItemRoot from './FormItem.svelte';
import { useFormItemStatus } from './form-item-status';

const FormItem: typeof FormItemRoot & { useStatus: typeof useFormItemStatus } =
  Object.assign(FormItemRoot, { useStatus: useFormItemStatus });
type FormItem = FormItemRoot;

export default FormItem;
