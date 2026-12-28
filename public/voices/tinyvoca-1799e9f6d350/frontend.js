'use strict'

// zh-v1 词表顺序来自 https://github.com/blue-buff/tiny-voca-zh/tree/main/src/tiny_voca
// 复用本站分词、拼音和变调结果，仅在韵母上写入声调。
{
  const initials = 'b p m f d t n l g k h j q x zh ch sh r z c s'.split(' ')
  const finals = 'a o e ai ei ao ou an en ang eng ong er i ia ie iao iou ian in iang ing iong u ua uo uai uei uan uen uang ueng ü üe üan ün'.split(' ')
  const symbols = [
    '<pad>', '<bos>', '<eos>', '<sp>', '<unk>', ...'，。？！；：、…—·「」『』（）《》',
    ...initials, ...finals, ...finals.filter(f => f !== 'er').map(f => f + 'r'),
  ]
  const ids = new Map(symbols.map((symbol, index) => [symbol, index]))
  const marks = { ',': '，', '.': '。', '?': '？', '!': '！', ';': '；', ':': '：' }
  const expanded = { iu: 'iou', ui: 'uei', un: 'uen' }

  function splitPinyin(base) {
    if (base === 'r') return ['', 'er']
    const initial = base.match(/^(?:zh|ch|sh|[bpmfdtnlgkhjqxrzcs])/)?.[0] || ''
    let final = base.slice(initial.length).replace(/v|u:/, 'ü')
    if (final.startsWith('y')) final = final.replace(/^yu/, 'ü').replace(/^yi?/, 'i')
    else if (final.startsWith('w')) final = final.replace(/^wu?/, 'u')
    else if (/^[jqx]$/.test(initial)) final = final.replace(/^u/, 'ü')
    return [initial, expanded[final] || final]
  }

  self.tinyVocaZhTokens = function (words) {
    const tokens = [ids.get('<bos>')]
    const stress = [0]
    function append(symbol, tone = 0) {
      tokens.push(ids.get(symbol))
      stress.push(tone)
    }
    let previousWord = false
    for (const word of words) {
      if (typeof word === 'string') {
        const mark = marks[word] || word
        if (tokens.length > 1 && tokens.at(-1) !== ids.get(mark)) append(mark)
        previousWord = false
        continue
      }
      if (previousWord) append('<sp>')
      previousWord = true
      for (let i = 0; i < word.length; i++) {
        const syllable = word[i]
        const [initial, final] = splitPinyin(syllable.slice(0, -1))
        if (!finals.includes(final)) {
          append('<unk>')
          continue
        }
        // 同一个词里的 r5 合并进前一韵母，保留原声调。
        const erhua = word[i + 1] === 'r5' && final !== 'er'
        if (erhua) i++
        if (initial) append(initial)
        append(erhua ? final + 'r' : final, Number(syllable.at(-1)))
      }
    }
    append('<eos>')
    return { tokens, stress }
  }
}
