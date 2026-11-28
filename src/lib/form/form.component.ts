import FormRoot from './Form.svelte';
import FormItem from './FormItem.svelte';
import List from './FormList.svelte';
import ErrorList from './FormErrorList.svelte';
import Provider from './FormProvider.svelte';
import { useFormInstance } from './form-context';
import { useFormItemStatus } from './form-item-status';
import { useFormWatch } from './form-watch.svelte';
import type { FormValues } from './validation.engine';

const Item: typeof FormItem & { useStatus: typeof useFormItemStatus; } = Object.assign(
  FormItem,
  { useStatus: useFormItemStatus }
);
const Form: typeof FormRoot & {
  Item: typeof Item;
  List: typeof List;
  ErrorList: typeof ErrorList;
  useFormInstance: typeof useFormInstance;
  useWatch: typeof useFormWatch;
  Provider: typeof Provider;
} = Object.assign(FormRoot, {
  Item,
  List,
  ErrorList,
  useFormInstance,
  useWatch: useFormWatch,
  Provider
});
type Form<Values extends FormValues> = FormRoot<Values>;

export default Form;
