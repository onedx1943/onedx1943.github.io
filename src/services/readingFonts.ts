export interface ReadingFont {
  value: string
  label: string
  family: string
  url?: string
  bytes?: number
  weight?: string
}

export const SYSTEM_FONT: ReadingFont = {
  value: 'system',
  label: '系统字体',
  family: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Microsoft YaHei", "HarmonyOS Sans SC", system-ui, sans-serif',
}

// WebKit 会把传给 FontFace 的引号保留在名称中，使用 CSS 也能直接识别的无引号字族名。
export function createCustomFont(value: string, label: string): ReadingFont {
  return { value, label, family: `onedx-reader-${value.replace(':', '-')}` }
}

function packaged(path: string, label: string, bytes: number): ReadingFont {
  const value = path.slice(path.indexOf('/') + 1, path.lastIndexOf('.'))
  return { ...createCustomFont(value, label), url: `/fonts/${path}`, bytes }
}

function tsanger(name: string, label: string, sizes: number[]) {
  return sizes.map((bytes, index) => {
    const n = `0${index + 1}`
    return { ...packaged(`tsanger/${name}-${n}.ttf`, `${label} W${n}`, bytes), weight: `W${n}` }
  })
}

// 用原文件大小计算进度，兼容未提供 Content-Length 或传输压缩的响应。
export const OPEN_FONTS: ReadingFont[] = [
  packaged('ofl/source-han-serif.otf', '思源宋体', 11626108),
  packaged('ofl/source-han-sans.otf', '思源黑体', 8429224),
  packaged('ofl/chill-huosong.otf', '寒蝉活宋体', 32135116),
  packaged('ofl/chill-kai.woff2', '寒蝉正楷体', 15349516),
  packaged('ofl/lxgw-wenkai.ttf', '霞鹜文楷', 25928940),
  ...tsanger('yuyang', '仓耳渔阳体', [1566928, 1584316, 1562900, 1557116, 1552168]),
  ...tsanger('shuyuan', '仓耳舒圆体', [3593260, 3875484, 3886748, 3775372, 3597048]),
]

export const READING_FONTS = [SYSTEM_FONT, ...OPEN_FONTS]

export function findReadingFont(value: string) {
  return READING_FONTS.find(font => font.value === value)
}

export function isReadingFont(value: unknown): value is string {
  return typeof value === 'string' && (!!findReadingFont(value) || /^custom:[\da-f-]{36}$/i.test(value))
}

export function getReadingFont(value: string) {
  if (value === 'source-han-serif') return 'var(--font-reading)'
  return SYSTEM_FONT.family
}
