// eslint-disable-next-line no-restricted-syntax -- the one place lazy is wrapped
import { Suspense, createElement, lazy } from "react"
import type { ComponentType, ReactNode } from "react"

type PropsOf<TComponent> =
  TComponent extends ComponentType<infer TProps> ? TProps : never

type NamedComponents<TModule> = {
  [TName in keyof TModule]: [PropsOf<TModule[TName]>] extends [never]
    ? never
    : TName
}[keyof TModule]

type LazyNamed<TComponent> = ComponentType<
  PropsOf<TComponent> & { loadingFallback?: ReactNode }
> & { preload: () => Promise<unknown> }

/**
 * Loads a named export on first render inside its own Suspense boundary, so
 * loading it never suspends the page around it; `loadingFallback` shows
 * meanwhile.
 */
export function lazyNamed<TModule, TName extends NamedComponents<TModule>>(
  importer: () => Promise<TModule>,
  name: TName
): LazyNamed<TModule[TName]> {
  type Loaded = { default: ComponentType<object> }
  let loading: Promise<Loaded> | undefined
  const load = () =>
    (loading ??= importer().then(
      (module) => ({ default: module[name] as ComponentType<object> }),
      (error: unknown) => {
        loading = undefined
        throw error
      }
    ))
  const Component = lazy(load)
  function LazyNamedComponent({
    loadingFallback = null,
    ...props
  }: { loadingFallback?: ReactNode } & object) {
    return createElement(
      Suspense,
      { fallback: loadingFallback },
      createElement(Component, props)
    )
  }
  return Object.assign(LazyNamedComponent, { preload: load }) as LazyNamed<
    TModule[TName]
  >
}
