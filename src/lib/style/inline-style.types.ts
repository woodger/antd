export type CSSPropertyValue = string | number | null | undefined;

type DOMStringStyleKey = {
  [Key in keyof CSSStyleDeclaration]-?: CSSStyleDeclaration[Key] extends string ? Key : never
}[keyof CSSStyleDeclaration];
type DOMStyleKey = Exclude<Extract<DOMStringStyleKey, string>, 'cssText' | 'cssFloat'> | 'float';
type WebkitStyleKey = Extract<DOMStyleKey, `webkit${string}`> extends `webkit${infer Tail}`
  ? `Webkit${Tail}` : never;
type KnownCSSProperties = Readonly<Partial<Record<DOMStyleKey | WebkitStyleKey, CSSPropertyValue>>>;
type CustomStyleKey = `--${string}` | `Webkit${string}` | `Moz${string}` | `ms${string}` | `O${string}`;

/** Named CSS properties accept interfaces. Custom properties use the CSS variable name. */
export type CSSProperties = KnownCSSProperties
  | (KnownCSSProperties & Readonly<Partial<Record<CustomStyleKey, CSSPropertyValue>>>);

export type CSSStyle = string | CSSProperties | null;
