import postgres from "postgres";

// One shared connection pool per server instance. On Vercel, use a *pooled*
// connection string (Neon: the "-pooler" host) so many short-lived functions
// don't exhaust database connections.
declare global {
  var __chatfloSql: postgres.Sql | undefined;
}

function create(): postgres.Sql {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set.");
  return postgres(url, {
    max: 3,
    idle_timeout: 20,
    prepare: false, // required for transaction-mode poolers (Neon/PgBouncer)
    onnotice: () => {},
    // Return BIGINT/BIGSERIAL ids as JS numbers (safe up to 2^53).
    types: { bigint: { to: 20, from: [20], serialize: (x: number) => String(x), parse: (x: string) => Number(x) } },
  });
}

/** Lazily-created SQL client: `await sql\`select 1\``. */
export const sql: postgres.Sql = new Proxy((() => {}) as unknown as postgres.Sql, {
  get(_t, prop) {
    globalThis.__chatfloSql ??= create();
    const v = Reflect.get(globalThis.__chatfloSql, prop);
    return typeof v === "function" ? v.bind(globalThis.__chatfloSql) : v;
  },
  apply(_t, _this, args) {
    globalThis.__chatfloSql ??= create();
    return Reflect.apply(globalThis.__chatfloSql as unknown as (...a: unknown[]) => unknown, undefined, args);
  },
});
