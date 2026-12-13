export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <form method="post" action="/api/admin/login" className="mx-auto mt-10 max-w-sm space-y-4 rounded-2xl border border-ink-200 p-6">
      <h1 className="text-2xl font-bold text-ink-900">ChatFlo dashboard</h1>
      <label className="block">
        <span className="text-sm font-medium text-ink-700">Password</span>
        <input name="password" type="password" required autoComplete="current-password" className="mt-1 w-full rounded-lg border border-ink-200 px-3 py-2" />
      </label>
      {error && <p className="text-sm text-red-700">Wrong password.</p>}
      <button className="w-full rounded-full bg-brand-600 px-5 py-2.5 font-semibold text-white hover:bg-brand-700">Sign in</button>
    </form>
  );
}
