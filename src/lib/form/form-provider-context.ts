// Tracks the forms mounted in each provider subtree. The registry keeps its identity until a
// named registration changes. Delivery selects listeners together and reads each registry
// when its listener runs.
import { getContext, setContext } from 'svelte';
import type { FormFieldSnapshot, FormInstance } from './form.model.svelte';
import type { FormProviderForms, FormProviderProps, FormProviderRefs, FormRef } from './form.types';
import type { FormValues } from './validation.engine';

type FormChangeHandler = (name: string | undefined, changedFields: FormFieldSnapshot[]) => void;
type FormFinishHandler = (name: string | undefined, values: FormValues) => void;

interface FormProviderContext {
  registerForm(
    name: string | undefined, form: FormInstance<FormValues>, ref: FormRef<FormValues>
  ): () => void;
  captureChangeHandler(): FormChangeHandler;
  captureFinishHandler(): FormFinishHandler;
}

interface NamedForm {
  form: FormInstance<FormValues>;
  ref: FormRef<FormValues>;
}

const formProviderKey = Symbol('ant-design-form-provider');

/** Reads the nearest scope without creating a registry for standalone forms. */
export function useFormProvider() {
  return getContext<FormProviderContext | undefined>(formProviderKey);
}

/** Provides a registry that also forwards registration and events to enclosing scopes. */
export function provideFormProvider(getProps: () => FormProviderProps) {
  const parent = useFormProvider();
  const registrations = new Map<string, Set<NamedForm>>();
  let snapshot: { forms: FormProviderForms; refs: FormProviderRefs; } = {
    forms: {}, refs: Object.create(null)
  };

  /** Publishes both parts of a named registration and leaves older snapshots intact. */
  function updateNamedForm(name: string, entry?: NamedForm) {
    const refs: Partial<Record<string, FormRef<FormValues>>> = Object.assign(
      Object.create(null), snapshot.refs
    );
    if (entry) {
      refs[name] = entry.ref;
      snapshot = { forms: { ...snapshot.forms, [name]: entry.form }, refs };
      return;
    }

    const forms = { ...snapshot.forms };
    delete forms[name];
    delete refs[name];
    snapshot = { forms, refs };
  }

  /** Keeps the latest registration for a name and restores any still-mounted predecessor. */
  function registerNamedForm(name: string, entry: NamedForm) {
    const existing = registrations.get(name);
    const entries = existing ?? new Set<NamedForm>();
    if (!existing) {
      registrations.set(name, entries);
    }
    entries.add(entry);
    updateNamedForm(name, entry);

    /** Releases just this registration, even if another Form has since claimed the name. */
    return () => {
      const wasCurrent = [...entries].at(-1) === entry;
      entries.delete(entry);
      if (!wasCurrent) {
        return;
      }

      const remaining = [...entries].at(-1);
      if (!remaining) {
        registrations.delete(name);
      }
      updateNamedForm(name, remaining);
    };
  }

  setContext<FormProviderContext>(formProviderKey, {
    /** An unnamed form still sends events, but never occupies an entry in the registry. */
    registerForm(name, form, ref) {
      const remove = name ? registerNamedForm(name, { form, ref }) : undefined;
      const removeAncestor = parent?.registerForm(name, form, ref);

      /** Releases the registration at each level that observed it. */
      return () => {
        remove?.();
        removeAncestor?.();
      };
    },
    /** Selects all listeners before an inner listener can update an enclosing provider. */
    captureChangeHandler() {
      const props = getProps();
      const onFormChange = props.onFormChange;
      const notifyParent = parent?.captureChangeHandler();

      /** Shares the edited fields and reads each registry when its listener runs. */
      return (name, changedFields) => {
        onFormChange?.call(props, name, { changedFields, ...snapshot });
        notifyParent?.(name, changedFields);
      };
    },
    /** Selects the listeners once the successful submission is ready to be delivered. */
    captureFinishHandler() {
      const props = getProps();
      const onFormFinish = props.onFormFinish;
      const notifyParent = parent?.captureFinishHandler();

      /** Shares the submitted values and reads each registry when its listener runs. */
      return (name, values) => {
        onFormFinish?.call(props, name, { values, ...snapshot });
        notifyParent?.(name, values);
      };
    }
  });
}
