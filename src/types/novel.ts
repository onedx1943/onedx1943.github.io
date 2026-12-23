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
  /** 同一次导入重新下载正文时更新。 */
  contentRevision?: number
  lastReadAt: number | null
  finished?: boolean
  /** 续读或续听位置占全书正文的百分比，旧书可能尚未计算。 */
  progress?: number
  chapterIndex: number
  chapterCount: number
  chapterTitle: string
  /** -1 表示标题，其余为未排版正文中的 UTF-16 偏移。 */
  offset?: number
  offsetContext?: string
  listening?: boolean
}

export interface ShelfBook extends NovelBook {
  contentSaved: boolean
}

export interface StoredNovel {
  book: NovelBook
  chapters: NovelChapter[]
}
