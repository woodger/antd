// Derives public consumer types from Svelte component declarations and their binding contracts.
import type { Component, ComponentProps, createContext } from 'svelte';

// Matches the ComponentProps constraint, including components with narrower props and exports.
type Svelte5Component = Component<any, any>;
type SvelteContext<Value> = Readonly<ReturnType<typeof createContext<Value>>>;

/** Extracts Svelte component props or a createContext payload. Preserves a plain props object. */
export type GetProps<T extends object> = T extends SvelteContext<infer Value>
  ? Value
  : T extends Svelte5Component ? ComponentProps<T> : T;

/** Extracts a non-nullable prop, or the return type of its callable members in Return mode. */
export type GetProp<
  T extends object,
  PropName extends keyof GetProps<T>,
  Mode extends 'Default' | 'Return' = 'Default'
> = Mode extends 'Return'
  ? ReturnType<Extract<NonNullable<GetProps<T>[PropName]>, (...args: never[]) => unknown>>
  : NonNullable<GetProps<T>[PropName]>;

type PublicComponentExports<T extends Svelte5Component> = Omit<ReturnType<T>, '$on' | '$set'>;
type NativeElement<Props> = 'nativeElement' extends keyof Props
  ? NonNullable<Props['nativeElement']>
  : never;

type ComponentRef<
  T extends Svelte5Component,
  Props = ComponentProps<T>,
  Exports = PublicComponentExports<T>
> = 'ref' extends keyof Props
  ? NonNullable<Props['ref']>
  : keyof Exports extends never ? NativeElement<Props> : Exports;

/** Resolves bind:ref, then bind:this exports, then the bound nativeElement. */
export type GetRef<T extends Svelte5Component> = T extends Svelte5Component
  ? ComponentRef<T>
  : never;
