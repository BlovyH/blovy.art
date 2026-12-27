<template>
  <div
    ref="windowRef"
    class="pixel-window"
    :class="[edgeClasses, boxClasses, { 'is-manual': manual.active }]"
    :style="windowStyle"
    @mousedown="onWindowMouseDown"
    @mousemove="onWindowMouseMove"
    @mouseleave="onWindowMouseLeave"
  >
    <div
      v-if="showTitleBar"
      class="pixel-titlebar"
      @touchstart="onTitleTouchStart"
      @touchmove="onTitleTouchMove"
      @touchend="onTitleTouchEnd"
      @touchcancel="onTitleTouchEnd"
      @contextmenu="onTitleContextMenu"
    >
      <div class="pixel-titlebar__left">
        <span v-if="$slots.icon" class="pixel-titlebar__icon">
          <slot name="icon" />
        </span>
        <span class="pixel-titlebar__title"><slot name="title">{{ title }}</slot></span>
      </div>
      <div class="pixel-titlebar__controls">
        <slot name="controls-prepend" />
        <button
          v-if="controlFlags.minimize"
          class="pixel-control"
          :class="{ 'is-disabled': disabledControls.minimize }"
          :aria-disabled="disabledControls.minimize ? 'true' : null"
          :aria-label="boxState === 'minimized' ? 'restore' : 'minimize'"
          @mousedown.stop
          @click.stop="runBox('minimize')"
        >
          <img
            :src="boxState === 'minimized' ? '/assets/window_btn_restore.png' : '/assets/window_btn_min.png'"
            alt=""
            draggable="false"
            @dragstart.prevent
          />
        </button>
        <button
          v-if="controlFlags.maximize"
          class="pixel-control"
          :class="{ 'is-disabled': disabledControls.maximize }"
          :aria-disabled="disabledControls.maximize ? 'true' : null"
          :aria-label="boxState === 'maximized' ? 'restore' : 'maximize'"
          @mousedown.stop
          @click.stop="runBox('maximize')"
        >
          <img
            :src="boxState === 'maximized' ? '/assets/window_btn_restore.png' : '/assets/window_btn_max.png'"
            alt=""
            draggable="false"
            @dragstart.prevent
          />
        </button>
        <button
          v-if="controlFlags.close"
          class="pixel-control"
          :class="{ 'is-disabled': disabledControls.close }"
          :aria-disabled="disabledControls.close ? 'true' : null"
          aria-label="close"
          @mousedown.stop
          @click.stop="onCloseClick"
        >
          <img src="/assets/window_btn_c.png" alt="" draggable="false" @dragstart.prevent />
        </button>
      </div>
    </div>
    <div class="pixel-window__content">
      <slot />
    </div>
    <div v-if="$slots.chrome" class="pixel-window__chrome">
      <slot name="chrome" />
    </div>
  </div>
</template>

<script setup>
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { Z, claimMaximized, nextZ, releaseMaximized } from '@/stores/windowZ.js'
import { keepInView } from '@/keepInView.js'
import { skiMode } from '@/skiMode.js'
import { SKI_MIN_SPEED, createVelSampler, startGlide } from '@/skiGlide.js'

