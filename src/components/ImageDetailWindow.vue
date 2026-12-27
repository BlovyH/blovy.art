<template>
  <PixelWindow
    ref="detailRef"
    class="image-detail-window"
    :show-title-bar="false"
    :controls="{ minimize: false, maximize: false, close: false }"
    :bring-to-front-on-click="false"
    :top-most="true"
    :initial-z-index="Z.DETAIL"
    :click-outside-to-close="true"
    :right="side === 'right' ? '24px' : ''"
    :left="side === 'left' ? '24px' : ''"
    :width="'66%'"
    :height="'86vh'"
    @close="$emit('close')"
  >
    <div class="detail-body">
      <div class="detail-header" @mousedown="onHeaderDown">
        <h2 class="detail-title">{{ item.title }}</h2>
        <time class="detail-date">{{ item.date }}</time>
      </div>

      <div class="detail-columns">
        <div class="detail-image-frame">
          <div
            ref="imageWrapRef"
            class="detail-image-wrap"
            :class="{ 'is-chain': hasChain }"
            @scroll="updateScrollHint"
            @mouseenter="overlayHovering = true"
            @mouseleave="overlayHovering = false"
          >
            <div class="detail-image-stack">
              <img
                class="detail-image"
                draggable="false"
                :src="item.preview || item.highResSrc || item.thumb"
                :alt="item.alt || item.title"
                @click="onImageClick"
                @load="updateScrollHint"
              />
              <img
                v-for="(g, i) in chainImages"
                :key="'c' + i"
                class="detail-image detail-image--chain"
                draggable="false"
                :src="g.thumb || g"
                @load="updateScrollHint"
              />
            </div>
            <img
              v-for="(o, i) in (item.overlays || [])"
              :key="i"
              class="detail-overlay"
              :class="{ 'is-visible': isOverlayVisible(o, i) }"
              :src="o.src"
              :style="o.style"
              alt="overlay"
            />
          </div>
          <img
            v-if="hasChain && showScrollHint && !scrollHintColor"
            class="detail-scroll-hint"
            :src="SCROLL_HINT_SRC"
            alt=""
            draggable="false"
          />
          <div
            v-else-if="hasChain && showScrollHint"
            class="detail-scroll-hint detail-scroll-hint--tinted"
            :style="{ backgroundColor: scrollHintColor }"
          />
        </div>

        <div class="detail-info">
          <div class="detail-scroll">
            <p class="detail-desc" v-html="item.detail"></p>

            <div class="detail-tags">
              <span
                v-for="tag in parsedTags"
                :key="tag"
                class="detail-tag"
              >{{ tag }}</span>
            </div>
          </div>

          <div class="detail-actions">
            <div
              class="detail-highres"
              @mouseenter="onHighresEnter"
              @mouseleave="highresTipVisible = false"
            >
              <button
                class="detail-btn"
                @click="$emit('download')"
              >
                HIGH-RES
              </button>
            </div>
            <button
              class="detail-btn"
              @click="$emit('random')"
            >
              TO RANDOM
            </button>
            <div
              v-if="hasChain"
              class="detail-highres-tip"
              :class="{ 'is-visible': highresTipVisible }"
              :style="{ '--arrow-x': `${highresArrowX}px` }"
            >
              You may have to allow pop-ups in your browser.
            </div>
          </div>

          <div class="detail-pagination">
            <button
              class="page-arrow"
              aria-label="previous"
              @click="$emit('prev')"
            >
              ◀
            </button>
            <span class="page-indicator">{{ currentIndex + 1 }} / {{ total }}</span>
            <button
              class="page-arrow"
              aria-label="next"
              @click="$emit('next')"
            >
              ▶
            </button>
          </div>
        </div>
      </div>
    </div>
  </PixelWindow>
</template>

<script setup>
import { computed, ref, reactive, onMounted, onBeforeUnmount, nextTick } from 'vue'
import PixelWindow from './PixelWindow.vue'
import { Z } from '@/stores/windowZ.js'

const SCROLL_HINT_SRC = '/assets/scroll_down.png'
new Image().src = SCROLL_HINT_SRC

const props = defineProps({
  item: {
    type: Object,
    required: true,
  },
  currentIndex: {
    type: Number,
    default: 0,
  },
  total: {
    type: Number,
    default: 1,
  },
  side: {
    type: String,
    default: 'right',
  },
  // 滚动提示三角的颜色，留空走差值反色自适应
  scrollHintColor: {
    type: String,
    default: '',
  },
})

const emit = defineEmits(['close', 'prev', 'next', 'random', 'download'])

const detailRef = ref(null)
const highresTipVisible = ref(false)
const highresArrowX = ref(0)
const imageWrapRef = ref(null)
const showScrollHint = ref(false)

// 组图画框未滚到底时显示下三角提示
function updateScrollHint() {
  const el = imageWrapRef.value
  if (!el || !hasChain.value) {
    showScrollHint.value = false
    return
  }
  showScrollHint.value = el.scrollHeight - el.scrollTop - el.clientHeight > 5
}

