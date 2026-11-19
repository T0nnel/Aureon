export function DynamicBackground() {
  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-x-0 top-0 z-0 h-[32rem] overflow-hidden">
      <div className="absolute -top-72 left-1/4 h-[32rem] w-[60rem] -translate-x-1/2 rounded-full bg-primary/[0.035] blur-3xl" />
    </div>
  )
}