const props = defineProps({
  title: {
    type: String,
    default: '',
  },
  showTitleBar: {
    type: Boolean,
    default: true,
  },
  controls: {
    type: Object,
    default: () => ({}),
  },
  // 禁用标题工具栏的情况
  disabledControls: {
    type: Object,
    default: () => ({}),
  },
  // 禁用移动窗口的情况
  noDrag: {
    type: Boolean,
    default: false,
  },
  // 松手时不参与拉回视口判断的特判
  noKeepInView: {
    type: Boolean,
    default: false,
  },
  width: {
    type: String,
    default: 'auto',
  },
  height: {
    type: String,
    default: 'auto',
  },
  bringToFrontOnClick: {
    type: Boolean,
    default: true,
  },
  initialZIndex: {
    type: Number,
    default: 0,
  },
  parentZIndex: {
    type: Number,
    default: 0,
  },
  clickOutsideToClose: {
    type: Boolean,
    default: false,
  },
  topMost: {
    type: Boolean,
    default: false,
  },
  centered: {
    type: Boolean,
    default: false,
  },
  right: {
    type: String,
    default: '',
  },
  left: {
    type: String,
    default: '',
  },
  top: {
    type: String,
    default: '',
  },
  bottom: {
    type: String,
    default: '',
  },
  topAnchor: {
    type: Boolean,
    default: false,
  },
  resizable: {
    type: Boolean,
    default: false,
  },
  minWidth: {
    type: Number,
    default: 240,
  },
  minHeight: {
    type: Number,
    default: 160,
  },
  maxWidth: {
    type: Number,
    default: 1600,
  },
  maxHeight: {
    type: Number,
    default: 1200,
  },
  // 自定义 minimize / maximize / restore，传了就顶掉默认实现
  box: {
    type: Object,
    default: () => ({}),
  },
})

const emit = defineEmits(['close', 'dragend', 'dragmove'])

const controlFlags = computed(() => ({
  minimize: props.controls.minimize ?? true,
  maximize: props.controls.maximize ?? true,
  close: props.controls.close ?? true,
}))

function resolveInitialZIndex() {
  // 显式指定的层级最优先：详情面板要同时具备 topMost 的「永不降级」和高于最大化窗口的层级
  if (props.initialZIndex) return props.initialZIndex
  if (props.topMost) return Z.TOP_MOST
  if (props.parentZIndex) return props.parentZIndex + 1
  return nextZ()
}

const windowRef = ref(null)
const drag = reactive({
  isDragging: false,
  x: 0,
  y: 0,
  startMouseX: 0,
  startMouseY: 0,
  startX: 0,
  startY: 0,
})
const zIndex = ref(resolveInitialZIndex())

// ── Resize / drag takeover ──
// Resizable windows freeze to pixel-space positioning on the first interaction
// (titlebar drag OR edge resize). From then on we drive left/top/width/height in
// px directly, so resize math never has to reason about CSS anchors (gallery's
// left:2% vs comments' right:2%). This keeps the resize path identical for every
// window and makes it trivial to abstract out later.
const manual = reactive({
  active: false,
  dragging: false,
  x: 0,
  y: 0,
  w: 0,
  h: 0,
  startMouseX: 0,
  startMouseY: 0,
  startX: 0,
  startY: 0,
})
const edgeDir = ref('') // '' | 'n' | 's' | 'e' | 'w' | 'ne' | 'nw' | 'se' | 'sw'
const EDGE = 8 // edge hit-zone in px (slightly larger than the 6px border for usability)
const TOUCH_LONG_PRESS_MS = 500 // 标题栏长按多久进入拖拽
const TOUCH_MOVE_TOLERANCE = 10 // 长按等待期内手指移动超过这个距离就当作滚动，取消长按

// 边缘命中时除了切系统原生 --rc 光标（.is-edge *{cursor:var(--rc)}），还要挂上
// .resize-* class，让 DP 指针预览（applyCursorPreview 注入的全局 CSS）能命中并
// 显示自定义 PNG 指针，而不是系统原生箭头。非预览状态时这些 class 无规则匹配，
// 边缘照常显示 --rc，零副作用。
function resizeClassOf(dir) {
  if (dir === 'n' || dir === 's') return 'resize-ns'
  if (dir === 'e' || dir === 'w') return 'resize-ew'
  if (dir === 'ne' || dir === 'sw') return 'resize-nesw'
  if (dir === 'nw' || dir === 'se') return 'resize-nwse'
  return ''
}
const edgeClasses = computed(() => {
  if (!edgeDir.value) return {}
  return { 'is-edge': true, [resizeClassOf(edgeDir.value)]: true }
})
const resize = reactive({
  active: false,
  dir: '',
  startX: 0,
  startY: 0,
  // resize 开始瞬间抓的渲染矩形（视口 px），resize 全程只在像素坐标算
  // 「被拖边跟手 / 对边钉死」，结果直接写回 manual.x/y/w/h。
  startLeft: 0,
  startTop: 0,
  startW: 0,
  startH: 0,
})

