export function HomeSkeleton() {
  return (
    <div className="mx-auto max-w-6xl space-y-24 px-4 py-20 sm:px-6">
      {/* Members skeleton */}
      <div>
        <div className="h-9 w-56 animate-pulse rounded-xl bg-white/10" />
        <div className="mt-3 h-5 w-80 max-w-full animate-pulse rounded-lg bg-white/5" />
        <div className="mt-10 grid gap-8 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div key={i} className="space-y-5">
              <div className="mx-auto h-[460px] w-full max-w-[300px] animate-pulse rounded-3xl border border-[var(--brand-line)] bg-white/[0.05]" />
              <div className="h-56 animate-pulse rounded-3xl border border-[var(--brand-line)] bg-white/[0.04]" />
            </div>
          ))}
        </div>
      </div>

      {/* Services skeleton */}
      <div>
        <div className="h-9 w-48 animate-pulse rounded-xl bg-white/10" />
        <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-80 animate-pulse rounded-3xl border border-[var(--brand-line)] bg-white/[0.04]"
            />
          ))}
        </div>
      </div>
    </div>
  );
}
