// A small stand-in for the D1 binding, backed by an in-memory SQLite database (node:sqlite).
// Used by the tests and by the demo data generator. It never runs inside the Worker.

export function d1(sqlite) {
  const make = (sql) => {
    let params = [];
    const st = {
      sql,
      bind(...p) { params = p; return st; },
      async first() { return sqlite.prepare(sql).get(...params) ?? null; },
      async all() { return { results: sqlite.prepare(sql).all(...params).map((r) => ({ ...r })) }; },
      async run() { const r = sqlite.prepare(sql).run(...params); return { meta: { changes: Number(r.changes) } }; },
    };
    return st;
  };
  return {
    prepare: make,
    async batch(stmts) {
      const out = [];
      for (const s of stmts) out.push(/^\s*select/i.test(s.sql) ? await s.all() : await s.run());
      return out;
    },
  };
}