// 把当前渲染位置冻结成像素矩形（left/top 相对 offsetParent，与 offsetLeft 语义一致，
// 因此接管瞬间视觉零跳变）。一旦 active，窗口就由 manual 像素坐标接管，不再依赖
// CSS 锚定或 translate(drag)。
function ensureManual() {
  if (manual.active || !windowRef.value) return
  const el = windowRef.value
  const rect = el.getBoundingClientRect()
  const op = el.offsetParent
  if (op && op !== document.body && op !== document.documentElement) {
    const opRect = op.getBoundingClientRect()
    manual.x = rect.left - opRect.left - (op.clientLeft || 0)
    manual.y = rect.top - opRect.top - (op.clientTop || 0)
  } else {
    manual.x = rect.left + (window.scrollX || 0)
    manual.y = rect.top + (window.scrollY || 0)
  }
  manual.w = rect.width
  manual.h = rect.height
  manual.active = true
}

// ── 最小化 / 最大化 ──
// 默认矩形（位置 + 大小）在挂载后量一次，最小化、最大化之后都还原回它。
const MAXIMIZE_MARGIN = 24 // 最大化时四周留出的边距
const MAXIMIZE_MARGIN_TOP = 88 // 顶部单独留得更多
const TITLE_SLACK = 4 // 最小化条多留这点余量，标题末字才不会被 ellipsis 吃掉
const boxState = ref('normal') // 'normal' | 'minimized' | 'maximized'
const defaultBox = reactive({ x: 0, y: 0, w: 0, h: 0 })
let defaultBoxReady = false
let zBeforeBox = null

const boxClasses = computed(() => ({
  'is-minimized': boxState.value === 'minimized',
  'is-maximized': boxState.value === 'maximized',
}))

// 视口坐标 → manual 像素坐标，跟 ensureManual 同一套换算
function viewportToManual(vx, vy) {
  const el = windowRef.value
  const op = el && el.offsetParent
  if (op && op !== document.body && op !== document.documentElement) {
    const r = op.getBoundingClientRect()
    return { x: vx - r.left - (op.clientLeft || 0), y: vy - r.top - (op.clientTop || 0) }
  }
  return { x: vx + (window.scrollX || 0), y: vy + (window.scrollY || 0) }
}

function captureDefaultBox() {
  const el = windowRef.value
  if (!el) return
  const r = el.getBoundingClientRect()
  const p = viewportToManual(r.left, r.top)
  defaultBox.x = p.x
  defaultBox.y = p.y
  defaultBox.w = r.width
  defaultBox.h = r.height
  defaultBoxReady = true
}

function returnToOwnZ() {
  if (zBeforeBox === null) return
  zIndex.value = zBeforeBox
  zBeforeBox = null
}

const releaseSelf = () => restore()

function restore() {
  if (!defaultBoxReady) return
  releaseMaximized(releaseSelf)
  ensureManual()
  manual.x = defaultBox.x
  manual.y = defaultBox.y
  manual.w = defaultBox.w
  manual.h = defaultBox.h
  returnToOwnZ()
  boxState.value = 'normal'
}

// 最小化条宽度：刚好容下标题（全文宽 + 图标 / 按钮 / 内边距），不多留。
// 视口放不下、或窗口贴到右边时，才退回 minWidth 并让标题走 ellipsis。
function minimizedTitleWidth() {
  const el = windowRef.value
  const bar = el?.querySelector('.pixel-titlebar')
  const left = el?.querySelector('.pixel-titlebar__left')
  const title = el?.querySelector('.pixel-titlebar__title')
  const controls = el?.querySelector('.pixel-titlebar__controls')
  if (!bar || !left || !title) return props.minWidth
  const cs = getComputedStyle(bar)
  const pad = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0)
  const gap = parseFloat(cs.columnGap) || 0
  // ⚠️ 不能用 bar.offsetWidth 反推：它含 justify-content: space-between 撑开的自由空间，
  // 窗口越宽，「自然宽」算出来越大 → 最小化条被拉满一整行（标题旁一大片空）。
  // 只累加真正占位的部件：标题全文 + 图标与间距 + 按钮 + 内边距。
  const barNatural =
    title.scrollWidth +
    (left.offsetWidth - title.offsetWidth) +
    (controls?.offsetWidth || 0) +
    pad +
    gap +
    TITLE_SLACK
  // 标题栏宽 ≠ 窗口宽（还有边框），差值法把这点差补齐
  const natural = manual.w - bar.offsetWidth + barNatural
  const room = Math.max(props.minWidth, window.innerWidth - manual.x)
  return Math.max(props.minWidth, Math.min(natural, room, props.maxWidth))
}

