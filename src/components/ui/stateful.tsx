import { Suspense, lazy, type ComponentProps } from 'react'
import { Button } from './button'

/**
 * The lazy door to `StatefulButtonImpl`. `motion` is about 35 KB gzipped and
 * every Log action is on a page that loads on demand, but one of them could
 * one day sit on Today; this keeps the package out of `index` whatever the
 * call site. Until the chunk lands the plain `Button` draws in its place,
 * same label, same handler, so a tap in the first 100 ms still logs.
 */
const Impl = lazy(() => import('./stateful-button'))

export function StatefulButton(props: ComponentProps<typeof Impl>) {
  // The fallback is a plain Button, which has no `holdMs` to receive.
  const { holdMs, ...plain } = props
  void holdMs
  return (
    <Suspense fallback={<Button {...plain} />}>
      <Impl {...props} />
    </Suspense>
  )
}