function onHighresEnter(e) {
  const box = e.currentTarget
  highresArrowX.value = box.offsetLeft + box.offsetWidth / 2
  highresTipVisible.value = true
}

// 标题栏仅用于拖动窗口（关闭统一由 PixelWindow 的 click-outside-to-close 处理，不在此处关）
function onHeaderDown(e) {
  if (e.button !== 0) return
  detailRef.value?.startDrag(e)
}

const parsedTags = computed(() => {
  const t = props.item?.tags
  if (!t) return []
  const arr = Array.isArray(t) ? t : String(t).split(/\s+/).filter(Boolean)
  return arr.map((x) => `#${String(x).replace(/^#/, '')}`)
})

// 组图详情：左边画框竖排链头 + 链身所有图，链身只取图地址，展示属性全跟链头
const chainImages = computed(() => props.item?.group || [])
const hasChain = computed(() => chainImages.value.length > 0)

// 详情图遮罩（数据驱动，content.json 的 item.overlays 决定）：
// - trigger: 'hover'(默认, 悬浮显示) | 'always'(常显) | 'click'(点图切换)
// - style: 裸 CSS 字符串，由数据层写定位，组件零耦合
const overlayHovering = ref(false)
const overlayClicked = reactive({})

function isOverlayVisible(o, i) {
  if (o.trigger === 'always') return true
  if (o.trigger === 'click') return !!overlayClicked[i]
  return overlayHovering.value
}

function onImageClick() {
  const list = props.item?.overlays
  if (!list) return
  list.forEach((o, i) => {
    if (o.trigger === 'click') overlayClicked[i] = !overlayClicked[i]
  })
}

// 键盘左右方向键翻页：详情窗开启时（本组件被 v-if 挂载）挂全局监听，
// 卸载时自动移除。排除输入框/可编辑区聚焦时的误触。
function onGalleryKeydown(e) {
  const t = e.target
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return
  // 修饰键组合（Ctrl/Cmd/Alt + R）交给浏览器默认行为（如刷新），不拦截、不触发随机，
  // 否则会连带随机甚至挡掉刷新 —— 属于必须规避的副作用。
  if (e.ctrlKey || e.metaKey || e.altKey) return
  if (e.key === 'ArrowLeft') {
    e.preventDefault()
    emit('prev')
  } else if (e.key === 'ArrowRight') {
    e.preventDefault()
    emit('next')
  } else if (e.key.toLowerCase() === 'r') {
    e.preventDefault()
    emit('random')
  }
}

onMounted(() => {
  window.addEventListener('keydown', onGalleryKeydown)
  nextTick(updateScrollHint)
})

onBeforeUnmount(() => {
  window.removeEventListener('keydown', onGalleryKeydown)
})
</script>

<style scoped>
.image-detail-window {
  max-width: 1020px;
  min-width: 320px;
}

.image-detail-window :deep(.pixel-window__content) {
  padding: 28px 32px;
  overflow: hidden;
}

.detail-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  height: 100%;
}

.detail-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  flex-shrink: 0;
  cursor: move;
  user-select: none;
}

.detail-title {
  font-size: clamp(28px, 3vw, 44px);
  font-weight: bold;
  margin: 0;
  letter-spacing: 1px;
}

.detail-date {
  font-size: clamp(20px, 2vw, 30px);
  color: #ffffff;
  white-space: nowrap;
}

.detail-columns {
  display: flex;
  gap: 20px;
  flex: 1;
  min-height: 0;
}

.detail-image-frame {
  flex: 1.2;
  display: flex;
  min-width: 0;
  position: relative;
}

.detail-image-wrap {
  flex: 1;
  height: 100%;
  display: flex;
  justify-content: center;
  align-items: center;
  border: 2px solid #ffffff;
  background: #111;
  overflow: hidden;
  min-width: 0;
  position: relative;
}

/* 组图未滚到底时悬浮的下三角，放在滚动区外以免随内容滚走 */
.detail-scroll-hint {
  position: absolute;
  left: 50%;
  bottom: 14px;
  translate: -50% 0;
  image-rendering: pixelated;
  filter: brightness(1.5);
  mix-blend-mode: difference;
  pointer-events: none;
  z-index: 3;
  animation: detail-hint-float 2s ease-in-out infinite;
}

/* 指定颜色时用原图作遮罩上色，不走差值反色 */
.detail-scroll-hint--tinted {
  width: 32px;
  height: 31px;
  filter: none;
  mix-blend-mode: normal;
  -webkit-mask: url('/assets/scroll_down.png') center / contain no-repeat;
  mask: url('/assets/scroll_down.png') center / contain no-repeat;
}

@keyframes detail-hint-float {
  0%,
  100% { transform: translateY(0); }
  50% { transform: translateY(-8px); }
}