function minimize() {
  if (boxState.value === 'minimized') return restore()
  if (!defaultBoxReady) captureDefaultBox()
  ensureManual()
  manual.w = minimizedTitleWidth()
  manual.h = props.minHeight
  if (boxState.value === 'maximized') {
    releaseMaximized(releaseSelf)
    // 让出 MAXIMIZED 那一层，但留住 zBeforeBox：从最小化还原时还要靠它回到原层
    if (zBeforeBox !== null) zIndex.value = zBeforeBox
  }
  boxState.value = 'minimized'
}

function maximize() {
  if (boxState.value === 'maximized') return restore()
  if (!defaultBoxReady) captureDefaultBox()
  const m = MAXIMIZE_MARGIN
  const p = viewportToManual(m, MAXIMIZE_MARGIN_TOP)
  ensureManual()
  manual.x = p.x
  manual.y = p.y
  manual.w = Math.max(props.minWidth, window.innerWidth - m * 2)
  manual.h = Math.max(props.minHeight, window.innerHeight - MAXIMIZE_MARGIN_TOP - m)
  // 先把别的已最大化窗口还原掉，再占那一层
  claimMaximized(releaseSelf)
  zIndex.value = Z.MAXIMIZED
  boxState.value = 'maximized'
}

// 窗口通过 box prop 传进来的实现优先
function runBox(name) {
  if (props.disabledControls[name]) return
  // 置顶抬起来的只是临时层级，不能算进「还原时该回到的那一层」，所以先记再置顶
  if (boxState.value === 'normal') zBeforeBox = zIndex.value
  // 控制键自己 @mousedown.stop 了，窗口的 mousedown 收不到，所以这里手动置顶
  if (!props.topMost) bringToFront()
  const custom = props.box[name]
  if (custom) return custom()
  return { minimize, maximize, restore }[name]()
}

