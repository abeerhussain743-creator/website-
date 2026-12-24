export default function AppLoading() {
  return (
    <div className="space-y-4 animate-pulse">
      <div className="h-9 w-64 rounded-xl bg-slate-200/80" />
      <div className="h-4 w-96 max-w-full rounded-lg bg-slate-200/60" />
      <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        <div className="h-28 rounded-xl2 bg-white/80 border border-line" />
        <div className="h-28 rounded-xl2 bg-white/80 border border-line" />
        <div className="h-28 rounded-xl2 bg-white/80 border border-line" />
      </div>
    </div>
  );
}