/* 组图：画框内竖排全部图并滚动，不动详情窗口本身 */
.detail-image-wrap.is-chain {
  flex-direction: column;
  justify-content: flex-start;
  align-items: stretch;
  overflow-y: auto;
  overflow-x: hidden;
}

/* 普通图铺满画框；组图交给上下 auto margin 居中，内容超出时 auto 归零不裁顶部 */
.detail-image-stack {
  display: flex;
  flex-direction: column;
  width: 100%;
  height: 100%;
}

.detail-image-wrap.is-chain .detail-image-stack {
  height: auto;
  flex: none;
  margin-block: auto;
  gap: 10px;
}

.detail-image {
  width: 100%;
  height: 100%;
  max-height: 72vh;
  object-fit: contain;
  image-rendering: pixelated;
  -webkit-user-drag: none;
  user-drag: none;
  user-select: none;
}

.detail-image-wrap.is-chain .detail-image {
  flex: none;
  height: auto;
  max-height: none;
}

/* 详情图遮罩：定位由 content.json 的 overlay.style 裸 CSS 决定，
   默认隐藏、按 trigger 显隐（悬浮/常显/点击切换） */
.detail-overlay {
  position: absolute;
  pointer-events: none;
  max-width: 100%;
  max-height: 100%;
  image-rendering: pixelated;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s ease, visibility 0.2s ease;
  z-index: 2;
}

.detail-overlay.is-visible {
  opacity: 1;
  visibility: visible;
}

.detail-info {
  flex: 1.3;
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

/* 仅描述 + 标签这一块独立滚动，左图与按钮/分页保持固定 */
.detail-scroll {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  overflow-x: hidden;
}

.detail-desc {
  font-size: clamp(16px, 1.5vw, 22px);
  line-height: 1.7;
  color: #ffffff;
  margin: 0;
  user-select: text;
  -webkit-user-select: text;
  cursor: text;
}

.detail-tags {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
  margin-top: 12px;
}

.detail-tag {
  font-size: clamp(14px, 1.2vw, 18px);
  color: #808080;
}

.detail-actions {
  position: relative;
  display: flex;
  gap: 12px;
  flex-shrink: 0;
}

.detail-highres {
  position: relative;
  flex: 1 1 0;
  min-width: 120px;
  display: flex;
}

/* 组图 HIGH-RES 的弹窗拦截提示，hover 按钮时浮在上方；不吃指针免得打断 hover */
.detail-highres-tip {
  position: absolute;
  left: 0;
  bottom: calc(100% + 10px);
  width: max-content;
  max-width: 100%;
  box-sizing: border-box;
  padding: 10px 12px;
  background: #000000;
  color: #ffffff;
  border: 2px solid #ffffff;
  border-radius: 6px;
  font-family: var(--font-pixel);
  font-size: clamp(12px, 1.1vw, 16px);
  line-height: 1.6;
  letter-spacing: 0.5px;
  text-transform: none;
  white-space: normal;
  z-index: 20;
  pointer-events: none;
  opacity: 0;
  transform: translateY(8px);
  visibility: hidden;
  transition: opacity 0.2s ease, transform 0.2s ease, visibility 0.2s ease;
}

.detail-highres-tip::before {
  content: '';
  position: absolute;
  top: 100%;
  left: clamp(12px, var(--arrow-x, 24px), calc(100% - 12px));
  width: 0;
  height: 0;
  border-style: solid;
  border-width: 8px 6px 0 6px;
  border-color: #ffffff transparent transparent transparent;
}

.detail-highres-tip.is-visible {
  opacity: 1;
  transform: translateY(0);
  visibility: visible;
}

.detail-btn {
  flex: 1 1 0;
  min-width: 120px;
  background: #000000;
  color: #ffffff;
  border: 3px solid #ffffff;
  border-radius: 0;
  padding: 12px 16px;
  font-family: var(--font-pixel);
  font-size: clamp(14px, 1.4vw, 20px);
  font-weight: bold;
  cursor: pointer;
  text-transform: uppercase;
}

.detail-btn:hover {
  background: #ffffff;
  color: #000000;
}

.detail-pagination {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 16px;
  flex-shrink: 0;
}

.page-arrow {
  background: transparent;
  border: none;
  color: #ffffff;
  font-family: var(--font-pixel);
  font-size: clamp(16px, 1.5vw, 22px);
  cursor: pointer;
  padding: 4px 8px;
}

.page-arrow:hover {
  color: #00ffff;
}

.page-indicator {
  font-size: clamp(16px, 1.5vw, 22px);
  min-width: 90px;
  text-align: center;
}

/* 与 DP 详情一致：宽度不足时不再左右分栏，改为上下流式
   （图在上、描述/标签/按钮在下，文字仍只在其自身区域滚动） */
@media (max-width: 860px) {
  .detail-columns {
    flex-direction: column;
    gap: 16px;
  }

  .detail-image-frame {
    flex: none;
    width: 100%;
    height: 38vh;
    max-height: 38vh;
  }

  .detail-info {
    flex: 1;
    min-height: 0;
  }
}
</style>