const windowStyle = computed(() => {
  // Resizable windows, once they've been interacted with, are driven entirely in
  // pixel space. No CSS anchor / translate(drag) math — resize works for any
  // window uniformly (gallery left:2%, comments right:2%, ...).
  if (manual.active) {
    const s = {
      position: 'absolute',
      left: manual.x + 'px',
      top: manual.y + 'px',
      width: manual.w + 'px',
      height: manual.h + 'px',
      right: 'auto',
      bottom: 'auto',
      transform: 'none',
      zIndex: zIndex.value,
      '--pw-ox': '50%',
      '--pw-oy': '50%',
    }
    if (boxState.value === 'minimized') s.height = 'auto'
    if (edgeDir.value) s['--rc'] = resizeCursor(edgeDir.value)
    return s
  }
  const style = {
    zIndex: zIndex.value,
  }
  const verticalBase = props.top || '50%'
  const yShift = props.topAnchor ? `${drag.y}px` : `calc(-50% + ${drag.y}px)`
  // 哪条轴上带了 -50% 的居中位移
  let hCentered = false
  let vCentered = false

  if (props.bottom) {
    style.position = 'fixed'
    style.bottom = props.bottom
    style.left = '50%'
    style.transform = `translate(calc(-50% + ${drag.x}px), ${drag.y}px)`
    hCentered = true
  } else if (props.top && props.topAnchor) {
    style.position = 'fixed'
    style.top = props.top
    style.left = '50%'
    style.transform = `translate(calc(-50% + ${drag.x}px), ${drag.y}px)`
    hCentered = true
  } else if (props.centered) {
    style.position = 'fixed'
    style.top = verticalBase
    style.left = '50%'
    style.transform = `translate(calc(-50% + ${drag.x}px), calc(-50% + ${drag.y}px))`
    hCentered = true
    vCentered = true
  } else if (props.right) {
    style.position = 'fixed'
    style.top = verticalBase
    style.right = props.right
    style.transform = `translate(${drag.x}px, ${yShift})`
    vCentered = true
  } else if (props.left) {
    style.position = 'fixed'
    style.top = verticalBase
    style.left = props.left
    style.transform = `translate(${drag.x}px, ${yShift})`
    vCentered = true
  } else {
    style.transform = `translate(${drag.x}px, ${drag.y}px)`
  }
  /* 旋转轴心 rotate 合成在 transform 之后，
     transform 的设计契约就是"绘制之后再偏移"，位移先作用在顶点上，视觉中心此时不等于布局盒中心（layout阶段定死了）
     写死百分比的话，窗口被拖动之后仍旧绕默认位置那条中轴转 */
  style['--pw-ox'] = hCentered ? `${drag.x}px` : `calc(50% + ${drag.x}px)`
  style['--pw-oy'] = vCentered ? `${drag.y}px` : `calc(50% + ${drag.y}px)`
  if (props.width && props.width !== 'auto') {
    style.width = props.width
  }
  if (props.height && props.height !== 'auto') {
    style.height = props.height
  }
  if (edgeDir.value) {
    style['--rc'] = resizeCursor(edgeDir.value)
  }
  return style
})

function onWindowMouseDown(e) {
  if (props.bringToFrontOnClick && !props.topMost) {
    bringToFront()
  }
  // control buttons carry their own @mousedown.stop, so they never reach here;
  // this guard is just a safety net.
  if (e.target.closest('.pixel-control')) return
  if (props.resizable) {
    const dir = hitTest(e)
    if (dir) {
      e.preventDefault()
      startResize(e, dir)
      return
    }
  }
  if (e.target.closest('.pixel-titlebar') && !props.noDrag) {
    startDrag(e)
  }
}

// 鼠标移到窗口边缘 → 像 Windows 一样自动变 resize 光标（不画任何可见手柄）
function hitTest(e) {
  const el = windowRef.value
  if (!el || boxState.value !== 'normal') return ''
  const rect = el.getBoundingClientRect()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top
  let dir = ''
  if (y <= EDGE) dir += 'n'
  else if (y >= rect.height - EDGE) dir += 's'
  if (x <= EDGE) dir += 'w'
  else if (x >= rect.width - EDGE) dir += 'e'
  return dir
}

function onWindowMouseMove(e) {
  if (!props.resizable || resize.active || drag.isDragging || manual.dragging) return
  edgeDir.value = hitTest(e)
}

function onWindowMouseLeave() {
  edgeDir.value = ''
}

function onCloseClick() {
  if (props.disabledControls.close) return
  emit('close')
}

// 点击目标的祖先链里若有高于本窗口的层，说明点在上层浮层上
function isAboveOwnLayer(target) {
  for (let node = target; node && node !== document.documentElement; node = node.parentElement) {
    const raw = getComputedStyle(node).zIndex
    if (raw === 'auto') continue
    const z = Number(raw)
    if (Number.isFinite(z) && z > zIndex.value) return true
  }
  return false
}

function onDocumentMouseDown(e) {
  if (!props.clickOutsideToClose || !windowRef.value) return
  if (windowRef.value.contains(e.target)) return
  if (isAboveOwnLayer(e.target)) return
  emit('close')
}

onMounted(() => {
  nextTick(captureDefaultBox)
  if (props.clickOutsideToClose) {
    // 捕获阶段：必须在任意子元素 @mousedown.stop（如其它窗口标题栏的拖动）掐断冒泡之前触发，
    // 否则点到那些标题栏时 click-outside 永远收不到事件 → 详情窗关不掉
    document.addEventListener('mousedown', onDocumentMouseDown, true)
  }
})

