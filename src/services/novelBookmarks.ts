import type { NovelBook, NovelChapter } from '../types/novel'
import { transact } from './novelStorage'

export interface NovelBookmark {
  index: number
  offset: number
  title: string
  excerpt: string
}

export function bookmarkAt(chapters: NovelChapter[], index: number, offset: number): NovelBookmark {
  const chapter = chapters[index]
  const excerpt = chapter.content.slice(Math.max(0, offset - 12), Math.max(0, offset) + 48)
  return { index, offset, title: chapter.title, excerpt }
}

export function matchesBookmark(mark: NovelBookmark, chapters: NovelChapter[]) {
  if (chapters[mark.index]?.title !== mark.title) return false
  return bookmarkAt(chapters, mark.index, mark.offset).excerpt === mark.excerpt
}

// 在同一个事务中校验版本并更新列表，避免多个标签页互相覆盖书签。
export function novelBookmarks({ id, importedAt, contentRevision }: NovelBook, change?: { action: 'add' | 'remove'; mark: NovelBookmark }) {
  return transact<NovelBookmark[]>(['books', 'bookmarks'], change ? 'readwrite' : 'readonly', (transaction, done, fail) => {
    const book = transaction.objectStore('books').get(id)
    const store = transaction.objectStore('bookmarks')
    const request = store.get(id)
    request.onsuccess = () => {
      if (book.result?.importedAt !== importedAt || book.result.contentRevision !== contentRevision) {
        fail(new Error('这本书已移除或更新，请返回书架重新打开。'))
        return
      }
      let marks: NovelBookmark[] = request.result?.importedAt === importedAt ? request.result.marks : []
      if (change) {
        const { action, mark } = change
        marks = marks.filter(item => item.index !== mark.index || item.offset !== mark.offset)
        if (action === 'add') {
          marks.push(mark)
          marks.sort((a, b) => a.index - b.index || a.offset - b.offset)
        }
        store.put({ id, importedAt, marks })
      }
      done(marks)
    }
  })
}
