export default function Loading() {
  return (
    <div role="status" aria-label="Loading workspace" aria-busy="true" className="min-h-screen bg-background">
      <div className="mx-auto flex min-h-screen max-w-[1600px]">
        <aside className="hidden w-[252px] shrink-0 border-r border-border-subtle bg-surface p-6 md:block">
          <div className="shimmer h-10 w-36 rounded-xl" />
          <div className="mt-12 space-y-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="shimmer h-11 rounded-lg" />)}</div>
        </aside>
        <main className="w-full px-5 py-8 sm:px-8">
          <div className="shimmer h-11 max-w-sm rounded-xl" />
          <div className="mt-10 shimmer h-3 w-32 rounded" />
          <div className="mt-4 shimmer h-9 w-72 max-w-full rounded-lg" />
          <div className="mt-3 shimmer h-4 w-[min(100%,480px)] rounded" />
          <div className="mt-9 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">{Array.from({ length: 3 }, (_, index) => <div key={index} className="shimmer h-36 rounded-card" />)}</div>
          <div className="mt-6 shimmer h-[340px] rounded-card" />
        </main>
      </div>
    </div>
  );
}
