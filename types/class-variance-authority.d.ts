declare module 'class-variance-authority' {
  export type ClassValue =
    | string
    | number
    | boolean
    | undefined
    | null
    | ClassValue[]
    | Record<string, boolean | undefined | null>;

  type ConfigSchema = Record<string, Record<string, ClassValue>>;
  type ConfigVariants<T extends ConfigSchema> = {
    [Variant in keyof T]?: keyof T[Variant] | null | undefined;
  };
  type ConfigVariantsMulti<T extends ConfigSchema> = {
    [Variant in keyof T]?: keyof T[Variant] | (keyof T[Variant])[] | undefined;
  };
  type Config<T extends ConfigSchema> = {
    variants?: T;
    defaultVariants?: ConfigVariants<T>;
    compoundVariants?: (ConfigVariantsMulti<T> & {
      class?: ClassValue;
      className?: ClassValue;
    })[];
  };
  type Props<T extends ConfigSchema> = ConfigVariants<T> & {
    class?: ClassValue;
    className?: ClassValue;
  };

  export type VariantProps<Component extends (...args: never[]) => unknown> = Omit<
    Parameters<Component>[0] extends undefined ? never : NonNullable<Parameters<Component>[0]>,
    'class' | 'className'
  >;

  export function cva<T extends ConfigSchema>(
    base?: ClassValue,
    config?: Config<T>
  ): (props?: Props<T>) => string;
}
