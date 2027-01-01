export default function PlannerLoading() {
  return (
    <div className="mx-auto w-full max-w-2xl space-y-5 px-4 py-8">
      <div className="flex items-end justify-between border-b border-border/60 pb-4">
        <div className="space-y-2">
          <div className="h-3 w-20 animate-pulse rounded bg-muted" />
          <div className="h-7 w-48 animate-pulse rounded bg-muted" />
        </div>
        <div className="flex gap-1.5">
          <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
          <div className="h-8 w-14 animate-pulse rounded-md bg-muted" />
          <div className="h-8 w-8 animate-pulse rounded-md bg-muted" />
        </div>
      </div>
      <div className="h-11 animate-pulse rounded-lg border border-dashed border-border/70 bg-muted/30" />
      <div className="space-y-2">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="h-10 animate-pulse rounded-lg bg-muted/50" />
        ))}
      </div>
    </div>
  );
}
