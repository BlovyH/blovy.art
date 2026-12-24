// 从原始 thumb（thumbs/<name>_sm）取原图文件名，截断括号及其后内容
export function slugOfThumb(rawThumb) {
  return String(rawThumb || '')
    .replace(/^thumbs\//, '')
    .replace(/_sm$/, '')
    .replace(/\s*\(.*$/, '')
    .trim()
}

// 取日期的年月作排序数值
export function dateRank(date) {
  const m = String(date || '').match(/^(\d{4})\.(\d{1,2})/)
  return m ? Number(m[1]) * 100 + Number(m[2]) : 0
}

// 同名按日期升序，最早的占原名，其余依次加 _2 _3
export function buildSlugs(gallery) {
  const bases = gallery.map((it) => slugOfThumb(it.thumb))
  const groups = new Map()
  bases.forEach((base, i) => {
    if (!groups.has(base)) groups.set(base, [])
    groups.get(base).push(i)
  })
  const slugs = new Array(gallery.length)
  for (const [base, indices] of groups) {
    const sorted = [...indices].sort((a, b) =>
      dateRank(gallery[a].date) - dateRank(gallery[b].date) || a - b
    )
    sorted.forEach((idx, rank) => {
      slugs[idx] = rank === 0 ? base : `${base}_${rank + 1}`
    })
  }
  return slugs
}

export function hashTarget(detailVisible, slug) {
  return detailVisible ? `#${encodeURIComponent(slug)}` : ''
}

// 把 location.hash 解成原始 slug，非法编码返回 null
export function parseHashSlug(hash) {
  try {
    return decodeURIComponent(String(hash || '').slice(1))
  } catch {
    return null
  }
}

export function shouldWriteHash(currentHash, targetHash) {
  return currentHash !== targetHash && !(!currentHash && !targetHash)
}

export function findSlugIndex(items, slug) {
  return items.findIndex((it) => it.slug === slug)
}
