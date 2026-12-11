import type { Snippet } from 'svelte';
import type { RenderEmptyContent } from '../types';
import type { NamePath } from './form-store.engine';
import type { ValidationRule } from './validation.engine';
import type { FormFieldMessages, FormValidationMessage } from './validation-messages.types';

/** The index sets the current path, the key preserves an instance of the string when reshuffled. */
export interface FormListFieldData {
  name: number;
  key: number;
}

export interface FormListOperation {
  /** Without insertIndex adds at the end; the missing defaultValue remains undefined. */
  add(defaultValue?: unknown, insertIndex?: number): void;
  remove(index: number | readonly number[]): void;
  /** Moves the line with the key; the wrong indices do not change the list. */
  move(from: number, to: number): void;
}

export interface FormListMeta extends FormFieldMessages {
  errors: readonly string[];
  warnings: readonly string[];
}

export interface FormListRenderer {
  /** Формирует содержимое списка с текущими индексами, ключами и сообщениями. */
  render: (
    fields: FormListFieldData[],
    operation: FormListOperation,
    meta: FormListMeta
  ) => RenderEmptyContent;
}

/** The list rule uses the previous Svelte validator(value, values), only custom validation. */
export interface FormListRule {
  validator: NonNullable<ValidationRule['validator']>;
  message?: FormValidationMessage;
  /** Warning is displayed in meta.warnings and does not block submit. */
  warningOnly?: boolean;
  /** Participates only in these control events when the list is edited. */
  validateTrigger?: ValidationRule['validateTrigger'];
}

/** Manages the array in the nearest Form; the nested name is counted from the parent record FormList. */
export interface FormListProps {
  /** Prefix FormErrorList inside the list; empty/undefined inherits ConfigProvider. */
  prefixCls?: string;
  name: NamePath;
  /** Form initialValues has priority; the value is copied and involved in reset. */
  initialValue?: readonly unknown[];
  rules?: readonly FormListRule[];
  /** Like each on field.key. Bindings models take a full path from the root Form. */
  children: Snippet<[FormListFieldData[], FormListOperation, FormListMeta]> | FormListRenderer;
}