function beginDrag(e) {
  // 如果上一次滑行还没停就又被抓住，先掐掉
  stopGlide()
  velSampler.reset()
  if (!props.topMost) {
    bringToFront()
  }
  // Windows already in pixel space (resizable, or switched there by minimize /
  // maximize) must drag via manual.x/y — translate(drag) no longer applies to them.
  if (props.resizable || manual.active) {
    ensureManual()
    manual.dragging = true
    manual.startMouseX = e.clientX
    manual.startMouseY = e.clientY
    manual.startX = manual.x
    manual.startY = manual.y
    return
  }
  drag.isDragging = true
  drag.startMouseX = e.clientX
  drag.startMouseY = e.clientY
  drag.startX = drag.x
  drag.startY = drag.y
}

function startDrag(e) {
  // 掐掉浏览器默认行为（文本选择 / 原生拖拽 / 滚动链）：拖动过程中任何一次原生滚动
  // 都会让「视觉位置」和「布局位置」错开，松手后就点不中窗口了。
  e.preventDefault()
  beginDrag(e)
  if (props.resizable || manual.active) {
    document.addEventListener('mousemove', onManualDrag)
    document.addEventListener('mouseup', stopManualDrag)
    return
  }
  document.addEventListener('mousemove', onDrag)
  document.addEventListener('mouseup', stopDrag)
}

// ── 触摸长按拖拽 ──
// 桌面鼠标的 mousedown/mousemove 在触摸下不派发完整序列，标题栏单独走一套长按起拖。
const touchHold = { timer: null, startX: 0, startY: 0, id: null, dragging: false }

function cancelTouchHold() {
  if (touchHold.timer) clearTimeout(touchHold.timer)
  touchHold.timer = null
  touchHold.dragging = false
}

function touchById(e, id) {
  for (const t of e.changedTouches) {
    if (t.identifier === id) return t
  }
  return null
}

function onTitleTouchStart(e) {
  if (props.noDrag || e.touches.length !== 1) return
  if (e.target.closest('.pixel-control')) return
  const t = e.touches[0]
  cancelTouchHold()
  touchHold.startX = t.clientX
  touchHold.startY = t.clientY
  touchHold.id = t.identifier
  touchHold.timer = setTimeout(() => {
    touchHold.timer = null
    touchHold.dragging = true
    beginDrag({ clientX: touchHold.startX, clientY: touchHold.startY })
  }, TOUCH_LONG_PRESS_MS)
}

function onTitleTouchMove(e) {
  if (touchHold.id === null) return
  const t = touchById(e, touchHold.id)
  if (!t) return
  if (!touchHold.dragging) {
    if (Math.hypot(t.clientX - touchHold.startX, t.clientY - touchHold.startY) > TOUCH_MOVE_TOLERANCE) {
      cancelTouchHold()
    }
    return
  }
  e.preventDefault()
  if (props.resizable || manual.active) onManualDrag(t)
  else onDrag(t)
}

function onTitleTouchEnd(e) {
  if (touchHold.id === null) return
  if (!touchById(e, touchHold.id)) return
  const wasDragging = touchHold.dragging
  cancelTouchHold()
  touchHold.id = null
  if (wasDragging) {
    if (props.resizable || manual.active) stopManualDrag()
    else stopDrag()
  }
}

function onTitleContextMenu(e) {
  // 长按标题栏不弹系统菜单，桌面右键保持原样
  if (touchHold.id !== null) e.preventDefault()
}

function onManualDrag(e) {
  if (!manual.dragging) return
  const dx = e.clientX - manual.startMouseX
  const dy = e.clientY - manual.startMouseY
  manual.x = manual.startX + dx
  manual.y = manual.startY + dy
  velSampler.sample(manual.x, manual.y)
  // 与 onDrag 一致：拖拽中的位置流，供「晃动检测」之类的消费方采样。
  emit('dragmove', { x: manual.x, y: manual.y })
}

