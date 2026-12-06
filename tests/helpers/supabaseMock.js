/**
 * Mock minimal Supabase query builder untuk unit test transaksi.
 * Handler menerima (table, ops) dan mengembalikan { data?, error? }.
 * `ops` adalah daftar operasi berurutan, mis. [['insert', {...}], ['select'], ['single']].
 */
export function createSupabaseMock(handler = () => ({})) {
  const calls = []

  function makeBuilder(table) {
    const ops = []

    const resolve = () => {
      calls.push({ table, ops: [...ops] })
      const result = handler(table, ops) || {}
      return {
        data: result.data ?? null,
        error: result.error ?? null,
        count: result.count ?? null
      }
    }

    const record = (name, args) => {
      ops.push([name, ...args])
      return builder
    }

    const builder = {
      insert: (...args) => record('insert', args),
      update: (...args) => record('update', args),
      upsert: (...args) => record('upsert', args),
      select: (...args) => record('select', args),
      eq: (...args) => record('eq', args),
      in: (...args) => record('in', args),
      order: (...args) => record('order', args),
      limit: (...args) => record('limit', args),
      maybeSingle: () => Promise.resolve(resolve()),
      single: () => Promise.resolve(resolve()),
      then: (onFulfilled, onRejected) => Promise.resolve(resolve()).then(onFulfilled, onRejected)
    }

    return builder
  }

  return {
    calls,
    supabase: {
      from(table) {
        return makeBuilder(table)
      }
    },
    /** Ambil semua operasi untuk tabel tertentu. */
    opsFor(table) {
      return calls.filter((c) => c.table === table)
    }
  }
}

/** Cari operasi pertama bertipe `type` pada tabel. */
export function findOp(calls, table, type) {
  for (const call of calls) {
    if (call.table !== table) continue
    for (const op of call.ops) {
      if (op[0] === type) return op
    }
  }
  return null
}
