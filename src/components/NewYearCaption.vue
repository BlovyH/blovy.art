<template>
  <div
    v-if="isNewYear"
    class="ny-caption"
    :class="{ 'is-visible': visible }"
    aria-hidden="true"
  >
    <svg
      class="ny-defs"
      aria-hidden="true"
    >
      <defs>
        <filter
          id="ny-dilate-1"
          x="-25%"
          y="-25%"
          width="150%"
          height="150%"
          primitiveUnits="userSpaceOnUse"
          color-interpolation-filters="sRGB"
        >
          <feMorphology
            operator="dilate"
            radius="4"
          />
        </filter>
        <filter
          id="ny-dilate-2"
          x="-25%"
          y="-25%"
          width="150%"
          height="150%"
          primitiveUnits="userSpaceOnUse"
          color-interpolation-filters="sRGB"
        >
          <feMorphology
            operator="dilate"
            radius="8"
          />
        </filter>
      </defs>
    </svg>
    <p class="ny-lyric">
      <span class="ny-lyric__line">
        <span class="ny-lyric__text ny-lyric__text--halo">
          <span
            v-for="(ch, i) in chars"
            :key="i"
            class="ny-lyric__col"
            :style="colStyle(i)"
          >
            <span class="ny-lyric__ch">{{ ch }}</span>
          </span>
        </span>
        <span class="ny-lyric__text ny-lyric__text--outline">
          <span
            v-for="(ch, i) in chars"
            :key="i"
            class="ny-lyric__col"
            :style="colStyle(i)"
          >
            <span class="ny-lyric__ch">{{ ch }}</span>
          </span>
        </span>
        <span class="ny-lyric__text ny-lyric__text--fill">
          <span
            v-for="(ch, i) in chars"
            :key="i"
            class="ny-lyric__col"
            :style="colStyle(i)"
          >
            <span class="ny-lyric__ch">{{ ch }}</span>
          </span>
        </span>
      </span>
    </p>
  </div>
</template>

<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'

const TEXT = '*元旦快乐*'
const chars = [...TEXT]
const SHOW_MS = 8000

// 本地日期落在 1 月 1 日才演出
const now = new Date()
const isNewYear = now.getMonth() === 0 && now.getDate() === 1
const visible = ref(false)
let showTimer = 0
let enterRaf = 0

// 波浪幅度取整格，去看雪花飘飘的实现就行了
// TODO: 以后再多点地方用再考虑封装
const WAVE_AMP = 8
// keyframes 注入 head，内联样式引用的名字才不会被 scoped 改名
if (typeof document !== 'undefined' && isNewYear && !document.getElementById('ny-keyframes')) {
  const el = document.createElement('style')
  el.id = 'ny-keyframes'
  el.textContent = `@keyframes ny-wave {
  from { translate: 0 ${WAVE_AMP}px; }
  to { translate: 0 -${WAVE_AMP}px; }
}`
  document.head.appendChild(el)
}
const wave = (i) =>
  `ny-wave 1.2s steps(${WAVE_AMP * 2}, end) ${(i * -0.1).toFixed(2)}s infinite alternate`
const colStyle = (i) => ({ animation: wave(i) })

onMounted(() => {
  if (!isNewYear) return
  enterRaf = requestAnimationFrame(() => { visible.value = true })
  showTimer = setTimeout(() => { visible.value = false }, SHOW_MS)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(enterRaf)
  clearTimeout(showTimer)
})
</script>

<style scoped>
.ny-caption {
  --ny-fade-ms: 800ms;
  position: fixed;
  inset: 0;
  z-index: var(--z-snow);
  pointer-events: none;
  overflow: hidden;
  opacity: 0;
  transition: opacity var(--ny-fade-ms) ease-out;
}

.ny-caption.is-visible {
  opacity: 1;
}

.ny-lyric {
  position: absolute;
  top: 6vh;
  left: 0;
  right: 0;
  text-align: center;
  font-family: var(--font-pixel);
  font-size: 48px;
  font-weight: bold;
}

.ny-lyric__line {
  position: relative;
  display: inline-flex;
  align-items: flex-end;
  filter: drop-shadow(8px 8px 4px rgba(0, 0, 0, 0.55));
}

.ny-lyric__text {
  display: flex;
  column-gap: 12px;
}

.ny-lyric__text--halo,
.ny-lyric__text--outline {
  position: absolute;
  inset: 0;
}

.ny-lyric__text--halo {
  z-index: 1;
  color: #ffffff;
}

.ny-lyric__text--outline {
  z-index: 2;
  color: #000000;
}

.ny-lyric__text--halo .ny-lyric__ch {
  filter: url(#ny-dilate-2);
}

.ny-lyric__text--outline .ny-lyric__ch {
  filter: url(#ny-dilate-1);
}

.ny-lyric__text--fill {
  position: relative;
  z-index: 3;
  color: #ff0000;
}

.ny-lyric__col {
  position: relative;
  display: inline-flex;
  flex-direction: column;
  align-items: center;
  row-gap: 0;
}

.ny-lyric__ch {
  display: inline-block;
  line-height: 1;
}

.ny-defs {
  position: absolute;
  width: 0;
  height: 0;
  overflow: hidden;
}
</style>