function stopManualDrag() {
  const wasDragging = manual.dragging
  manual.dragging = false
  document.removeEventListener('mousemove', onManualDrag)
  document.removeEventListener('mouseup', stopManualDrag)
  if (wasDragging) {
    keepWindowGrabbable()
    startSkiGlide()
    emit('dragend')
  }
}

// 松手时窗口可能整条标题栏/可拖拽区域都在视口外，要移回来
function keepWindowGrabbable() {
  if (props.noKeepInView) return
  const root = windowRef.value
  if (!root) return
  const bar = root.querySelector('.pixel-titlebar') || root
  const { dx, dy } = keepInView(bar.getBoundingClientRect())
  if (!dx && !dy) return
  if (props.resizable || manual.active) {
    manual.x += dx
    manual.y += dy
  } else {
    drag.x += dx
    drag.y += dy
  }
}

function moveBy(dx, dy) {
  if (manual.active) {
    manual.x += dx
    manual.y += dy
  } else {
    drag.x += dx
    drag.y += dy
  }
}

/* 溜冰场模式：松手后接着滑，撞到视口边反弹。滑哪一种坐标由 moveBy 分流（manual / drag） */
const velSampler = createVelSampler()
let glideStop = null

function stopGlide() {
  glideStop?.()
  glideStop = null
}

function startSkiGlide() {
  if (!skiMode.value) return
  const { vx, vy } = velSampler.take()
  if (Math.hypot(vx, vy) < SKI_MIN_SPEED) return
  const root = windowRef.value
  if (!root) return
  stopGlide()
  glideStop = startGlide({
    getRect: () => root.getBoundingClientRect(),
    move: (dx, dy) => moveBy(dx, dy),
    vx,
    vy,
  })
}

defineExpose({
  windowRef,
  bringToFront,
  startDrag,
  moveBy,
  minimize,
  maximize,
  restore,
  boxState,
})

function onDrag(e) {
  if (!drag.isDragging) return
  const dx = e.clientX - drag.startMouseX
  const dy = e.clientY - drag.startMouseY
  drag.x = drag.startX + dx
  drag.y = drag.startY + dy
  velSampler.sample(drag.x, drag.y)
  // 拖拽中的位置流：拖拽期间每次 mousemove 都派发，供「晃动检测」之类的消费方采样。
  emit('dragmove', { x: drag.x, y: drag.y })
}

function stopDrag() {
  const wasDragging = drag.isDragging
  drag.isDragging = false
  document.removeEventListener('mousemove', onDrag)
  document.removeEventListener('mouseup', stopDrag)
  if (wasDragging) {
    keepWindowGrabbable()
    startSkiGlide()
    emit('dragend')
  }
}

function bringToFront() {
  // 最大化窗口已经站在最高那层，别被 nextZ 拉下来
  if (boxState.value === 'maximized') return
  zIndex.value = nextZ()
}

// ── Resize handles ──
function resizeCursor(dir) {
  // 单行方向优先于对角：原逻辑里 n/s/e/w 都不命中 n&&s / e&&w / ne||sw，
  // 会落到默认 nwse-resize，导致四条边全显示对角指针。
  if (dir === 'n' || dir === 's') return 'ns-resize'
  if (dir === 'e' || dir === 'w') return 'ew-resize'
  if (dir === 'ne' || dir === 'sw') return 'nesw-resize'
  if (dir === 'nw' || dir === 'se') return 'nwse-resize'
  return 'default'
}

function startResize(e, dir) {
  if (!windowRef.value) return
  if (!props.topMost) bringToFront()
  // Freeze into pixel space (also covers the case where the user resizes before
  // dragging: ensures manual.x/y/w/h carry the real rendered rect).
  ensureManual()
  resize.active = true
  resize.dir = dir
  resize.startX = e.clientX
  resize.startY = e.clientY
  resize.startLeft = manual.x
  resize.startTop = manual.y
  resize.startW = manual.w
  resize.startH = manual.h
  document.body.style.userSelect = 'none'
  document.body.style.cursor = resizeCursor(dir)
  document.addEventListener('mousemove', onResizeMove)
  document.addEventListener('mouseup', stopResize)
}

