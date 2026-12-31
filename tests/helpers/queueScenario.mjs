// Runs a whole sync from plain data, for the example files that the phone app is held to as well (LED-411).
import { drainWith } from '../../src/lib/queueDrain.ts'
import { fakeClient } from './fakeSupabase.mjs'
import { NOW, depsFor, fakeQueueStore } from './fakeQueueStore.mjs'

const DAY = 24 * 60 * 60 * 1000
const USER = 'u'

/** A waiting change as an example gives it, with what is the same for all of them filled in. */
export const itemOf = ({ daysOld = 0, ...item }) =>
  ({ table: 'transactions', userId: USER, timestamp: NOW - daysOld * DAY, payload: {}, ...item })

/** The same the other way around. `version` counts edits for the drain and is this app's own business. */
export function plainItem(item) {
  const { table: _table, userId: _userId, timestamp: _timestamp, version: _version, payload, ...rest } = item
  return Object.keys(payload).length > 0 ? { ...rest, payload } : rest
}

/** With its age, for what makes a change new again. */
export function agedItem(item) {
  const daysOld = (NOW - item.timestamp) / DAY
  return daysOld > 0 ? { ...plainItem(item), daysOld } : plainItem(item)
}

/**
 * Sends `queue` to a server that has `rows`, `syncs` times in a row, and returns what is left of the queue and what the
 * server has then. The server gives the n-th row that it writes the revision "wn". What can go wrong:
 * - `lost`: requests such as "insert a", each of which is carried out once without its answer arriving.
 * - `refused`: the database's error for a request, every time it is made.
 * - `unreadable`: rows can't be read, only written.
 * A row with `user_id` is somebody else's.
 */
export async function runQueueScenario({ queue, rows = [], lost = [], refused = {}, unreadable = false, syncs = 1 }) {
  const table = new Map(rows.map((row) => [row.id, { user_id: USER, ...row }]))
  const losses = [...lost]
  let written = 0
  const client = fakeClient((call) => {
    const id = call.op === 'insert' ? call.payload.id : call.filters.id
    const request = `${call.op} ${id}`
    const found = table.get(id)
    const row = found?.user_id === call.filters.user_id ? found : undefined
    if (call.op === 'select') {
      if (unreadable) return { error: { message: 'upstream request timeout' } }
      return { data: row ? Object.fromEntries(call.columns.split(',').map((column) => [column, row[column]])) : null }
    }
    if (refused[request]) return { error: refused[request] }
    const answer = (data) => {
      const index = losses.indexOf(request)
      if (index < 0) return { data }
      losses.splice(index, 1)
      throw new Error('network')
    }
    const write = (values) => {
      table.set(id, { ...values, updated_at: `w${++written}` })
      return answer([{ id, updated_at: `w${written}` }])
    }
    if (call.op === 'insert') {
      if (found) return { error: { code: '23505', message: 'duplicate key value violates unique constraint "transactions_pkey"' } }
      return write({ user_id: USER, ...call.payload })
    }
    if (!row || (call.filters.updated_at !== undefined && call.filters.updated_at !== row.updated_at)) return answer([])
    if (call.op === 'update') return write({ ...row, ...call.payload })
    table.delete(id)
    return answer([{ id }])
  })
  const store = fakeQueueStore(queue.map(itemOf))
  for (let sync = 0; sync < syncs; sync++) await drainWith(depsFor(client, store))
  return {
    queue: store.read().map(plainItem),
    rows: [...table.values()].map(({ user_id, ...row }) => (user_id === USER ? row : { ...row, user_id })),
  }
}
