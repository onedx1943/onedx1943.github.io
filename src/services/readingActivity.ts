import type { NovelBook } from '../types/novel'
import { transact } from './novelStorage'

type Book = Pick<NovelBook, 'id' | 'importedAt'>
type Span = [start: number, end: number]
interface Activity extends Book {
  total: Span[]
  listening: Span[]
}
export interface ReadingTime {
  importedAt: number
  reading: number
  listening: number
}

// 将同一本书不同窗口的活动取并集。即使后台窗口较晚提交，也能扣除重叠时间。
function include(spans: Span[], start: number, end: number) {
  let index = spans.length
  while (index && spans[index - 1][1] >= start) index--
  let next = index
  while (next < spans.length && spans[next][0] <= end) {
    start = Math.min(start, spans[next][0])
    end = Math.max(end, spans[next][1])
    next++
  }
  spans.splice(index, next - index, [start, end])
}

function record(book: Book, start: number, end: number, listening: boolean) {
  const { id, importedAt } = book
  return transact<void>(['books', 'activity'], 'readwrite', transaction => {
    const books = transaction.objectStore('books').get(id)
    const store = transaction.objectStore('activity')
    const request = store.get(id)
    request.onsuccess = () => {
      if (books.result?.importedAt !== importedAt) return
      const activity: Activity = request.result ?? { id, importedAt, total: [], listening: [] }
      include(activity.total, start, end)
      if (listening) include(activity.listening, start, end)
      store.put(activity)
    }
  })
}

let reader: Book | null = null
let speaker: Book | null = null
let started = 0
let heartbeat: number | undefined
let saveFailed = false

function flush(now = Date.now()) {
  const active = speaker ?? reader
  const from = started
  started = now
  if (active && now > from) {
    return record(active, from, now, !!speaker).catch(() => { saveFailed = true })
  }
}

function update(book: Book | null, listening: boolean) {
  const previous = listening ? speaker : reader
  if (previous?.id === book?.id && previous?.importedAt === book?.importedAt) return
  void flush()
  if (listening) speaker = book
  else reader = book
  if (reader || speaker) {
    heartbeat ??= window.setInterval(flush, 5000)
  } else {
    window.clearInterval(heartbeat)
    heartbeat = undefined
  }
}

export function setReadingActivity(book: Book | null) {
  update(book, false)
}

export function setListeningActivity(book: Book | null) {
  update(book, true)
}

function duration(spans: Span[]) {
  return spans.reduce((time, [start, end]) => time + end - start, 0)
}

export async function readingTimes(bookId?: string) {
  await flush()
  const times = await transact<Map<string, ReadingTime>>(['activity'], 'readonly', (transaction, done) => {
    const request = transaction.objectStore('activity').getAll(bookId)
    request.onsuccess = () => {
      const results = new Map<string, ReadingTime>()
      for (const activity of request.result as Activity[]) {
        const listening = duration(activity.listening)
        const reading = duration(activity.total) - listening
        results.set(activity.id, { importedAt: activity.importedAt, reading, listening })
      }
      done(results)
    }
  })
  return { times, saveFailed }
}