// Pure pixel-space resize. The grabbed edge follows the mouse; the opposite edge
// stays pinned. No knowledge of CSS anchors — works for left/right/top/bottom
// anchored windows identically. Result is written straight back to manual.
function onResizeMove(e) {
  if (!resize.active) return
  const dx = e.clientX - resize.startX
  const dy = e.clientY - resize.startY
  const dir = resize.dir
  let left = resize.startLeft
  let top = resize.startTop
  let width = resize.startW
  let height = resize.startH
  if (dir.includes('w')) { left = resize.startLeft + dx; width = resize.startW - dx }
  if (dir.includes('e')) { width = resize.startW + dx } // left edge pinned
  if (dir.includes('n')) { top = resize.startTop + dy; height = resize.startH - dy }
  if (dir.includes('s')) { height = resize.startH + dy } // top edge pinned
  width = Math.max(props.minWidth, Math.min(props.maxWidth, width))
  height = Math.max(props.minHeight, Math.min(props.maxHeight, height))
  // keep the opposite (un-grabbed) edge pinned
  if (dir.includes('w') && !dir.includes('e')) left = resize.startLeft + resize.startW - width
  if (dir.includes('n') && !dir.includes('s')) top = resize.startTop + resize.startH - height
  manual.x = Math.round(left)
  manual.y = Math.round(top)
  manual.w = Math.round(width)
  manual.h = Math.round(height)
}

function stopResize() {
  if (!resize.active) return
  resize.active = false
  edgeDir.value = ''
  document.body.style.userSelect = ''
  document.body.style.cursor = ''
  document.removeEventListener('mousemove', onResizeMove)
  document.removeEventListener('mouseup', stopResize)
}

onBeforeUnmount(() => {
  releaseMaximized(releaseSelf)
  stopGlide()
  cancelTouchHold()
  stopDrag()
  stopResize()
  if (props.clickOutsideToClose) {
    document.removeEventListener('mousedown', onDocumentMouseDown, true)
  }
})
</script>

<style scoped>
.pixel-window {
  background: #000000;
  border: 6px solid transparent;
  border-image-source: url('/assets/window_frame.png');
  border-image-slice: 6;
  border-image-width: 6px;
  border-image-repeat: round;
  border-radius: 8px;
  color: #ffffff;
  display: flex;
  flex-direction: column;
  overflow: hidden;
  position: relative;
}

.pixel-titlebar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 12px 18px;
  gap: 12px;
  user-select: none;
  -webkit-touch-callout: none;
  touch-action: none;
  cursor: move;
}

.pixel-titlebar__left {
  display: flex;
  align-items: center;
  gap: 8px;
  overflow: hidden;
}

/* 左上角图标（可选） */
.pixel-titlebar__icon {
  --icon-size: 28px;
  width: var(--icon-size);
  height: var(--icon-size);
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.pixel-titlebar__icon img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}

.pixel-titlebar__title {
  font-size: clamp(24px, 2.2vw, 34px);
  font-weight: bold;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.pixel-titlebar__controls {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}

.pixel-control {
  background: transparent;
  border: none;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  cursor: pointer;
}

.pixel-control img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}

.pixel-control:hover {
  opacity: 0.7;
}

.pixel-control.is-disabled,
.pixel-control.is-disabled:hover {
  cursor: default;
  filter: brightness(0.45);
  opacity: 0.7;
}

.pixel-window__content {
  padding: 18px;
  flex: 1;
  overflow: auto;
}

/* 最小化：只留标题栏，内容整块隐藏，高度自动收成标题栏 */
.pixel-window.is-minimized .pixel-window__content {
  display: none;
}

.pixel-window__chrome {
  position: absolute;
  inset: 0;
  pointer-events: none;
}
.pixel-window__chrome > * {
  pointer-events: auto;
}

/* ── Edge resize: Windows-style cursor change on hover, no visible handles ── */
.pixel-window.is-edge,
.pixel-window.is-edge .pixel-titlebar,
.pixel-window.is-edge .pixel-window__content {
  cursor: var(--rc);
}
</style>
