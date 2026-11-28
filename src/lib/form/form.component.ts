import FormRoot from './Form.svelte';
import FormItem from './FormItem.svelte';
import List from './FormList.svelte';
import ErrorList from './FormErrorList.svelte';
import Provider from './FormProvider.svelte';
import { useFormInstance } from './form-context';
import { useFormItemStatus } from './form-item-status';
import { useFormWatch } from './form-watch.svelte';
import { createForm, type FormInstance, type FormModel } from './form.model.svelte';
import type { FormValues } from './validation.engine';

/** Creates a model during component initialization or returns the supplied model unchanged. */
function useForm<Values extends FormValues = FormValues>(
  form?: FormModel<Values>
): [FormModel<Values>];
/** Reuses a structural form instance with its existing submission contract. */
function useForm<Values extends FormValues>(
  form: FormInstance<Values> | undefined
): [FormInstance<Values>];
function useForm<Values extends FormValues>(form?: FormInstance<Values>): [FormInstance<Values>] {
  // Form and its fields supply initial values for the declared schema after creation.
  const model = form ?? createForm<Values>({ initialValues: {} as Values });

  return [model];
}

const Item: typeof FormItem & { useStatus: typeof useFormItemStatus; } = Object.assign(
  FormItem,
  { useStatus: useFormItemStatus }
);
const Form: typeof FormRoot & {
  Item: typeof Item;
  List: typeof List;
  ErrorList: typeof ErrorList;
  useForm: typeof useForm;
  useFormInstance: typeof useFormInstance;
  useWatch: typeof useFormWatch;
  Provider: typeof Provider;
} = Object.assign(FormRoot, {
  Item,
  List,
  ErrorList,
  useForm,
  useFormInstance,
  useWatch: useFormWatch,
  Provider
});
type Form<Values extends FormValues> = FormRoot<Values>;

export default Form;
