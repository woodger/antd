import { expectTypeOf } from 'vitest';
import { Form, createForm, type FormInstance, type FormModel } from '@woodger/antd';

type Values = { name: string; visits: number; };

const created = Form.useForm<Values>();
const [model] = created;
const supplied = createForm({ initialValues: { name: 'First seed', visits: 0 } });
const reused = Form.useForm(supplied);

expectTypeOf(created).toEqualTypeOf<[FormModel<Values>]>();
expectTypeOf(Form.useForm<Values>(undefined)).toEqualTypeOf<[FormModel<Values>]>();
expectTypeOf(reused).toEqualTypeOf<[FormModel<Values>]>();
expectTypeOf(model.submit()).toEqualTypeOf<void>();

model.setFieldValue('visits', 1);
// @ts-expect-error The created model retains the caller's field schema.
model.setFieldValue('visits', 'one');

/** Checks adoption of an instance that implements Form's structural contract. */
export function reuseFormInstance(instance: FormInstance<Values> | undefined) {
  const reused = Form.useForm(instance);

  expectTypeOf(reused).toEqualTypeOf<[FormInstance<Values>]>();
}
