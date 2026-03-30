const STATS = [
  { label: 'Your Dreams', value: '—', note: 'Coming soon' },
  { label: 'Your Gives', value: '—', note: 'Coming soon' },
  { label: 'Your Matches', value: '—', note: 'Coming soon' },
];

export default function DashboardPage(): React.ReactElement {
  return (
    <div className="max-w-5xl">
      {/* Welcome */}
      <div className="mb-10">
        <h2 className="text-3xl font-bold tracking-tight bg-gradient-to-r from-primary via-[#fb923c] to-foreground bg-clip-text text-transparent mb-2">
          Welcome back 👋
        </h2>
        <p className="text-muted-foreground text-base">
          Your Dream dashboard is ready. More features are coming soon.
        </p>
      </div>

      {/* Stat cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
        {STATS.map((s) => (
          <div key={s.label} className="bg-white border border-border rounded-xl p-6 flex flex-col gap-2">
            <span className="text-xs text-muted-foreground uppercase tracking-widest">{s.label}</span>
            <span className="text-3xl font-bold text-foreground">{s.value}</span>
            <span className="text-sm text-muted-foreground">{s.note}</span>
          </div>
        ))}
      </div>

      {/* Placeholder activity */}
      <div className="bg-white border border-border rounded-xl p-6">
        <h3 className="text-sm font-semibold text-foreground mb-4">Recent Activity</h3>
        <p className="text-sm text-muted-foreground">No activity yet. Start by joining an event.</p>
      </div>
    </div>
  );
}

