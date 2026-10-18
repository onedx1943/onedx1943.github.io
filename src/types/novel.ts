export type NovelSource =
  | { kind: 'local' }
  | { kind: 'github'; apiUrl: string }

export interface NovelChapter {
  title: string
  content: string
}

export interface NovelBook {
  id: string
  fileName: string
  title: string
  source: NovelSource
  coverUrl?: string
  importedAt: number
  lastReadAt: number | null
  chapterIndex: number
  chapterCount: number
  chapterTitle: string
}

export interface StoredNovel {
  book: NovelBook
  chapters: NovelChapter[]
}
