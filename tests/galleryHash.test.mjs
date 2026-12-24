import test from 'node:test'
import assert from 'node:assert/strict'
import {
  slugOfThumb,
  dateRank,
  buildSlugs,
  hashTarget,
  parseHashSlug,
  shouldWriteHash,
  findSlugIndex,
} from '../src/utils/galleryHash.js'

const item = (thumb, date = '') => ({ thumb, date })

test('slugOfThumb 取原图文件名并截断括号内容', () => {
  assert.equal(slugOfThumb('thumbs/Little newborns_sm'), 'Little newborns')
  assert.equal(slugOfThumb('thumbs/photosynthesis(quick illust)_sm'), 'photosynthesis')
  assert.equal(slugOfThumb('thumbs/foo (bar) baz_sm'), 'foo')
  assert.equal(slugOfThumb('thumbs/pragmatism_t_2-1_sm'), 'pragmatism_t_2-1')
  assert.equal(slugOfThumb(''), '')
  assert.equal(slugOfThumb(null), '')
})

test('dateRank 取年月作可比较数值', () => {
  assert.equal(dateRank('2026.12'), 202612)
  assert.equal(dateRank('2026.11/12'), 202611)
  assert.equal(dateRank('2025.9'), 202509)
  assert.equal(dateRank(''), 0)
  assert.equal(dateRank('unknown'), 0)
})

test('buildSlugs 无重名时保留原名', () => {
  const gallery = [
    item('thumbs/photosynthesis(quick illust)_sm', '2026.12'),
    item('thumbs/pragmatism_sm', '2026.11'),
  ]
  assert.deepEqual(buildSlugs(gallery), ['photosynthesis', 'pragmatism'])
})

test('buildSlugs 重名按日期升序，最早的占原名，其余加 _2 _3', () => {
  const gallery = [
    item('thumbs/foo_sm', '2026.12'),
    item('thumbs/foo(quick)_sm', '2024.3'),
    item('thumbs/foo_sm', '2025.9'),
  ]
  assert.deepEqual(buildSlugs(gallery), ['foo_3', 'foo', 'foo_2'])
})

test('buildSlugs 日期相同时按原顺序分配后缀', () => {
  const gallery = [item('thumbs/foo_sm', '2026.12'), item('thumbs/foo_sm', '2026.12')]
  assert.deepEqual(buildSlugs(gallery), ['foo', 'foo_2'])
})

test('buildSlugs 空列表返回空数组', () => {
  assert.deepEqual(buildSlugs([]), [])
})

test('hashTarget 按详情状态生成目标 hash 并编码文件名', () => {
  assert.equal(hashTarget(true, 'photosynthesis'), '#photosynthesis')
  assert.equal(hashTarget(true, 'Little newborns'), '#Little%20newborns')
  assert.equal(hashTarget(true, 'photosynthesis(quick)'), '#photosynthesis(quick)')
  assert.equal(hashTarget(false, 'photosynthesis'), '')
})

test('parseHashSlug 解出原始 slug，非法编码返回 null', () => {
  assert.equal(parseHashSlug('#photosynthesis'), 'photosynthesis')
  assert.equal(parseHashSlug('#Little%20newborns'), 'Little newborns')
  assert.equal(parseHashSlug('#photosynthesis%28quick%29'), 'photosynthesis(quick)')
  assert.equal(parseHashSlug(''), '')
  assert.equal(parseHashSlug('#'), '')
  assert.equal(parseHashSlug('#%ZZ'), null)
})

test('shouldWriteHash 仅在 hash 实际变化时为真', () => {
  assert.equal(shouldWriteHash('#foo', '#foo'), false)
  assert.equal(shouldWriteHash('', ''), false)
  assert.equal(shouldWriteHash('#foo', '#bar'), true)
  assert.equal(shouldWriteHash('#foo', ''), true)
  assert.equal(shouldWriteHash('', '#foo'), true)
})

test('findSlugIndex 在全量条目里按 slug 定位', () => {
  const items = [{ slug: 'a' }, { slug: 'b' }, { slug: 'c' }]
  assert.equal(findSlugIndex(items, 'b'), 1)
  assert.equal(findSlugIndex(items, 'missing'), -1)
  assert.equal(findSlugIndex([], 'a'), -1)
})

test('读写组合：打开有效链接、无效链接清 hash、翻页、关闭', () => {
  const items = buildSlugs([
    item('thumbs/photosynthesis(quick illust)_sm', '2026.12'),
    item('thumbs/Little newborns_sm', '2026.8'),
  ]).map((slug) => ({ slug }))
  let locationHash = ''
  let detailVisible = false
  let detailIndex = 0

  const writeDetailHash = () => {
    const slug = items[detailIndex]?.slug || ''
    const target = hashTarget(detailVisible, slug)
    if (shouldWriteHash(locationHash, target)) locationHash = target
  }
  const readDetailHash = () => {
    const raw = parseHashSlug(locationHash)
    if (!raw) return
    const idx = findSlugIndex(items, raw)
    if (idx < 0) {
      writeDetailHash()
      return
    }
    detailIndex = idx
    detailVisible = true
  }

  // 分享链接打开对应条目
  locationHash = '#Little%20newborns'
  readDetailHash()
  assert.equal(detailVisible, true)
  assert.equal(detailIndex, 1)
  assert.equal(locationHash, '#Little%20newborns')

  // 翻到另一条写新 hash
  detailIndex = 0
  writeDetailHash()
  assert.equal(locationHash, '#photosynthesis')

  // 关闭详情清 hash
  detailVisible = false
  writeDetailHash()
  assert.equal(locationHash, '')

  // 无效链接对齐回无详情状态，清掉 hash
  locationHash = '#nonexistent'
  readDetailHash()
  assert.equal(detailVisible, false)
  assert.equal(locationHash, '')
})
