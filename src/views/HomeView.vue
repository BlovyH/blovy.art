<template>
  <main class="home" :class="{ 'is-backyard': backyardEntered }">
    <div class="desktop">
      <!-- RUN AWAY -->
      <img
        class="run-away"
        src="/assets/run_away.png"
        alt="RUN AWAY"
        @click="closePage"
      />

      <!-- Command Window -->
      <PixelWindow
        class="command-window"
        :show-title-bar="false"
        :bring-to-front-on-click="false"
        :initial-z-index="Z.COMMAND"
        width="20%"
      >
        <div class="command-content">
          <p class="command-line">&gt; Echo $USER $U_ALIAS</p>
          <p class="command-output">BLOVY</p>
          <p class="command-alias">蓝碱 らんけん</p>
        </div>
      </PixelWindow>

      <!-- printf Welcome Window -->
      <PixelWindow
        class="printf-window"
        :show-title-bar="false"
        :bring-to-front-on-click="false"
        :initial-z-index="Z.COMMAND_FRONT"
        width="44%"
      >
        <div class="printf-content">
          <p class="printf-line">
            <span class="prompt">&gt;</span> printf <span class="string">"${CYAN}%s${NC}\n"</span>             <span class="string">"$WELCOME_<button
              ref="langBtnRef"
              class="lang-btn"
              :class="{ 'is-open': langMenuOpen || langBtnHeld }"
              type="button"
              @click.stop="toggleLangMenu"
            >{{ lang }}</button>"</span>
          </p>
          <p
            class="welcome-text"
            :class="{ 'is-scrambling': isWelcomeScrambling }"
            :lang="lang === 'JP' ? 'ja' : undefined"
          >{{ displayWelcome }}</p>
        </div>
      </PixelWindow>

      <!-- 语言下拉 -->
      <Teleport to="body">
        <div ref="langMenuRef" class="lang-menu" :class="{ 'is-open': langMenuOpen }" :style="langMenuStyle">
          <div class="lang-menu__slide">
            <button
              v-for="code in LANGS"
              :key="code"
              class="lang-menu__item"
              type="button"
              :disabled="!isLangEnabled(code)"
              @click="pickLang(code)"
            >{{ code }}</button>
          </div>
        </div>
        <div class="lang-wip" :class="{ 'is-open': langMenuOpen }" :style="langWipStyle">
          <div class="lang-wip__slide">
            <div v-for="code in LANGS" :key="code" class="lang-wip__row">
              <span v-if="!isLangEnabled(code)" class="lang-wip__text">{{ tUi('lang.wip') }}</span>
            </div>
          </div>
        </div>
        <div
          class="i18n-tips"
          :class="{ 'is-hidden': !i18nTipsVisible || backyardEntered }"
          :style="i18nTipsStyle"
          ref="i18nTipsRef"
        >
          <img src="/assets/i18n_tips.png" alt="" @load="placeI18nTips" />
        </div>
      </Teleport>

      <!-- Gallery Window -->
      <PixelWindow
        ref="galleryWindowRef"
        class="gallery-window"
        title="GALLERY"
        width="66%"
        :resizable="true"
        :min-width="320"
        :min-height="240"
        :initial-z-index="Z.GALLERY"
        :disabled-controls="{ close: true }"
        @dragmove="onGalleryDragMove"
        @dragend="onGalleryDragEnd"
      >
        <template #controls-prepend>
          <Transition name="gallery-reset">
            <button
              v-if="galleryShuffled"
              class="gallery-reset"
              :class="{ 'is-charging': galleryResetCharging, 'is-ready': galleryResetReady, 'is-done': galleryResetDone }"
              :style="{ '--gallery-reset-ms': GALLERY_RESET_MS + 'ms' }"
              type="button"
              aria-label="Reset shuffle"
              @mousedown.stop
              @mouseenter="onGalleryResetEnter"
              @mouseleave="onGalleryResetLeave"
              @animationend="onGalleryResetChargeEnd"
              @click.stop="onGalleryResetClick"
            >
              <img src="/assets/btn_undo.png" alt="" draggable="false" @dragstart.prevent />
            </button>
          </Transition>
        </template>

        <div class="gallery-body">
          <div class="gallery-tabs">
            <template v-for="(cat, idx) in categories" :key="cat.value">
              <span
                class="tab"
                :class="{ active: activeCategory === cat.value }"
                @click="activeCategory = cat.value"
              >{{ cat.label }}</span>
              <span v-if="idx < categories.length - 1" class="tab-sep">|</span>
            </template>
          </div>
          <div class="gallery-main">
            <!-- 打乱时用 Vue 内置 FLIP（.shuffle-move）让缩略图滑到新位置 -->
            <TransitionGroup
              ref="galleryGridRef"
              name="shuffle"
              tag="div"
              class="gallery-grid"
              :class="{ 'no-anim': !shuffleWithAnim }"
            >
              <div
                v-for="(item, index) in filteredGalleryItems"
                :key="item.thumb"
                class="gallery-cell"
                :class="{
                  'has-chain': item.group.length,
                  'is-loaded': loadedThumbs.has(item.thumb),
                }"
              >
                <img
                  class="gallery-thumb"
                  :class="{
                    'is-loaded': loadedThumbs.has(item.thumb),
                    'is-tilted': isTilted(item),
                    'is-straightening': tilted[item.thumb]?.straightening,
                  }"
                  :style="thumbStyle(item)"
                  :src="item.thumb"
                  :alt="item.alt"
                  loading="lazy"
                  draggable="false"
                  @load="onThumbLoad(item)"
                  @click="onThumbClick(index, $event)"
                />
                <div v-if="item.group.length" class="gallery-chain">
                  <img
                    v-for="(src, ci) in item.group"
                    :key="ci"
                    class="gallery-chain__item"
                    :class="{ 'is-loaded': loadedThumbs.has(src.thumb) }"
                    :src="src.thumb"
                    :style="{ transitionDelay: ci * 40 + 'ms' }"
                    draggable="false"
                    @load="onChainLoad(src.thumb)"
                    @click="openDetail(index)"
                  />
                </div>
                <span v-if="item.group.length" class="gallery-chain__stack" aria-hidden="true"></span>
              </div>
            </TransitionGroup>
          </div>
        </div>
      </PixelWindow>

      <!-- Nothing Desktop Icon -->
      <DesktopIcon
        class="nothing-desktop-icon nothing-sky"
        :class="{ 'is-something': somethingOn }"
        initial-left="63%"
        initial-top="4%"
        @click="openNothingWindow"
      >
        <template #icon>
          <img
            class="desktop-icon-img"
            :src="somethingOn ? SOMETHING_ICON_SRC : NOTHING_ICON_SRC"
            alt="nothing"
            draggable="false"
            @dragstart.prevent
          />
        </template>
        <template #label>{{ somethingOn ? 'SOMETHING' : 'Nothing' }}</template>
      </DesktopIcon>

      <!-- Notice Sign (draggable, always on top like other desktop icons) -->
      <DesktopIcon
        class="notice-sign-icon"
        initial-left="68%"
        initial-top="18%"
        @click="dlg.start('noticeSign')"
      >
        <template #icon>
          <img class="desktop-icon-img" src="/assets/sign.png" alt="notice sign" draggable="false" @dragstart.prevent />
        </template>
      </DesktopIcon>

      <!-- Sunglasses Desktop Icon — 开关式：点一下全局加一层黄褐滤镜，再点取消 -->
      <DesktopIcon
        class="sunglasses-icon"
        initial-left="59%"
        initial-top="15%"
        @click="toggleSunglasses"
      >
        <template #icon>
          <img
            class="desktop-icon-img"
            :class="{ 'is-glow': sunglassesOn }"
            :src="sunglassesOn ? '/assets/sunglasses_glow.png' : '/assets/sunglasses.png'"
            alt="sunglasses"
            draggable="false"
            @dragstart.prevent
          />
        </template>
        <template #label>sunglasses</template>
      </DesktopIcon>

      <DesktopIcon
        v-if="!skiGone"
        ref="skiIconRef"
        class="ski-mode-icon"
        :class="{
          'is-ski-on': skiMode && !skiImpostor,
          'is-ski-fake': skiImpostor,
          'is-fleeing': skiFleeing,
        }"
        initial-left="70%"
        initial-top="32%"
        @pointerdown="onSkiPointerDown"
        @click="onSkiIconClick"
      >
        <template #icon>
          <div v-if="skiImpostor" class="ski-fake">
            <img
              class="desktop-icon-img ski-fake__arm"
              :src="SKI_MODE_ICON[0]"
              alt="ski mode"
              draggable="false"
              @dragstart.prevent
            />
            <img
              class="desktop-icon-img ski-fake__arm ski-fake__arm--turned"
              :src="SKI_MODE_ICON[0]"
              alt=""
              draggable="false"
              @dragstart.prevent
            />
          </div>
          <img
            v-else
            class="desktop-icon-img"
            :class="{ 'is-ski-glow': skiMode }"
            :src="skiMode ? SKI_MODE_ICON[1] : SKI_MODE_ICON[0]"
            alt="ski mode"
            draggable="false"
            @dragstart.prevent
          />
        </template>
        <template #label>{{ skiImpostor ? 'SKl M0DE' : 'SKI MODE' }}</template>
      </DesktopIcon>

      <!-- Torch Desktop Icon — 点亮后隐藏而非卸载否则会丢失拉伸状态 -->
      <DesktopIcon
        v-show="!torchOn && !torchGone"
        ref="torchIconRef"
        :class="[
          'torch-desktop-icon',
          { 'frame-on-hover': !torchLeaving, 'is-leaving': torchLeaving },
        ]"
        initial-left="5%"
        initial-top="32%"
        :always-top="false"
        :transformable="!torchLeaving"
        @mousedown="onTorchDragPause"
        @click="onTorchClick"
      >
        <template #icon>
          <img class="desktop-icon-img" src="/assets/torch.png" alt="torch" draggable="false" @dragstart.prevent />
        </template>
      </DesktopIcon>

      <!-- 手电筒熄灭按钮：点亮后原地取代 torch 图标，点一下熄灭、图标回归。
           定位与 torch 图标同锚点（见 .torch-off-btn）。 -->
      <button v-if="torchOn" class="torch-off-btn" @click="onTorchOff">
        {{ tUi('torch.done.label') }}
      </button>

      <!-- Social Links Window -->
      <PixelWindow
        class="social-window"
        title="SOCIAL LINKS"
        :controls="{ minimize: false, maximize: false, close: false }"
        width="21%"
      >
        <div
          ref="socialBodyRef"
          class="social-body"
          :style="{ '--sl-height': socialHeight + 'px' }"
        >
          <div class="social-icons-row">
            <div
              v-for="(item, idx) in socialLinks"
              :key="item.key"
              class="social-item"
              :class="{
                'social-item--first': idx === 0,
                'social-item--last': idx === socialLinks.length - 1,
              }"
            >
              <a class="social-card" :href="item.href" :title="item.label" target="_blank" rel="noopener noreferrer">
                <img class="social-icon-img" :src="item.icon" :alt="item.label" />
                <span class="social-label">{{ item.label }}</span>
              </a>
            </div>
            <div class="social-email" @click="copyEmail">
              <span class="email-default-text">contact via email</span>
              <div class="email-hover-content">
                <span class="email-address">email@blovy.art</span>
                <span class="email-copy-btn">{{ emailCopyText }}</span>
              </div>
            </div>
          </div>
        </div>
      </PixelWindow>

      <!-- Comments, Notes Window -->
      <PixelWindow
        class="comments-window"
        title="COMMENTS, NOTES"
        :show-minimize="true"
        :show-maximize="true"
        :resizable="true"
        :min-width="260"
        :min-height="200"
        width="33%"
        :initial-z-index="Z.COMMENTS"
        :disabled-controls="{ close: true }"
      >
        <template #chrome>
          <KajiuBadge @focus="focusKajiuWindow" />
        </template>
        <div class="comments-body">
          <a
            v-for="note in displayedNotes"
            :key="note.title"
            class="note-item"
            :href="note.link || null"
            target="_blank"
            rel="noopener noreferrer"
          >
            <img v-if="note.pinned" class="note-pin" :src="PIN_ICON" alt="pinned" />
            <div class="note-main">
              <p class="note-title">{{ note.title }}</p>
              <p class="note-tags">{{ formatTags(note.tags) }}</p>
            </div>
            <time class="note-date">{{ note.date }}</time>
          </a>
        </div>
      </PixelWindow>

      <IndirectyStage
        v-if="indirectyVisible"
        ref="iyStage"
        @close="indirectyVisible = false"
      />

      <!-- Doujin Projects Window -->
      <div
        ref="doujinOuterRef"
        class="doujin-outer"
        :class="{ 'expand-up': expandUp && isExpanded, expanded: isExpanded, 'is-charging': isDpCharging }"
        :style="{ '--dp-height': expandHeight + 'px', '--dp-hover-ms': DOUJIN_HOVER_MS + 'ms', '--dp-easing': chargeEasing }"
      >
        <PixelWindow
          ref="doujinWindowRef"
          class="doujin-window-inner"
  :show-title-bar="false"
  width="100%"
  :initial-z-index="Z.DP"
  no-keep-in-view
          @mouseenter="onDoujinEnter"
          @mouseleave="onDoujinLeave"
          @dragend="onDoujinDragEnd"
          @animationend="onDpChargeEnd"
        >
          <div
            class="doujin-collapsible"
          >
            <div class="doujin-header" @mousedown.stop="handleDoujinDrag">
              <span class="doujin-title-text">DOUJIN PROJECTS</span>
              <img
                class="doujin-logo-small"
                :src="doujinWindowIcon"
                alt="Doujin Projects logo"
              />
            </div>
            <div
              ref="doujinContentRef"
              class="doujin-content"
            >
              <div class="doujin-body">
                <div
                  v-for="(project, idx) in doujinProjects"
                  :key="project.title"
                  class="doujin-item"
                  @click="openDpDetail(idx)"
                >
                  <div class="doujin-info">
                    <p class="doujin-title">{{ project.title }}</p>
                    <p class="doujin-tags">{{ project.tags }}</p>
                  </div>
                  <img
                    class="doujin-logo"
                    :src="project.logo"
                    :alt="project.title"
                  />
                </div>
              </div>
            </div>
          </div>
        </PixelWindow>
      </div>

    </div>

    <!-- Bottom Button -->
    <button class="power-btn drag-top" v-draggable @click="onPowerBtnClick">巨硬™办公室力量点2003</button>

    <!-- Footer -->
    <footer class="site-footer">
      <p>© Blovy 2024-{{ currentYear }}</p>
      <p></p>
    </footer>

    <!-- Dialog Flow Runner: 全局挂一次，按 flows.js 自动渲染对话 / 选项 -->
    <DialogFlowRunner />
    <ContextMenu
      :visible="tiltMenu.visible"
      :x="tiltMenu.x"
      :y="tiltMenu.y"
      :items="TILT_MENU_ITEMS"
      @select="onTiltMenuSelect"
      @close="tiltMenu.visible = false"
    />

    <!-- Image Detail Window -->
    <ImageDetailWindow
      v-if="detailVisible && filteredGalleryItems[detailIndex]"
      :item="filteredGalleryItems[detailIndex]"
      :current-index="detailIndex"
      :total="filteredGalleryItems.length"
      :side="detailSide"
      :scroll-hint-color="filteredGalleryItems[detailIndex]?.scrollHintColor"
      @close="closeDetail"
      @prev="detailPrev"
      @next="detailNext"
      @random="detailRandom"
      @download="detailDownload"
    />

    <!-- Doujin Project Detail Window -->
    <DPDetailWindow
      v-if="dpDetailVisible && dpDetailItem"
      :item="dpDetailItem"
      :vertical="dpDetailVertical"
      :overrides="dpButtonOverrides"
      :tooltip-text="dpTooltipText"
      @close="closeDpDetail"
      @action="onDpAction"
    >
      <template #preview>
        <DPPreview :name="dpDetailItem.preview" :item="dpDetailItem" />
      </template>
    </DPDetailWindow>

    <!-- Nothing Search Window -->
    <div v-if="nothingVisible" class="nothing-stage">
      <NothingWindow @close="closeNothingWindow" @something="somethingOn = $event" />
    </div>

    <!-- Mobile Notice Toast -->
    <CenterToast
      v-if="mobileNoticeVisible"
      :title="tUi('ui.mobile.title')"
      :message="tUi('ui.mobile.message')"
      :confirm-text="tUi('ui.mobile.confirm')"
      @close="mobileNoticeVisible = false"
    />

    <!-- StickyKeys neta Toast (non-blocking, draggable, top-left) -->
    <WinToast
      v-if="stickyVisible"
      title="StickyKeys"
      icon="⚠"
      :message="stickyMessage"
      description="StickyKeys lets you activate ?!%$!? mode. The shortcut to turn it on is to tap the <br><span style='font-family: var(--font-fangsong)'>巨硬™办公室力量点2003</span> button 5 times in a row."
      :buttons="[{ label: 'Yes', value: 'yes' }, { label: 'No', value: 'no' }]"
      @action="onStickyAction"
    />
    <div v-if="sunglassesOn" class="sunglasses-filter" aria-hidden="true"></div>

    <Transition name="toggle-banner" mode="out-in" @after-enter="endToggleBanner">
      <img
        v-if="toggleBanner"
        :key="toggleBanner"
        class="toggle-banner"
        :src="TOGGLE_BANNER_SRC[toggleBanner]"
        alt=""
        aria-hidden="true"
        draggable="false"
        @dragstart.prevent
      />
    </Transition>

    <TorchLayer :enabled="torchOn" :armed="torchArmed" mode="dark" :radius="220" :stretch-y="torchVariant === 'tallch' ? TALLCH_STRETCH : 1" :intensity="0.9" />

    <TorchRevealLayer>
      <TorchMark anchor=".nothing-desktop-icon .desktop-icon__label">WIKI</TorchMark>
      <TorchMark anchor=".welcome-text" :text="tUi('home.welcome.torch')">{{ tUi('torch.mark.adwebture') }}</TorchMark>
    </TorchRevealLayer>

    <Screensaver />

    <SnowLayer
      v-if="snowActive"
      @end="stopSnow"
    />

    <NewYearCaption />

    <!-- 长按 SKI MODE 图标弹出的「有多滑」滑条：固定定位，挂在图标正上方 -->
    <SkiSlider
      v-if="skiSliderOpen"
      :x="skiSliderAt.x"
      :y="skiSliderAt.y"
      @close="skiSliderOpen = false"
    />

    <BackyardEntrance />

    <BackyardStage />

    <KajiuWindow v-if="kajiuWindowOpen" ref="kajiuWinRef" />

    <div class="backyard-fade" :class="{ 'is-on': backyardFading }" aria-hidden="true"></div>
  </main>
</template>

<script setup>
import { onMounted, onBeforeUnmount, nextTick, ref, computed, watch } from 'vue'
import PixelWindow from '@/components/PixelWindow.vue'
import ImageDetailWindow from '@/components/ImageDetailWindow.vue'
import DialogFlowRunner from '@/components/DialogFlowRunner.vue'
import ContextMenu from '@/components/ContextMenu.vue'
import { useDialogFlow } from '@/dialogs/useDialogFlow.js'
import { lang, ENABLED_LANGS, tUi } from '@/i18n.js'
import DPDetailWindow from '@/components/DPDetailWindow.vue'
import DPPreview from '@/components/DPPreview.vue'
import KajiuWindow from '@/kajiu/KajiuWindow.vue'
import { kajiuWindowOpen } from '@/kajiu/kajiuHours.js'
import KajiuBadge from '@/kajiu/KajiuBadge.vue'
import NothingWindow from '@/components/NothingWindow.vue'
import { SKI_MODE_ICON, skiImpostor, skiMode, toggleSkiMode } from '@/skiMode.js'
import { SKI_BOUNCE, SKI_MIN_SPEED } from '@/skiGlide.js'
import DesktopIcon from '@/components/DesktopIcon.vue'
import CenterToast from '@/components/CenterToast.vue'
import WinToast from '@/components/WinToast.vue'
import TorchLayer from '@/components/TorchLayer.vue'
import TorchRevealLayer from '@/torch/TorchRevealLayer.vue'
import TorchMark from '@/torch/TorchMark.vue'
import { torchOn } from '@/torch/torchState.js'
import Screensaver from '@/components/Screensaver.vue'
import SnowLayer from '@/components/SnowLayer.vue'
import NewYearCaption from '@/components/NewYearCaption.vue'
import SkiSlider from '@/components/SkiSlider.vue'
import BackyardEntrance from '@/backyard/BackyardEntrance.vue'
import BackyardStage from '@/backyard/BackyardStage.vue'
import IndirectyStage from '@/indirecty/IndirectyStage.vue'
import { snowActive, stopSnow } from '@/snowTrigger.js'
import {
  buildSlugs,
  hashTarget,
  parseHashSlug,
  shouldWriteHash,
  findSlugIndex,
} from '@/utils/galleryHash.js'
import {
  backyardEntered,
  backyardFading,
  clearBackyardTimers,
} from '@/backyard/backyard.js'
import { Z, nextZ } from '@/stores/windowZ.js'
import { CONTENT_DATA_URL, CONTENT_POLL_INTERVAL_MS } from '@/config/data.js'
import { useShakeDetect } from '@/composables/useShakeDetect.js'
import { useScrambleText } from '@/composables/useScrambleText.js'
import * as dpActions from '@/dpActions.js'

// 对话流引擎（模块级单例）：任意触发器调 dlg.start(key) 播放 flows.js 里对应的一串对话。
// 全局单串、非抢占、无队列——当前有流在跑时再 start 会被忽略。
const dlg = useDialogFlow()

// i18n
const LANGS = ['ZH', 'EN', 'JP']
// dev 全开方便调翻译，缺词条回退 EN；生产只放开 ENABLED_LANGS
const isLangEnabled = (code) => import.meta.env.DEV || ENABLED_LANGS.includes(code)
const welcomeText = computed(() => tUi('home.welcome'))
const WELCOME_SCRAMBLE_MS = 222
const WELCOME_SCRAMBLE_TICK_MS = 32
const { displayText: displayWelcome, isScrambling: isWelcomeScrambling } = useScrambleText(welcomeText, {
  durationMs: WELCOME_SCRAMBLE_MS,
  tickMs: WELCOME_SCRAMBLE_TICK_MS,
})
const langMenuOpen = ref(false)
const langMenuAt = ref({ x: 0, y: 0, h: 0 })
const langBtnRef = ref(null)
const langMenuRef = ref(null)
const langMenuWidth = ref(0)
// 下拉与彩带是先后两段，间隔略小于单段时长使末尾轻微重叠
const LANG_ANIM_MS = 180
const LANG_SEQ_MS = 150
const hasLangWip = LANGS.some(code => !isLangEnabled(code))
// 收起期间按钮被不透明菜单盖住，撑到菜单隐藏后再缩回，宽度恢复才是可见的动画
const LANG_HOLD_MS = LANG_ANIM_MS + (hasLangWip ? LANG_SEQ_MS : 0)
const langBtnHeld = ref(false)
let langHoldTimer = 0

function closeLangMenu() {
  langMenuOpen.value = false
  langBtnHeld.value = true
  clearTimeout(langHoldTimer)
  langHoldTimer = setTimeout(() => {
    langBtnHeld.value = false
  }, LANG_HOLD_MS)
}

// 收起时列表上移，把当前语言归位到最顶部，行号和行高走 CSS 变量
const langMenuStyle = computed(() => {
  const shift = Math.max(0, LANGS.indexOf(lang.value))
  return {
    left: langMenuAt.value.x + 'px',
    top: langMenuAt.value.y + 'px',
    '--lang-row': langMenuAt.value.h + 'px',
    '--lang-shift': String(shift),
    '--lang-count': String(LANGS.length),
    '--lang-anim': LANG_ANIM_MS + 'ms',
    '--lang-seq': (hasLangWip ? LANG_SEQ_MS : 0) + 'ms',
    zIndex: Z.MENU,
  }
})

const langWipStyle = computed(() => ({
  ...langMenuStyle.value,
  left: langMenuAt.value.x + langMenuWidth.value + 'px',
}))

function focusKajiuWindow() {
  kajiuWinRef.value?.focus()
}
const kajiuWinRef = ref(null)

// 进页面时在语言按钮上方漂浮一会儿，之后渐隐
const I18N_TIPS_SHOW_MS = 8000
const i18nTipsVisible = ref(true)
const i18nTipsAt = ref({ x: 0, y: 0 })
const i18nTipsRef = ref(null)
const i18nTipsStyle = computed(() => ({
  left: i18nTipsAt.value.x + 'px',
  top: i18nTipsAt.value.y + 'px',
  zIndex: Z.COMMAND_FRONT,
}))
let i18nTipsTimer = 0
// 图片加载完才有高度，挂载时和 load 后各定位一次；矮屏上按钮贴近顶端，图片整体上移会出画，这里留最小顶边距
function placeI18nTips() {
  const rect = langBtnRef.value?.getBoundingClientRect()
  if (!rect || !rect.width) return
  const h = i18nTipsRef.value?.offsetHeight ?? 0
  i18nTipsAt.value = { x: rect.left, y: Math.max(rect.top - 12, h + 20) }
}
onMounted(async () => {
  await nextTick()
  placeI18nTips()
  i18nTipsTimer = setTimeout(() => { i18nTipsVisible.value = false }, I18N_TIPS_SHOW_MS)
})
onBeforeUnmount(() => clearTimeout(i18nTipsTimer))
function toggleLangMenu() {
  if (langMenuOpen.value) {
    closeLangMenu()
    return
  }
  const rect = langBtnRef.value?.getBoundingClientRect()
  if (!rect) return
  langMenuAt.value = { x: rect.left, y: rect.top, h: rect.height }
  langMenuWidth.value = langMenuRef.value?.getBoundingClientRect().width ?? 0
  langMenuOpen.value = true
}

function pickLang(code) {
  if (isLangEnabled(code)) lang.value = code
  closeLangMenu()
}

function onLangOutside(e) {
  if (!langMenuOpen.value) return
  if (e.target.closest('.lang-btn') || e.target.closest('.lang-menu')) return
  closeLangMenu()
}

const sunglassesOn = ref(false)

// 切换太阳镜时在左上角闪一张横幅。'' = 不显示，'on' / 'off' 决定用哪张。
// 整段演出（含提前退场）全在 CSS 的 @keyframes toggle-banner-swoop 里，这里只负责切换 src；
// 动画结束时由 after-enter 收尾——所以没有停留计时器，JS 也不需要知道动画有多长。
const TOGGLE_BANNER_SRC = {
  on: '/assets/sunglasses_on.png',
  off: '/assets/sunglasses_off.png',
}
const toggleBanner = ref('')

function preloadToggleBanners() {
  for (const src of Object.values(TOGGLE_BANNER_SRC)) {
    const img = new Image()
    img.src = src
  }
}

// 夜间判定取访客本机时钟（new Date 走浏览器所在时区），不是服务器时间 —— 这里要的正是「他那边几点」。
const NIGHT_FROM_HOUR = 19
const NIGHT_TO_HOUR = 6

function isNight() {
  const h = new Date().getHours()
  return h >= NIGHT_FROM_HOUR || h < NIGHT_TO_HOUR
}

// 开着滤镜跨过入夜那一刻要自动摘掉。一次性定时器算到点时刻，不做轮询 —— 可能要挂好几个小时。
let nightOffTimer = null

function turnSunglassesOff() {
  clearTimeout(nightOffTimer)
  nightOffTimer = null
  sunglassesOn.value = false
  toggleBanner.value = 'off'
  dlg.start('sunglassesNightOff')
}

function scheduleNightOff() {
  clearTimeout(nightOffTimer)
  const now = new Date()
  const at = new Date(now)
  at.setHours(NIGHT_FROM_HOUR, 0, 0, 0)
  nightOffTimer = setTimeout(() => {
    // 后台标签页的定时器会被节流、休眠期间也不走，所以醒过来再确认一次，没到点就重排
    if (!isNight()) {
      scheduleNightOff()
      return
    }
    turnSunglassesOff()
  }, at - now)
}

function toggleSunglasses() {
  if (isNight()) {
    dlg.start('sunglassesNight')
    return
  }
  sunglassesOn.value = !sunglassesOn.value
  toggleBanner.value = sunglassesOn.value ? 'on' : 'off'
  if (sunglassesOn.value) scheduleNightOff()
  else {
    clearTimeout(nightOffTimer)
    nightOffTimer = null
  }
}

// 长按 SKI MODE 图标呼出「有多滑」的滑条：按住不动才算，中途挪动就取消 ——
// 否则每次拖图标都会弹出来。松开那下的 click 由 skiLongPressed 拦掉，免得顺手把开关也切了。
const SKI_LONG_PRESS_MS = 500
const SKI_PRESS_SLOP = 4 // 按下后挪动超过这个像素就算拖动，不算长按

const skiSliderOpen = ref(false)
const skiSliderAt = ref({ x: 0, y: 0 })
let skiPressTimer = 0
let skiPressX = 0
let skiPressY = 0
let skiLongPressed = false

function openSkiSlider() {
  const el = skiIconRef.value?.$el
  if (!el) return
  const r = el.getBoundingClientRect()
  skiSliderAt.value = { x: r.left + r.width / 2, y: r.top }
  skiSliderOpen.value = true
}

function cancelSkiPress() {
  clearTimeout(skiPressTimer)
  window.removeEventListener('pointermove', onSkiPressMove)
  window.removeEventListener('pointerup', onSkiPressUp)
}

function onSkiPressMove(e) {
  if (skiLongPressed) return
  if (Math.hypot(e.clientX - skiPressX, e.clientY - skiPressY) > SKI_PRESS_SLOP) cancelSkiPress()
}

function onSkiPressUp() {
  cancelSkiPress()
}

function onSkiPointerDown(e) {
  if (e.button !== undefined && e.button !== 0) return
  // 冒牌货不给真功能：它没有溜冰场可调
  if (skiImpostor) return
  skiLongPressed = false
  skiPressX = e.clientX
  skiPressY = e.clientY
  clearTimeout(skiPressTimer)
  skiPressTimer = setTimeout(() => {
    skiLongPressed = true
    openSkiSlider()
  }, SKI_LONG_PRESS_MS)
  window.addEventListener('pointermove', onSkiPressMove)
  window.addEventListener('pointerup', onSkiPressUp)
}

function onSkiIconClick() {
  // 刚才是长按（滑条已经弹出）：这一次 click 不算切换
  if (skiLongPressed) {
    skiLongPressed = false
    return
  }
  if (!skiImpostor) {
    toggleSkiMode()
    return
  }
  if (skiFleeing.value) return
  if (skiMode.value) toggleSkiMode()
  skiFleePending = true
  dlg.start('skiImpostor')
}

// 冒牌货的逃跑：先像溜冰场里的窗口那样滑行 → 撞视口边反弹，弹够回合数就加速飞出视口消失。
const SKI_FLEE_SPEED = 6666 // 起飞速度（px/s），斜着甩出去
const SKI_FLEE_FRICTION = 0.9 // 每秒剩下的速度比例。正牌那档（skiGlide 的 SKI_FRICTION_DEFAULT）太黏
const SKI_FLEE_BOUNCES = 6 // 弹够几个回合就飞走
const SKI_FLEE_OUT_SPEED = 2600 // 飞走段的初速（px/s）
const SKI_FLEE_OUT_ACCEL = 4200 // 飞走段的加速度（px/s²）——越飞越快，不是匀速飘走
const SKI_FLEE_OUT_RISE = 0.6 // 飞走方向的纵向分量（相对水平分量），永远是往画面外飞

const skiGone = ref(false)
const skiFleeing = ref(false)
const skiIconRef = ref(null)
let skiFleePending = false
let skiFleeRaf = null
let skiFleeLast = 0
let skiFleeX = 0
let skiFleeY = 0

function startSkiFlee() {
  const el = skiIconRef.value?.$el
  if (!el) return
  skiFleeing.value = true
  skiFleeX = 0
  skiFleeY = 0
  skiFleeLast = performance.now()

  const r = el.getBoundingClientRect()
  const awayX = r.left + r.width / 2 < window.innerWidth / 2 ? -1 : 1
  let vx = awayX * SKI_FLEE_SPEED * 0.8
  let vy = SKI_FLEE_SPEED * 0.6
  let bounces = 0
  let flying = false
  let flyX = 0
  let flyY = 0
  let flySpeed = 0

  function step(now) {
    const dt = Math.min((now - skiFleeLast) / 1000, 0.05)
    skiFleeLast = now
    if (flying) {
      flySpeed += SKI_FLEE_OUT_ACCEL * dt
      skiFleeX += flyX * flySpeed * dt
      skiFleeY += flyY * flySpeed * dt
    } else {
      skiFleeX += vx * dt
      skiFleeY += vy * dt
      const k = Math.pow(SKI_FLEE_FRICTION, dt)
      vx *= k
      vy *= k
      const b = el.getBoundingClientRect()
      if (b.left < 0 && vx < 0) {
        vx = -vx * SKI_BOUNCE
        bounces++
        skiFleeX -= b.left
      } else if (b.right > window.innerWidth && vx > 0) {
        vx = -vx * SKI_BOUNCE
        bounces++
        skiFleeX += window.innerWidth - b.right
      }
      if (b.top < 0 && vy < 0) {
        vy = -vy * SKI_BOUNCE
        bounces++
        skiFleeY -= b.top
      } else if (b.bottom > window.innerHeight && vy > 0) {
        vy = -vy * SKI_BOUNCE
        bounces++
        skiFleeY += window.innerHeight - b.bottom
      }
      if (bounces >= SKI_FLEE_BOUNCES || Math.hypot(vx, vy) < SKI_MIN_SPEED) {
        const dx = b.left + b.width / 2 < window.innerWidth / 2 ? -1 : 1
        const len = Math.hypot(1, SKI_FLEE_OUT_RISE)
        flyX = dx / len
        flyY = -SKI_FLEE_OUT_RISE / len
        flySpeed = SKI_FLEE_OUT_SPEED
        flying = true
      }
    }
    el.style.setProperty('--ski-flee-x', skiFleeX + 'px')
    el.style.setProperty('--ski-flee-y', skiFleeY + 'px')

    const out = el.getBoundingClientRect()
    if (
      out.bottom < 0 ||
      out.top > window.innerHeight ||
      out.right < 0 ||
      out.left > window.innerWidth
    ) {
      skiGone.value = true
      stopSkiFlee()
      return
    }
    skiFleeRaf = requestAnimationFrame(step)
  }
  skiFleeRaf = requestAnimationFrame(step)
}

function stopSkiFlee() {
  if (skiFleeRaf) cancelAnimationFrame(skiFleeRaf)
  skiFleeRaf = null
  skiFleeing.value = false
}

// 整段animation 跑到 100% 时触发（此时横幅已经滑回视口外）：移除 DOM，等待下次切换。
function endToggleBanner() {
  toggleBanner.value = ''
}

// 手电筒开关：默认关，只有 torch 彩蛋对话里选了 YES 才点亮。
// armed = 选项框停留期间预先记录光标位置，这样选 YES 点亮时光晕已经在鼠标处。
// torch 与 tallch 都走「Use it? YES/NO」分支，故两者 choice 步都需 armed。
// 当前点亮的是 torch 还是 tallch —— 决定熄灭对话里的名词。
const torchVariant = ref('torch')
// tallch 点亮时光晕纵向拉长的倍率
const TALLCH_STRETCH = 2.2
// 离场态：熄灭对话播完后图标缓慢左移，直到完全移出视口。
const torchLeaving = ref(false)
const torchGone = ref(false)
const torchIconRef = ref(null)
// 左移速度（px/s）。离场位移逐帧直接写进元素的 --drift-x，不走响应式，避免每帧重渲染。
const TORCH_DRIFT_SPEED = 40
// 熄灭对话播完后要接着做离场动画，故需要知道「刚才那条就是熄灭对话」。
let torchLeavingPending = false
let torchDriftRaf = null
let torchDriftLast = 0
let torchDriftX = 0
let torchDriftPaused = false

const isTorchFamilyChoice = () =>
  dlg.currentStep.value === 'choice' &&
  (dlg.activeKey.value === 'torchFound' || dlg.activeKey.value === 'tallchFound')
const torchArmed = computed(isTorchFamilyChoice)
watch(
  () => [dlg.activeKey.value, dlg.currentStep.value],
  ([key, step]) => {
    // 选 YES 点亮手电筒——torch 与 tallch 共用此副作用。
    if (step === 'yes' && (key === 'torchFound' || key === 'tallchFound')) {
      torchOn.value = true
      torchVariant.value = key === 'tallchFound' ? 'tallch' : 'torch'
    }
    // 熄灭对话播完（流自关，activeKey 归 null）→ 开始离场左移。
    if (key === null && torchLeavingPending) {
      torchLeavingPending = false
      startTorchLeaving()
    }
    // 冒牌 SKI MODE 嘲讽完（流自关）→ 滑行弹几下再飞走。
    if (key === null && skiFleePending) {
      skiFleePending = false
      startSkiFlee()
    }
  }
)

// 关灯入口：屏幕上的「I'M DONE WITH IT」按钮，点亮后原地取代 torch 图标。
function onTorchOff() {
  torchOn.value = false
  torchLeavingPending = true
  // 与 "You lit the ..." 是同一件事的后续步骤：即便那句还没被点掉也要顶上去，
  // 否则用户忘了关就永远看不到 sad 这句。
  dlg.start(torchVariant.value === 'tallch' ? 'tallchDone' : 'torchDone', {
    preempt: true,
  })
}

function startTorchLeaving() {
  torchLeaving.value = true
  torchDriftX = 0
  torchDriftPaused = false
  torchDriftLast = performance.now()
  torchDriftRaf = requestAnimationFrame(torchDriftStep)
}

function torchDriftStep(now) {
  const el = torchIconRef.value?.$el
  if (!el) return
  const dt = (now - torchDriftLast) / 1000
  torchDriftLast = now
  if (!torchDriftPaused) {
    torchDriftX -= TORCH_DRIFT_SPEED * dt
    el.style.setProperty('--drift-x', torchDriftX + 'px')
  }
  // 完全移出视口左侧 → 停掉循环并卸载图标。
  if (el.getBoundingClientRect().right < 0) {
    torchGone.value = true
    stopTorchLeaving()
    return
  }
  torchDriftRaf = requestAnimationFrame(torchDriftStep)
}

function stopTorchLeaving() {
  if (torchDriftRaf) cancelAnimationFrame(torchDriftRaf)
  torchDriftRaf = null
  torchLeaving.value = false
  torchDriftPaused = false
  window.removeEventListener('mouseup', onTorchDragResume)
}

// 离场期间仍可拖拽：按下暂停左移，松手后从当前位置继续（不回退到按下前的位置）。
function onTorchDragPause() {
  if (!torchLeaving.value) return
  torchDriftPaused = true
  window.addEventListener('mouseup', onTorchDragResume, { once: true })
}

function onTorchDragResume() {
  torchDriftPaused = false
}

const doujinWindowRef = ref(null)
const doujinContentRef = ref(null)
const doujinOuterRef = ref(null)
const galleryWindowRef = ref(null)
const isExpanded = ref(false)
const expandUp = ref(false)
const expandHeight = ref(0)
const galleryItems = ref([])
// 洗牌前的原始顺序，重置按钮据此还原（按 thumb 记，洗牌只重排不换对象）
const galleryOriginalOrder = ref([])
// 洗牌后才显示重置按钮，重置 / 内容重载后还原就收起
const galleryShuffled = ref(false)
// 重置按钮 hover 充满才可按，角速度匀速，蒙版/animation 不支持时定时器兜底
const GALLERY_RESET_MS = 500
const GALLERY_RESET_FALLBACK_MS = 32
const galleryResetCharging = ref(false)
const galleryResetReady = ref(false)
// 点击后置静态满绿，退场只留 pop-out，避免 forwards 的充能动画拖长 leave
const galleryResetDone = ref(false)
let galleryResetTimer = null
const loadedThumbs = ref(new Set())
const preloadedGalleryPreview = new Set()
const onChainLoad = (thumb) => {
  const s = new Set(loadedThumbs.value)
  s.add(thumb)
  loadedThumbs.value = s
}

const onThumbLoad = (item) => {
  const s = new Set(loadedThumbs.value)
  s.add(item.thumb)
  loadedThumbs.value = s
  dropTilted(item.thumb)
  // 视口内缩略图加载完成后，顺带预热详情预览图（preview 优先，原图兜底），点开即秒显
  const previewUrl = item.preview || item.highResSrc
  if (previewUrl && !preloadedGalleryPreview.has(previewUrl)) {
    preloadedGalleryPreview.add(previewUrl)
    const img = new Image()
    img.src = previewUrl
  }
}
const notes = ref([])
// 置顶文章：pinned 字段来自 content.json；displayedNotes 把置顶项按原数组顺序提到最前
const displayedNotes = computed(() => {
  const list = notes.value || []
  return [...list.filter((n) => n.pinned), ...list.filter((n) => !n.pinned)]
})
// 图钉占位图（本地 assets 无效路径，待你出图覆盖 public/assets/pin.png 同名即可）
const PIN_ICON = '/assets/pin.png'
const doujinProjects = ref([])
const doujinWindowIcon = ref('/assets/placeholder.svg')

// 远端资源根 + 中间路径，全部来自 content.json（assetBase / dpDir / galleryDir），
// 代码只负责把「base + 路径 + 文件名」拼成完整 URL。默认值是兜底，正常由 JSON 提供。
const assetBase = ref('https://cdn.blovy.art')
const dpDir = ref('fandom-projects')
const galleryDir = ref('gallery')

// dp 资源相对 dpDir 解析（rel 可含子目录，如 thumbs/x 或 flowery-cursory/x）；
// 已是绝对 URL 或 / 开头则原样返回。
const dpAsset = (rel, prefix) => {
  if (!rel) return rel
  if (/^(https?:)?\/\//.test(rel) || rel.startsWith('/')) return rel
  const base = prefix
    ? `${assetBase.value}/${dpDir.value}/${prefix}`
    : `${assetBase.value}/${dpDir.value}`
  return `${base}/${rel.replace(/^\//, '')}`
}
// 贴纸文件名 = 系列名-序号.扩展名。系列名 / 张数 / 扩展名都在 JSON 的 stickerSeries 里，
// 代码只负责按这条规则展开成完整 URL。
function buildStickers(series, prefix) {
  const list = []
  for (const s of series || []) {
    for (let i = 1; i <= s.count; i++) {
      list.push(dpAsset(`${s.series}-${i}.${s.ext}`, prefix))
    }
  }
  return list
}
const currentYear = new Date().getFullYear()
const DOUJIN_HOVER_MS = 400
const DOUJIN_CHARGE_HOLD_MS = 180
// 蒙版或 @property 不被支持时没有 animationend，多留一帧余量给兜底定时器
const DOUJIN_CHARGE_FALLBACK_MS = 32
const isDpCharging = ref(false)
const chargeEasing = ref('linear')

// 边速度，不要角速度
function chargeEasingFor(w, h) {
  if (!w || !h || typeof CSS === 'undefined' ||
      !CSS.supports('animation-timing-function', 'linear(0, 1)')) return 'linear'
  const hw = w / 2
  const hh = h / 2
  const perimeter = 2 * (w + h)
  const edgePoint = (s) => {
    if (s < hw) return [s, -hh]
    if (s < hw + h) return [hw, -hh + s - hw]
    if (s < hw + h + w) return [hw - (s - hw - h), hh]
    if (s < hw + h + w + h) return [-hw, hh - (s - hw - h - w)]
    return [-hw + (s - hw - h - w - h), -hh]
  }
  const steps = 64
  const stops = []
  for (let i = 0; i <= steps; i++) {
    const [x, y] = edgePoint(perimeter * i / steps)
    const angle = (Math.atan2(x, -y) * 180 / Math.PI + 360) % 360
    const progress = i === steps ? 1 : angle / 360
    stops.push(`${progress.toFixed(5)} ${(i / steps * 100).toFixed(2)}%`)
  }
  return `linear(${stops.join(', ')})`
}
let collapseTimer = null
let hoverTimer = null
let chargeHoldTimer = null

const formatTags = (tags) => {
  if (!tags) return ''
  const arr = Array.isArray(tags) ? tags : String(tags).split(/\s+/).filter(Boolean)
  return arr.map((t) => `#${String(t).replace(/^#/, '')}`).join(' ')
}

const categories = [
  { label: 'ALL', value: 'all' },
  { label: 'ORIGINAL', value: 'original' },
  { label: 'FANDOM', value: 'fandom' },
]
const activeCategory = ref('all')
const filteredGalleryItems = computed(() => {
  if (activeCategory.value === 'all') return galleryItems.value
  return galleryItems.value.filter(item => item.category === activeCategory.value)
})
// 晃到一定规模就放弃 FLIP 动画（量大了整屏 transform 反而糊），直接重排。
const SHUFFLE_ANIM_MAX_ITEMS = 120
// FLIP 只在主动打乱时开启，切分类造成的重排直接跳到新位置
const shuffleAnim = ref(false)
// 跟 .shuffle-move 的 transition 时长一致：动画跑完就把开关关掉，
// 否则它会一直开着，后面最大化 / 缩放窗口引起的重排也会跟着滑。
const SHUFFLE_ANIM_MS = 500
let shuffleAnimTimer = null
const shuffleWithAnim = computed(
  () => shuffleAnim.value && filteredGalleryItems.value.length <= SHUFFLE_ANIM_MAX_ITEMS
)
watch(activeCategory, () => {
  shuffleAnim.value = false
})

// 后台标签 rAF 停摆会让 FLIP 卡在「加了 transform 还没撤」的半路，切回前台手动清残留行内样式
const galleryGridRef = ref(null)
function clearGalleryFlip() {
  clearTimeout(shuffleAnimTimer)
  shuffleAnim.value = false
  const grid = galleryGridRef.value?.$el || galleryGridRef.value
  if (!grid || !grid.children) return
  for (const el of grid.children) {
    el.style.transform = ''
    el.style.transition = ''
    el.classList.remove('shuffle-move')
  }
}
// 拖动 gallery 窗口来回甩 → 打乱照片顺序。检测逻辑在 useShakeDetect，这里只接位置流。
const galleryShake = useShakeDetect(shuffleGallery)
function onGalleryDragMove({ x, y }) {
  galleryShake.push(x, y)
}
function shuffleGallery() {
  const arr = galleryItems.value
  if (arr.length < 2) return
  galleryResetDone.value = false
  galleryShuffled.value = true
  shuffleAnim.value = true
  clearTimeout(shuffleAnimTimer)
  shuffleAnimTimer = setTimeout(() => {
    shuffleAnim.value = false
  }, SHUFFLE_ANIM_MS)
  // 详情开着时记住当前这张（按 thumb 认人），洗完把 detailIndex 重定位到它的新位置。
  const currentThumb = detailVisible.value
    ? filteredGalleryItems.value[detailIndex.value]?.thumb
    : null
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    const tmp = arr[i]
    arr[i] = arr[j]
    arr[j] = tmp
  }
  if (currentThumb) {
    const idx = filteredGalleryItems.value.findIndex(
      (it) => it.thumb === currentThumb
    )
    if (idx >= 0) detailIndex.value = idx
  }
}
function onGalleryResetEnter() {
  if (!galleryShuffled.value) return
  clearTimeout(galleryResetTimer)
  galleryResetCharging.value = true
  galleryResetReady.value = false
  galleryResetTimer = setTimeout(() => {
    galleryResetReady.value = true
  }, GALLERY_RESET_MS + GALLERY_RESET_FALLBACK_MS)
}

function onGalleryResetChargeEnd(e) {
  if (!galleryResetCharging.value || !e.animationName?.includes('gallery-reset-fill')) return
  clearTimeout(galleryResetTimer)
  galleryResetReady.value = true
}

function onGalleryResetLeave() {
  clearTimeout(galleryResetTimer)
  galleryResetCharging.value = false
  galleryResetReady.value = false
}

function onGalleryResetClick() {
  if (!galleryResetReady.value) return
  clearTimeout(galleryResetTimer)
  // 静态满绿后撤充能，退场期间不回放充能动画，也不再亮白图
  galleryResetDone.value = true
  galleryResetCharging.value = false
  galleryResetReady.value = false
  resetGalleryShuffle()
}

// 重置洗牌：按 content 原始顺序还原，走同一套 FLIP，详情仍跟着当前那张走
function resetGalleryShuffle() {
  const order = galleryOriginalOrder.value
  if (order.length < 2) return
  galleryShuffled.value = false
  shuffleAnim.value = true
  clearTimeout(shuffleAnimTimer)
  shuffleAnimTimer = setTimeout(() => {
    shuffleAnim.value = false
  }, SHUFFLE_ANIM_MS)
  const currentThumb = detailVisible.value
    ? filteredGalleryItems.value[detailIndex.value]?.thumb
    : null
  const byThumb = new Map(galleryItems.value.map((it) => [it.thumb, it]))
  galleryItems.value = order.map((t) => byThumb.get(t)).filter(Boolean)
  if (currentThumb) {
    const idx = filteredGalleryItems.value.findIndex((it) => it.thumb === currentThumb)
    if (idx >= 0) detailIndex.value = idx
  }
}
const dpDetailItem = computed(() => doujinProjects.value[dpDetailIndex.value] || null)

// 远端内容热更新（Nacos 式）：仅在 CONTENT_DATA_URL 为外部直链时轮询
const isContentRemote = CONTENT_DATA_URL && !CONTENT_DATA_URL.startsWith('/')
let contentPollTimer = null
let contentSignature = ''

// DP 图片全量预载：首屏把 logo / 预览 src / 窗口图标拉进浏览器 + CDN 边缘缓存，
// 点开窗口即秒显（避免 R2 冷边 + 冷浏览器缓存的首开 1-2s 延迟）。仅 content 实际变更时重跑。
const preloadedFPImg = new Set()
function preloadFPImages() {
  const urls = [doujinWindowIcon.value]
  for (const p of doujinProjects.value) {
    if (p.logo) urls.push(p.logo)
    if (p.src) urls.push(p.src)
    if (p.mask) urls.push(p.mask)
    urls.push(...(p.stickers || []))
    // tooltip 是 HTML，里面可能带图（如下载二维码），加预载
    for (const btn of p.buttons || []) {
      if (!btn.tooltip) continue
      const doc = new DOMParser().parseFromString(btn.tooltip, 'text/html')
      for (const img of doc.querySelectorAll('img[src]')) {
        urls.push(dpAsset(img.getAttribute('src'), p.prefix))
      }
    }
    if (p.cursors) {
      for (const key of Object.keys(p.cursors)) {
        const c = p.cursors[key]
        const u = typeof c === 'string' ? c : (c && c.url)
        if (u) urls.push(dpAsset(u, p.prefix))
      }
    }
  }
  // gallery 详情图遮罩：src 已是完整 URL（来自 content.json），无需 resolveGallery；
  // 首屏一并暖缓存，避免首次悬浮触发 R2 冷边 1-2s 卡顿
  for (const g of galleryItems.value) {
    const ovs = g.overlays
    if (!ovs || !ovs.length) continue
    for (const o of ovs) if (o.src) urls.push(o.src)
  }
  for (const u of urls) {
    if (!u || preloadedFPImg.has(u)) continue
    preloadedFPImg.add(u)
    const img = new Image()
    img.src = u
  }
}

async function loadContent() {
  if (!CONTENT_DATA_URL) return
  // 拼 _t 破 Cloudflare 边缘缓存，否则永远拿到旧 JSON
  const sep = CONTENT_DATA_URL.includes('?') ? '&' : '?'
  const url = `${CONTENT_DATA_URL}${sep}_t=${Date.now()}`
  try {
    const res = await fetch(url)
    const data = await res.json()
    // 远端根 + 中间路径全部来自 JSON；缺省走兜底默认值
    assetBase.value = data.assetBase || 'https://cdn.blovy.art'
    dpDir.value = data.dpDir || 'fandom-projects'
    galleryDir.value = data.galleryDir || 'gallery'
    const gman = data._gallery || {}
    const resolveGallery = (key) => {
      if (!key) return ''
      // 已是完整 URL（含协议/双斜杠）或绝对路径：直接返回（用于 highResSrc 指向用户自有原图）
      if (/^(https?:)?\/\//.test(key) || key.startsWith('/')) return key
      const h = gman[key] ? `?v=${gman[key]}` : ''
      return `${assetBase.value}/${galleryDir.value}/${key}.webp${h}`
    }
    // 变更检测：仅内容真正变化时重新赋值，避免无谓重渲染
    const sig = JSON.stringify([data.gallery, data.notes, data.doujinProjects, data.doujinWindow, data._gallery])
    if (sig === contentSignature) return
    contentSignature = sig
    const slugs = buildSlugs(data.gallery || [])
    galleryItems.value = (data.gallery || []).map((it, i) => ({
      ...it,
      slug: slugs[i],
      thumb: resolveGallery(it.thumb),
      preview: resolveGallery(it.preview),
      highResSrc: resolveGallery(it.highResSrc),
      // 链身只取缩略图和原图地址，其余展示属性一律不用，全跟链头走
      group: (it.group || []).map((g) => {
        const key = typeof g === 'string' ? g : g.thumb
        return {
          thumb: resolveGallery(key),
          highResSrc: resolveGallery(typeof g === 'string' ? key : g.highResSrc || key),
        }
      }),
    }))
    galleryOriginalOrder.value = galleryItems.value.map((it) => it.thumb)
    galleryShuffled.value = false
    notes.value = data.notes || []
    doujinProjects.value = (data.doujinProjects || []).map((p) => ({
      ...p,
      logo: dpAsset(p.logo),
      src: dpAsset(p.src, p.prefix),
      mask: dpAsset(p.mask, p.prefix),
      stickers: buildStickers(p.stickerSeries, p.prefix),
    }))
    doujinWindowIcon.value = dpAsset(data.doujinWindow?.icon) || '/assets/placeholder.svg'
    preloadFPImages()
    rollTilted()
  } catch (e) {
    console.error('Failed to load content:', e)
  }
}

// 回到前台先清 FLIP 残留；内容轮询延后一会儿，免得积压的定时器刚回来就抢主线程
const CONTENT_RESUME_DELAY_MS = 3000
let contentResumeTimer = null
function onContentVisibility() {
  if (document.visibilityState !== 'visible') return
  clearGalleryFlip()
  clearTimeout(contentResumeTimer)
  contentResumeTimer = setTimeout(loadContent, CONTENT_RESUME_DELAY_MS)
}

onMounted(async () => {
  window.addEventListener('pointerdown', onLangOutside)
  preloadToggleBanners()

  // SOMETHING 图标预载
  const somethingIcon = new Image()
  somethingIcon.src = SOMETHING_ICON_SRC

  // SKI MODE 两张贴图预载：切换时立刻换图，不留「点了一下要等网络」的空档
  for (const src of SKI_MODE_ICON) new Image().src = src

  if (!CONTENT_DATA_URL) {
    console.warn('CONTENT_DATA_URL is empty. Please set it in src/config/data.js')
    return
  }

  await loadContent()
  // 首次打开带 hash 的分享链接时，等 galleryItems 就位再还原详情窗
  readDetailHash()
  window.addEventListener('hashchange', onHashChange)

  if (isMobile()) {
    mobileNoticeVisible.value = true
  }

  window.addEventListener('resize', onWindowResize)

  updateSocialHeight()
  if (socialBodyRef.value && typeof ResizeObserver !== 'undefined') {
    socialResizeObserver = new ResizeObserver(() => updateSocialHeight())
    socialResizeObserver.observe(socialBodyRef.value)
  }

  contentPollTimer = setInterval(loadContent, CONTENT_POLL_INTERVAL_MS)
  document.addEventListener('visibilitychange', onContentVisibility)
})

onBeforeUnmount(() => {
  window.removeEventListener('pointerdown', onLangOutside)
  window.removeEventListener('resize', onWindowResize)
  window.removeEventListener('hashchange', onHashChange)
  stopTorchLeaving()
  stopSkiFlee()
  cancelSkiPress()
  clearBackyardTimers()
  if (socialResizeObserver) {
    socialResizeObserver.disconnect()
    socialResizeObserver = null
  }
  dpActions.clearCursorPreview()
  if (contentPollTimer) {
    clearInterval(contentPollTimer)
    contentPollTimer = null
  }
  if (contentResumeTimer) {
    clearTimeout(contentResumeTimer)
    contentResumeTimer = null
  }
  document.removeEventListener('visibilitychange', onContentVisibility)
})

function onWindowResize() {
  if (detailVisible.value) {
    updateDetailSide()
  }
  if (dpDetailVisible.value) {
    updateDpDetailVertical()
  }
}

function bringDoujinToFront() {
  if (doujinOuterRef.value) {
    doujinOuterRef.value.style.zIndex = nextZ()
  }
}

function handleDoujinDrag(e) {
  bringDoujinToFront()
  doujinWindowRef.value?.startDrag(e)
}

// 如在动画期间内 hover，需要反推出静止终点位置再判定展开方向否则会误判
function restingShiftY(el) {
  if (!el) return 0
  const transform = getComputedStyle(el).transform
  return transform && transform !== 'none' ? new DOMMatrixReadOnly(transform).m42 : 0
}

function onDoujinEnter() {
  bringDoujinToFront()
  clearTimeout(collapseTimer)
  isDoujinHovered.value = true
  if (isExpanded.value) return
  clearTimeout(hoverTimer)
  clearTimeout(chargeHoldTimer)
  const win = doujinWindowRef.value?.$el
  if (win) chargeEasing.value = chargeEasingFor(win.clientWidth, win.clientHeight)
  isDpCharging.value = true
  // 充能环走满由 animationend 触发展开，定时器只是无动画时的兜底
  hoverTimer = setTimeout(() => forceExpandDoujin(true), DOUJIN_HOVER_MS + DOUJIN_CHARGE_FALLBACK_MS)
}

function onDpChargeEnd(e) {
  if (!isDpCharging.value || !e.animationName?.includes('dp-charge-fill')) return
  clearTimeout(hoverTimer)
  forceExpandDoujin(true)
}

// holdRing 为真时，展开后延时收起充能环
function forceExpandDoujin(holdRing = false) {
  clearTimeout(chargeHoldTimer)
  if (holdRing) {
    chargeHoldTimer = setTimeout(() => {
      isDpCharging.value = false
    }, DOUJIN_CHARGE_HOLD_MS)
  } else {
    isDpCharging.value = false
  }
  clearTimeout(collapseTimer)
  if (isExpanded.value) return

  const content = doujinContentRef.value
  if (!content) return
  const header = content.previousElementSibling
  if (!header) return
  const headerRect = header.getBoundingClientRect()

  content.style.transition = 'none'
  content.style.maxHeight = 'none'
  content.style.visibility = 'hidden'
  const height = content.offsetHeight
  content.style.visibility = ''
  content.style.maxHeight = ''
  content.style.transition = ''

  expandHeight.value = height
  expandUp.value =
    headerRect.bottom - restingShiftY(doujinOuterRef.value) + height > window.innerHeight

  requestAnimationFrame(() => {
    isExpanded.value = true
  })
}

function onDoujinLeave() {
  clearTimeout(hoverTimer)
  clearTimeout(chargeHoldTimer)
  isDpCharging.value = false
  isDoujinHovered.value = false
  if (dpDetailVisible.value) return

  collapseTimer = setTimeout(() => {
    isExpanded.value = false
    expandUp.value = false

    // 等收起动画结束后，检查窗口是否被甩出视口
    setTimeout(() => {
      checkDoujinOutOfViewport()
    }, 220)
  }, 80)
}

function checkDoujinOutOfViewport() {
  const outer = doujinWindowRef.value?.$el
  const header = doujinContentRef.value?.previousElementSibling
  if (!outer || !header) return

  const headerRect = header.getBoundingClientRect()
  const outerRect = outer.getBoundingClientRect()

  const lift =
    headerRect.bottom + expandHeight.value > window.innerHeight ? expandHeight.value : 0
  const expandedBottom = headerRect.bottom - lift

  const below = headerRect.top > window.innerHeight - 40
  const above = expandedBottom < 40
  if (!below && !above) return

  const padding = 20
  const bottomTop = Math.max(padding, window.innerHeight - outerRect.height - padding)
  const targetTop = above ? Math.min(padding + lift, bottomTop) : bottomTop
  const dy = targetTop - outerRect.top
  doujinWindowRef.value?.moveBy(0, dy)
  dlg.start('dropped')
}

const detailVisible = ref(false)
const detailIndex = ref(0)
const detailSide = ref('right')
const dpDetailVisible = ref(false)
const dpDetailIndex = ref(0)
const dpDetailVertical = ref('above')
const dpButtonOverrides = ref({})
const dpTooltipText = ref('')
const isDoujinHovered = ref(false)
const nothingVisible = ref(false)
const somethingOn = ref(false)
const NOTHING_ICON_SRC = '/assets/nothing.png'
const SOMETHING_ICON_SRC = '/assets/something.png'

// 窗口本体已抽到 src/indirecty/，可见性留在这儿：粘滞键那句问句拿它判
const indirectyVisible = ref(false)
const iyStage = ref(null)

const mobileNoticeVisible = ref(false)
const stickyVisible = ref(false)
const stickyMessage = computed(() =>
  indirectyVisible.value
    ? 'Do you mess up your StickyKeys?'
    : 'Do you want to turn on StickyKeys?',
)
const powerClickCount = ref(0)
let lastPowerClick = 0

const socialLinks = [
  { key: 'bili', label: 'bilibili', icon: '/assets/sl_icon_bili.png', href: 'https://space.bilibili.com/160911011' },
  { key: 'rb',   label: 'redbook',  icon: '/assets/sl_icon_rb.png',   href: 'https://www.xiaohongshu.com/user/profile/670bdcfc000000001d0300c7' },
  { key: 'p',    label: 'pixiv',    icon: '/assets/sl_icon_p.png',     href: 'https://www.pixiv.net/users/118581129' },
  { key: 'bs',   label: 'bluesky',  icon: '/assets/sl_icon_bs.png',    href: 'https://bsky.app/profile/blovy.art' },
  { key: 'kofi', label: 'ko-fi',    icon: '/assets/sl_icon_kofi.png',  href: 'https://ko-fi.com/blovyh' },
]

const emailCopyText = ref('copy to clipboard')
let emailCopyTimer = null
const socialBodyRef = ref(null)
const socialHeight = ref(120)
let socialResizeObserver = null

function updateSocialHeight() {
  if (socialBodyRef.value) {
    socialHeight.value = socialBodyRef.value.scrollHeight
  }
}

function copyEmail() {
  navigator.clipboard.writeText('email@blovy.art').then(() => {
    emailCopyText.value = 'copied!'
    clearTimeout(emailCopyTimer)
    emailCopyTimer = setTimeout(() => {
      emailCopyText.value = 'copy to clipboard'
    }, 2000)
  })
}

function onPowerBtnClick() {
  const now = Date.now()
  if (now - lastPowerClick > 1500) {
    powerClickCount.value = 0
  }
  lastPowerClick = now
  powerClickCount.value += 1
  if (powerClickCount.value >= 5) {
    stickyVisible.value = true
    powerClickCount.value = 0
  }
}

function onStickyAction(value) {
  if (value !== 'yes' && value !== 'no') return
  stickyVisible.value = false
  if (value !== 'yes') return
  // 神秘的非 early return 防重处理
  if (indirectyVisible.value) iyStage.value?.spawnSecond()
  else indirectyVisible.value = true
}

function openNothingWindow() {
  nothingVisible.value = true
}

// 关窗时手动复位，窗口是 v-if 掉的，来不及抛信号，图标会卡在 SOMETHING 状态
function closeNothingWindow() {
  nothingVisible.value = false
  somethingOn.value = false
}

function isMobile() {
  return /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|OpenHarmony/i.test(navigator.userAgent)
}

function closePage() {
  window.close()
}

function updateDetailSide() {
  const el = galleryWindowRef.value?.$el
  if (!el) return
  const rect = el.getBoundingClientRect()
  const centerX = rect.left + rect.width / 2
  detailSide.value = centerX > window.innerWidth / 2 ? 'left' : 'right'
}

function openDetail(index) {
  updateDetailSide()
  detailIndex.value = index
  detailVisible.value = true
}

/* 强迫症福利 */
const TILT_CHANCE = 0.16
const TILT_MIN_DEG = 6
const TILT_MAX_DEG = 10
const TILT_MAX_TRIES = 3
const TILT_STRAIGHTEN_MS = 1500
const TILT_MENU_ITEMS = [
  { label: 'OPEN', value: 'open' },
  { label: 'STRAIGHTEN', value: 'straighten' },
]

// 按图片地址记录状态，洗牌和内容热更都不会丢
const tilted = ref({})
const tiltMenu = ref({ visible: false, x: 0, y: 0, thumb: '' })

function rollTilted() {
  tilted.value = {}
  const items = galleryItems.value
  if (!items.length || Math.random() >= TILT_CHANCE) return
  const pick = items[Math.floor(Math.random() * items.length)]
  // 随机哪一边脱落：绕还挂着的那一侧顶角转
  const fallsLeft = Math.random() < 0.5
  const angle = TILT_MIN_DEG + Math.random() * (TILT_MAX_DEG - TILT_MIN_DEG)
  tilted.value[pick.thumb] = {
    tries: 0,
    straightening: false,
    done: false,
    falling: true,
    angle: fallsLeft ? -angle : angle,
    origin: fallsLeft ? 'top right' : 'top left',
  }
  // 图已经在页面上（洗牌 / 热更复用同一批 DOM，load 不会再触发）就直接滑；
  // 还没加载完的等 onThumbLoad 再滑，否则动画在图出现之前就播完了。
  if (loadedThumbs.value.has(pick.thumb)) dropTilted(pick.thumb)
}

function dropTilted(thumb) {
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const state = tilted.value[thumb]
      if (state && state.falling) state.falling = false
    })
  })
}

function thumbStyle(item) {
  const style = {}
  if (item.ar) style.aspectRatio = String(item.ar)
  const state = tilted.value[item.thumb]
  if (state) {
    style['--tilt'] = state.falling ? '0deg' : `${state.angle}deg`
    style['--tilt-origin'] = state.origin
  }
  return style
}

// 画是不是歪的（跟「还要不要弹菜单」是两件事：放弃之后画仍然歪着）
function isTilted(item) {
  return !!tilted.value[item.thumb]
}

// 点击歪画要不要弹菜单：扶正动画播放中不弹；试满三次（done）之后也不弹，直接开详情
function shouldShowTiltMenu(item) {
  const state = tilted.value[item.thumb]
  return !!state && !state.done && !state.straightening
}

function onThumbClick(index, event) {
  const item = filteredGalleryItems.value[index]
  // 扶正动画播放期间这张图不接受点击：不弹菜单，也不开详情
  if (tilted.value[item.thumb]?.straightening) return
  if (shouldShowTiltMenu(item)) {
    tiltMenu.value.x = event.clientX
    tiltMenu.value.y = event.clientY
    tiltMenu.value.thumb = item.thumb
    tiltMenu.value.visible = true
    return
  }
  openDetail(index)
}

function onTiltMenuSelect(value) {
  const thumb = tiltMenu.value.thumb
  tiltMenu.value.visible = false
  const state = tilted.value[thumb]
  if (!state) return
  if (value === 'open') {
    const index = filteredGalleryItems.value.findIndex((item) => item.thumb === thumb)
    if (index >= 0) openDetail(index)
    return
  }
  // 前三次正常扶正；三次都用完了，第四次再点扶正才到此为止
  if (state.tries >= TILT_MAX_TRIES) {
    state.done = true
    dlg.start('tilted3Times')
    return
  }
  if (state.straightening) return  // 上一次动画还没走完，忽略重复点击
  state.straightening = true
  setTimeout(() => {
    state.straightening = false
    state.tries += 1
  }, TILT_STRAIGHTEN_MS)
}

function onGalleryDragEnd() {
  // 松手即丢弃这串采样点，避免「拖出去、停一会儿、再拖」被当成一次连续晃动。
  galleryShake.reset()
  if (!detailVisible.value) return
  updateDetailSide()
}

function closeDetail() {
  detailVisible.value = false
}

function detailPrev() {
  if (filteredGalleryItems.value.length === 0) return
  detailIndex.value = (detailIndex.value - 1 + filteredGalleryItems.value.length) % filteredGalleryItems.value.length
}

function detailNext() {
  if (filteredGalleryItems.value.length === 0) return
  detailIndex.value = (detailIndex.value + 1) % filteredGalleryItems.value.length
}

function detailRandom() {
  if (filteredGalleryItems.value.length <= 1) return
  let next
  do {
    next = Math.floor(Math.random() * filteredGalleryItems.value.length)
  } while (next === detailIndex.value && filteredGalleryItems.value.length > 1)
  detailIndex.value = next
}

// 详情窗与 URL hash 同步
function detailSlug() {
  return filteredGalleryItems.value[detailIndex.value]?.slug || ''
}

function writeDetailHash() {
  const target = hashTarget(detailVisible.value, detailSlug())
  const current = location.hash
  if (!shouldWriteHash(current, target)) return
  // replaceState 不塞历史记录，地址栏始终反映当前打开的条目
  history.replaceState(null, '', `${location.pathname}${location.search}${target}`)
}

function readDetailHash() {
  const raw = parseHashSlug(location.hash)
  if (!raw) return
  const idx = findSlugIndex(galleryItems.value, raw)
  // 找不到对应条目就按当前详情状态重写 hash
  if (idx < 0) {
    writeDetailHash()
    return
  }
  detailIndex.value = idx
  detailVisible.value = true
}

function onHashChange() {
  readDetailHash()
}

watch([detailVisible, detailIndex], writeDetailHash)

function detailDownload() {
  const item = filteredGalleryItems.value[detailIndex.value]
  if (!item) return
  // 组图把链头和链身的原图直链一起打开，普通图只开自己
  const srcs = [item.highResSrc, ...(item.group || []).map((g) => g.highResSrc)].filter(Boolean)
  for (const href of srcs) {
    window.open(href, '_blank', 'noopener')
  }
}

function updateDpDetailVertical() {
  const el = doujinWindowRef.value?.$el
  if (!el) return
  const rect = el.getBoundingClientRect()
  const centerY = rect.top + rect.height / 2
  dpDetailVertical.value = centerY < window.innerHeight / 2 ? 'below' : 'above'
}

function openDpDetail(index) {
  updateDpDetailVertical()
  dpDetailIndex.value = index
  // 按钮状态按条目重置初始态，除了一些全局状态性质的按钮
  dpButtonOverrides.value = dpActions.initialOverrides(dpDetailItem.value)
  dpDetailVisible.value = true
  forceExpandDoujin()
}

function onDoujinDragEnd() {
  if (!dpDetailVisible.value) return
  updateDpDetailVertical()
}

function closeDpDetail() {
  dpDetailVisible.value = false
  if (!isDoujinHovered.value) {
    collapseTimer = setTimeout(() => {
      isExpanded.value = false
      expandUp.value = false
    }, 80)
  }
}

// 最近一次按钮调用的上下文：过关这类「不在按钮上发生」的后续需要它（要改的就是当时点的那个按钮）
let lastDpCtx = null

function onDpAction({ button, action }) {
  const fn = dpActions[action]
  if (typeof fn !== 'function') return
  const item = dpDetailItem.value
  const ctx = {
    item,
    button,
    base: item ? dpAsset(item.prefix) : '',
    active: !!dpButtonOverrides.value[button.id]?.active,
    setActive: (value) => {
      dpButtonOverrides.value = {
        ...dpButtonOverrides.value,
        [button.id]: { ...dpButtonOverrides.value[button.id], active: value },
      }
    },
    setOverride: (patch) => {
      dpButtonOverrides.value = {
        ...dpButtonOverrides.value,
        [button.id]: { ...dpButtonOverrides.value[button.id], ...patch },
      }
    },
    setTooltip: (text) => {
      dpTooltipText.value = text || ''
    },
  }
  lastDpCtx = ctx
  fn(ctx)
}

// 贴纸弹幕过关：把当时点的那个按钮换成通关后的样子
watch(dpActions.stickerStgCleared, () => {
  if (lastDpCtx) dpActions.stgCleared(lastDpCtx)
})

// 对话流逻辑已抽到 src/dialogs/（flows.js + useDialogFlow.js），由 DialogFlowRunner 渲染；
// 本文件不再维护 noticeFlow / openNoticeSign / onDialogClick / onOptionSelect。

// torch 图标：只有「没被拉歪」时才认领彩蛋（等比放大、长宽比 1:1.3 以内的轻微
// 变形都算原样），被明显非等比拉伸过的 torch 点击无反应。
// DesktopIcon 的 click 事件 payload = 变形方向：
//   ''  = 未超出容错（等比拉伸 / 形变仍在容错内）→ torch
//   'v' = 纵向超出容错 → tallch（同 YES/NO 家族，YES 点亮手电筒）
//   'h' = 横向超出容错 → bench（单句死胡同，不接 YES/NO）
function onTorchClick(axis) {
  // 离场中：点击不再触发任何交互。
  if (torchLeaving.value) return
  if (axis === 'h') dlg.start('benchFound')
  else if (axis === 'v') dlg.start('tallchFound')
  else dlg.start('torchFound')
}
</script>

<style scoped>
/* 翻面走正交投影，原本挂过 perspective：透视的灭点只能钉在屏幕上某一点，窗口被拖离那个高度就会带俯仰透视的感觉
   铺满会盖住桌面 → 整体 pointer-events: none，只把窗口本身开回来。 */
.nothing-stage {
  position: absolute;
  inset: 0;
  z-index: var(--z-top-most);
  pointer-events: none;
}

.nothing-stage :deep(.pixel-window) {
  pointer-events: auto;
}

.nothing-desktop-icon :deep(.desktop-icon-img) {
  transition: filter 300ms ease;
}

/* 字号不做过渡 */
.nothing-desktop-icon :deep(.desktop-icon__label) {
  transition: color 300ms ease;
}

.nothing-desktop-icon.is-something {
  --nothing-icon-sky: linear-gradient(
    90deg,
    var(--sky-a),
    var(--sky-b),
    var(--sky-c),
    var(--sky-d),
    var(--sky-e),
    var(--sky-a)
  );
}

.nothing-desktop-icon.is-something :deep(.desktop-icon__visual) {
  animation:
    nothing-icon-float 4444ms ease-in-out infinite,
    nothing-icon-flash 600ms ease-out;
}

.nothing-desktop-icon.is-something :deep(.desktop-icon-img) {
  filter: drop-shadow(0 0 3px var(--sky-a)) drop-shadow(0 0 7px var(--sky-c));
  opacity: 44%;
}

.nothing-desktop-icon :deep(.desktop-icon__visual) {
  position: relative;
}

.nothing-desktop-icon :deep(.desktop-icon__visual)::after {
  content: '';
  position: absolute;
  inset: 0;
  pointer-events: none;
  opacity: 0;
  transition: opacity 300ms ease;
  background-size: 200% 100%;
  -webkit-mask-image: url('/assets/nothing.png');
  -webkit-mask-position: center;
  -webkit-mask-size: contain;
  -webkit-mask-repeat: no-repeat;
  mask-image: url('/assets/nothing.png');
  mask-position: center;
  mask-size: contain;
  mask-repeat: no-repeat;
}

.nothing-desktop-icon.is-something :deep(.desktop-icon__visual)::after {
  opacity: 1;
  background-image: var(--nothing-icon-sky);
  -webkit-mask-image: url('/assets/something.png');
  mask-image: url('/assets/something.png');
  animation: nothing-icon-flow 4s linear infinite;
}

.nothing-desktop-icon.is-something :deep(.desktop-icon__label) {
  /* SOMETHING 照原字号会在图标框里折行一个 G */
  font-size: clamp(11px, 1vw, 16px);
  white-space: nowrap;
  color: transparent;
  background-image: var(--nothing-icon-sky);
  background-size: 200% 100%;
  background-clip: text;
  animation:
    nothing-icon-flow 4s linear infinite,
    nothing-icon-flash 600ms ease-out;
}

@keyframes nothing-icon-flash {
  from {
    filter: brightness(3) drop-shadow(0 0 6px #ffffff);
  }
  to {
    filter: none;
  }
}

@keyframes nothing-icon-float {
  0%,
  100% {
    translate: 0 0;
  }
  50% {
    translate: 0 -6px;
  }
}

@keyframes nothing-icon-flow {
  to {
    background-position: 200% 0;
  }
}

.home {
  position: relative;
  width: 100%;
  min-height: 100vh;
  background: #000000;
  padding: 16px;
  /* clip 而不是 hidden：窗口被拖到画布下方时会溢出，hidden 会让这里变成「可滚动容器」
     （实测 scrollHeight 870 → 1264）—— 一旦被滚动，整块桌面相对视口错位，
     点窗口标题栏就落空，表现为「拖到最下面后拖不动」。clip 不建立滚动容器。
     前一行是给不支持 clip 的浏览器的回退。 */
  overflow: hidden;
  overflow: clip;

  /* 桌面下面那一条的尺寸（只有「视口矮到放不下」时才会用到，见 .desktop 下面的 media query）：
     --dp-gap    桌面下沿到 DP 条顶边的间距
     --dp-h      DP 折叠态整条高度 = 6px 边框×2 + 18px 内边距×2 + 标题行 51px
                 （标题字号 clamp 到 34px，全局 line-height 1.5；窄屏会更矮，取上限最安全）
     --dp-bottom 条底离视口底的余量，跟 footer 的 bottom:16px 对齐 */
  --dp-gap: 40px;
  --dp-h: 120px;
  --dp-bottom: 16px;

  --canvas-h: max(320px, calc(100vh - 16px - var(--dp-gap) - var(--dp-h) - var(--dp-bottom)));
  /* 缩略图的分档上限：大视口等于设计稿尺寸（min() 不生效），窄视口才被压小。
     档位在文件末尾的 @media 里。⚠️ 这个变量必须在这里有默认值，否则 min() 整条失效。 */
  --gallery-thumb-cap: 180px;
}

/* 桌面画布按视口高度撑满（不然高屏上被压成上方一小块、下面一大片黑）。
   ⚠️ 画布一变高，窗口 / 图标的百分比就重新算 —— 位置会跟着拉开（这是要的），
   但**窗口自己的高度不能跟着 %**，否则会被竖着拉长、走形。所以窗口高度写成
   min(设计稿百分比, 设计稿像素) —— 在 680 的基准画布上正好等于设计稿，画布再高就被像素上限卡住。 */
.desktop {
  position: relative;
  width: 100%;
  height: var(--canvas-h);
  margin: 0 auto;
}

/* RUN AWAY */
.run-away {
  position: absolute;
  top: 0;
  right: 0;
  width: clamp(240px, 28vw, 420px);
  height: auto;
  image-rendering: pixelated;
}

/* Command Window */
.command-window {
  position: absolute;
  top: 0;
  left: 0;
}

.command-content {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: clamp(16px, 1.5vw, 24px);
  line-height: 1.25;
  user-select: text;
  -webkit-user-select: text;
}

.command-line {
  color: #ffffff;
}

.command-output {
  color: #ffffff;
  font-weight: bold;
  font-size: clamp(18px, 1.8vw, 28px);
}

.command-alias {
  color: #ffffff;
}

/* printf Window */
.printf-window {
  position: absolute;
  top: 8%;
  left: 13%;
}

.printf-content {
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: clamp(14px, 1.3vw, 20px);
  line-height: 1.5;
  user-select: text;
  -webkit-user-select: text;
}

.printf-line {
  color: #ffffff;
  word-break: break-all;
}

.printf-line .prompt {
  color: #ffffff;
}

.printf-line .string {
  color: #ffffff;
}

.welcome-text {
  color: #00ffff;
  font-size: clamp(12px, 1.1vw, 17px);
  line-height: 1.6;
  /* auto-phrase 要元素标 lang="ja"，不支持时用 normal 回退 */
  word-break: normal;
  word-break: auto-phrase;
  transition: color 200ms ease-out, text-shadow 200ms ease-out;
}

/* 乱码过渡期间用红蓝色差把随机字符和落定的字一起罩住 */
.welcome-text.is-scrambling {
  color: #ffffff;
  text-shadow: -2px 0 rgba(255, 45, 78, 0.9), 2px 0 rgba(45, 120, 255, 0.9);
}

@property --lang-breathe {
  syntax: "<color>";
  inherits: false;
  initial-value: #ffffff;
}

.lang-btn {
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: none;
  font: inherit;
  line-height: 1.5;
  color: var(--lang-breathe, #ffffff);
  vertical-align: baseline;
  cursor: pointer;
  user-select: none;
  box-shadow: inset 0 0 0 1px transparent;
  animation: lang-btn-breathe 3.2s ease-in-out 5;
  transition: padding 0.18s cubic-bezier(0.33, 1, 0.68, 1),
    box-shadow 0.18s cubic-bezier(0.33, 1, 0.68, 1),
    color 0.18s cubic-bezier(0.33, 1, 0.68, 1);
}

@keyframes lang-btn-breathe {
  0%, 100% {
    --lang-breathe: #ffffff;
  }

  50% {
    --lang-breathe: #00ffff;
  }
}

/* hover 暂停呼吸，进度和回合计数一起冻结 */
.lang-btn:hover,
.lang-btn.is-open {
  padding: 0 6px;
  box-shadow: inset 0 0 0 1px var(--color-border);
  color: #ffffff;
  animation-play-state: paused;
}

.i18n-tips {
  --i18n-tips-float-ms: 3.6s;
  --i18n-tips-float-y: 10px;
  --i18n-tips-fade-ms: 800ms;
  --i18n-tips-align-px: 20px;
  position: fixed;
  /* 与欢迎语窗口同层 */
  z-index: var(--z-command-front);
  /* 图片左起第 8 个像素对齐下方语言框左边，整体上移到它上方 */
  translate: calc(-1 * var(--i18n-tips-align-px)) -100%;
  opacity: 1;
  pointer-events: none;
  transition: opacity var(--i18n-tips-fade-ms) ease-out;
}

.i18n-tips.is-hidden {
  opacity: 0;
}

.i18n-tips img {
  display: block;
  width: clamp(56px, 9vw, 100px);
  height: auto;
  image-rendering: pixelated;
  animation: i18n-tips-float var(--i18n-tips-float-ms) ease-in-out infinite; filter: drop-shadow(0 0 2px #fff) drop-shadow(0 0 6px rgba(255, 255, 255, 0.65));
}

@keyframes i18n-tips-float {
  0%, 100% { transform: translateY(0); }
  50% { transform: translateY(calc(-1 * var(--i18n-tips-float-y))); }
}
.lang-menu {
  position: fixed;
  display: flex;
  flex-direction: column;
  width: max-content;
  height: var(--lang-row, 0px);
  overflow: hidden;
  background: var(--color-bg);
  box-shadow: inset 0 0 0 1px var(--color-border);
  border-radius: 6px;
  user-select: none;
  visibility: hidden;
  pointer-events: none;
  /* 收起时等收缩动画播完再隐藏，打开时不等待 */
  transition: height var(--lang-anim) cubic-bezier(0.33, 1, 0.68, 1) var(--lang-seq),
    visibility 0s linear calc(var(--lang-anim) + var(--lang-seq));
}

.lang-menu.is-open {
  height: calc(var(--lang-row, 0px) * var(--lang-count, 3));
  visibility: visible;
  pointer-events: auto;
  transition: height var(--lang-anim) cubic-bezier(0.33, 1, 0.68, 1),
    visibility 0s;
}

.lang-menu__slide {
  display: flex;
  flex-direction: column;
  /* 收起时上移当前语言所在的行数，当前行落到框顶 */
  translate: 0 calc(var(--lang-row, 0px) * var(--lang-shift, 1) * -1);
  transition: translate var(--lang-anim) cubic-bezier(0.33, 1, 0.68, 1) var(--lang-seq);
}

.lang-menu.is-open .lang-menu__slide {
  translate: 0 0;
  transition-delay: 0s;
}

.lang-wip {
  position: fixed;
  display: flex;
  flex-direction: column;
  width: max-content;
  height: var(--lang-row, 0px);
  overflow: hidden;
  pointer-events: none;
  visibility: hidden;
  transition: height var(--lang-anim) cubic-bezier(0.33, 1, 0.68, 1) var(--lang-seq),
    visibility 0s linear calc(var(--lang-anim) + var(--lang-seq));
}

.lang-wip.is-open {
  height: calc(var(--lang-row, 0px) * var(--lang-count, 3));
  visibility: visible;
  transition: height var(--lang-anim) cubic-bezier(0.33, 1, 0.68, 1), visibility 0s;
}

.lang-wip__slide {
  display: flex;
  flex-direction: column;
  translate: 0 calc(var(--lang-row, 0px) * var(--lang-shift, 0) * -1);
  transition: translate var(--lang-anim) cubic-bezier(0.33, 1, 0.68, 1) var(--lang-seq);
}

.lang-wip.is-open .lang-wip__slide {
  translate: 0 0;
  transition-delay: 0s;
}

.lang-wip__row {
  display: flex;
  align-items: center;
  height: var(--lang-row, 0px);
}

.lang-wip__text {
  display: block;
  box-sizing: border-box;
  max-width: 0;
  padding-left: 8px;
  overflow: hidden;
  white-space: nowrap;
  color: #ffffff;
  -webkit-text-stroke: 3px #000;
  text-shadow: -2px 0 0 #000, 2px 0 0 #000, 0 -2px 0 #000, 0 2px 0 #000; /* 兜底 */
  paint-order: stroke fill;
  transition: max-width var(--lang-anim) cubic-bezier(0.33, 1, 0.68, 1);
}

.lang-wip.is-open .lang-wip__text {
  max-width: 4em;
  transition-delay: var(--lang-seq);
}

.lang-menu__item {
  display: block;
  width: 100%;
  padding: 0 6px;
  border: 0;
  background: none;
  font: inherit;
  font-size: clamp(14px, 1.3vw, 20px);
  line-height: 1.5;
  color: var(--color-text);
  text-align: left;
  cursor: pointer;
}

.lang-menu__item:hover:not(:disabled) {
  background: var(--color-border);
  color: var(--color-bg);
}

.lang-menu__item:disabled {
  color: var(--color-text-dim);
  cursor: default;
}

/* Gallery Window */
.gallery-window {
  position: absolute;
  top: 30%;
  left: 2%;
  height: 80%;
}

.gallery-window :deep(.pixel-window__content) {
  padding-top: 8px;
}

.gallery-body {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.gallery-tabs {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: clamp(18px, 1.8vw, 28px);
}

.tab {
  cursor: pointer;
  padding: 2px 6px;
}

.tab.active {
  color: #ffffff;
}

.tab:not(.active) {
  color: #808080;
}

.tab-sep {
  color: #ffffff;
}

.gallery-main {
  display: flex;
  gap: 12px;
  align-items: flex-start;
}

.gallery-grid {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
  align-items: center;
  flex: 1;
}

/* @property 注册后才能插值，否则绿色角度会瞬跳 */
@property --gallery-reset-progress {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

/* 重置洗牌按钮，复用 PixelWindow 标题栏 control 的尺寸 */
.gallery-reset {
  position: relative;
  background: transparent;
  border: none;
  width: 36px;
  height: 36px;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 0;
  cursor: pointer;
  filter: drop-shadow(0 0 0 transparent) drop-shadow(0 0 0 transparent);
  transition: filter 0.2s ease;
  --gallery-reset-green: #22ffa3;
}

.gallery-reset img {
  position: relative;
  z-index: 1;
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}

/* 充满后 / 点击后置终态都藏掉底层白色原图，免得它的边缘从绿色填充下透出白边 */
.gallery-reset.is-ready img,
.gallery-reset.is-done img {
  opacity: 0;
}

.gallery-reset.is-charging {
  filter:
    drop-shadow(0 0 1px rgb(20, 217, 181))
    drop-shadow(0 0 3px rgba(55, 255, 225, 0.88));
  transition-duration: var(--gallery-reset-ms, 500ms);
  transition-timing-function: linear;
}

/* 绿色按角速度铺满按钮贴图，满格才允许点击 */
.gallery-reset::after {
  content: '';
  position: absolute;
  inset: 0;
  z-index: 2;
  background-image: conic-gradient(
    from 270deg,
    transparent 0 calc(360deg - var(--gallery-reset-progress, 0deg)),
    var(--gallery-reset-green, #7dff9e) calc(360deg - var(--gallery-reset-progress, 0deg)) 360deg
  );
  -webkit-mask-image: url('/assets/btn_undo.png');
  mask-image: url('/assets/btn_undo.png');
  -webkit-mask-size: 100% 100%;
  mask-size: 100% 100%;
  -webkit-mask-repeat: no-repeat;
  mask-repeat: no-repeat;
  pointer-events: none;
  opacity: 0;
}

.gallery-reset.is-charging::after {
  opacity: 1;
  animation: gallery-reset-fill var(--gallery-reset-ms, 500ms) linear forwards;
}

.gallery-reset.is-done::after {
  opacity: 1;
  animation: none;
  --gallery-reset-progress: 360deg;
}

@keyframes gallery-reset-fill {
  from { --gallery-reset-progress: 0deg; }
  to { --gallery-reset-progress: 360deg; }
}

/* 出现 / 退场弹跳，scale 走独立属性 */
.gallery-reset-enter-active {
  animation: gallery-reset-pop-in 0.32s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.gallery-reset-leave-active {
  animation: gallery-reset-pop-out 0.32s cubic-bezier(0.36, 0, 0.66, -0.56) forwards;
}

@keyframes gallery-reset-pop-in {
  from { scale: 0; }
  to { scale: 1; }
}

@keyframes gallery-reset-pop-out {
  from { scale: 1; }
  to { scale: 0; }
}

.gallery-reset:hover {
  opacity: 0.7;
}

.gallery-thumb {
  box-sizing: border-box;
  width: auto;
  /* 设计稿尺寸就是这个 clamp，大视口下 --gallery-thumb-cap 不生效、结果完全等于原式；
     窄视口才由档位压小一档（只压小不放大）。别拿窗口高度去反推这个数。 */
  height: min(clamp(100px, 16vh, 180px), var(--gallery-thumb-cap));
  object-fit: contain;
  border: 2px solid transparent;   /* 占位留白，图未加载时不显白线 */
  image-rendering: pixelated;
  cursor: pointer;
  user-select: none;
  -webkit-user-drag: none;
  user-drag: none;
  transition: border-color 0.15s ease, translate 0.25s ease;
}

/* hover 链头时链身展开，链头同步轻微下沉 */
.gallery-cell.has-chain:hover .gallery-thumb {
  translate: 0 4px;
}

/* 组图链：链头下方露两条错位边提示底下还有图，hover 时链身向下拉出，宽度锁链头宽 */
.gallery-cell {
  position: relative;
  display: inline-flex;
}

.gallery-chain__stack {
  position: absolute;
  top: 100%;
  left: 4px;
  right: 4px;
  height: 6px;
  box-sizing: border-box;
  border: 2px solid #fff;
  background: #1a1a1a;
  z-index: 1;
  pointer-events: none;
  opacity: 0;   /* 缩略图未加载时先藏起来，和白框同一时机出现 */
  transition: opacity 0.2s ease;
}

.gallery-cell.is-loaded .gallery-chain__stack {
  opacity: 1;
}

.gallery-cell:hover .gallery-chain__stack {
  opacity: 0;
}

.gallery-chain {
  position: absolute;
  top: calc(100% + 8px);
  left: 0;
  width: 100%;
  z-index: 2;
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  opacity: 0;
  translate: 0 -10px;
  pointer-events: none;
  transition: opacity 0.25s ease, translate 0.25s ease;
}

.gallery-cell:hover .gallery-chain {
  opacity: 1;
  translate: 0 0;
  pointer-events: auto;
}

.gallery-chain__item {
  display: block;
  width: auto;
  height: min(clamp(76px, 11.5vh, 124px), var(--gallery-thumb-cap));
  object-fit: contain;
  box-sizing: border-box;
  border: 2px solid transparent;
  image-rendering: pixelated;
  cursor: pointer;
  transition: border-color 0.15s ease;
}

/* 链头被 hover 时已加载的链身图显单线青框 */
.gallery-cell:hover .gallery-chain__item.is-loaded {
  border-color: var(--color-text-cyan);
}

/* 缩略图分档：只在大视口之外生效，档位从小到大覆盖（同特异性，后写的赢）。
   要调密度就改这几个像素值，别去动 .gallery-thumb 的 clamp。 */
@media (max-width: 1400px) {
  .home { --gallery-thumb-cap: 158px; }
}

@media (max-width: 1100px) {
  .home { --gallery-thumb-cap: 134px; }
}

@media (max-width: 860px) {
  .home { --gallery-thumb-cap: 112px; }
}

.gallery-thumb.is-tilted {
  rotate: var(--tilt, 8deg);
  transform-origin: var(--tilt-origin, top left);
  transition:
    rotate 0.7s cubic-bezier(0.4, 0, 0.25, 1.67),
    border-color 0.15s ease;
}

.gallery-thumb.is-straightening {
  rotate: 0deg;
  cursor: default;
  transition:
    rotate 0.45s cubic-bezier(0.34, 1.75, 0.64, 1),
    border-color 0.15s ease;
}

.gallery-thumb.is-loaded {
  border-color: #ffffff;           /* 图加载完成后才显示白框 */
}
/* 扶正动画播放期间不做 hover 反馈：点了没反应，就别有任何可点的暗示 */
.gallery-thumb.is-loaded:not(.is-straightening):hover {
  border-style: double;            /* hover：双线 */
  border-width: 5px;               /* 在 2px 基础上叠加 3px，双线更明显 */
  border-color: var(--color-text-cyan);  /* 悬停时框变青色（同文字青色） */
}

/* 打乱动画：Vue 的 FLIP 会给「位置变了」的元素挂 .shuffle-move，这里决定它怎么滑过去。
   数量超过 SHUFFLE_ANIM_MAX_ITEMS 时挂 .no-anim，直接跳位不做 transform。 */
.shuffle-move {
  transition: transform 500ms cubic-bezier(0.22, 0.61, 0.36, 1);
}
.gallery-grid.no-anim .shuffle-move {
  transition: none;
}

/* Notice Sign (DesktopIcon: always on top + draggable) */
.notice-sign-icon.desktop-icon {
  width: clamp(56px, 6vw, 88px);
  height: auto;
  padding: 0;
}

/* 让视觉框跟着图标框宽度走（正方形由组件里的 aspect-ratio 保证） */
.notice-sign-icon :deep(.desktop-icon__visual) {
  --icon-size: 100%;
}

/* 所有 DesktopIcon 的贴图共用：贴图在固定的视觉框里 contain，素材比例不影响布局 */
.desktop-icon-img {
  width: 100%;
  height: 100%;
  object-fit: contain;
  image-rendering: pixelated;
}

/* 标签字号改用容器宽度单位（cqw）跟着图标框走，宽屏下不会被挤成两行 */
.sunglasses-icon :deep(.desktop-icon__content) {
  container-type: inline-size;
}

.sunglasses-icon :deep(.desktop-icon__label) {
  white-space: nowrap;
  font-size: 16cqw;
}

/* 太阳镜 ON 态的光晕：三层 drop-shadow 叠出近亮远散。全屏 multiply 滤镜层压在图标之上
   会把它一起压暗，所以亮度半径比看着够的量再放大一档 */
.desktop-icon-img.is-glow {
  filter: drop-shadow(0 0 3px #fff0b8) drop-shadow(0 0 9px #ffc23d) drop-shadow(0 0 18px rgba(255, 160, 30, 0.9));
}

.desktop-icon-img.is-ski-glow {
  filter: drop-shadow(0 0 3px #e8fbff) drop-shadow(0 0 9px #6fd8ff) drop-shadow(0 0 18px rgba(60, 190, 255, 0.85));
}

/* ON 态文本变青色 */
.ski-mode-icon.is-ski-on :deep(.desktop-icon__label) {
  color: var(--color-text-cyan);
}

/* 冒牌 SKI MODE 其实是十字指针兄弟错开 45° 交叠的结果 */
.ski-fake {
  position: relative;
  width: 100%;
  height: 100%;
}

.ski-fake__arm {
  position: absolute;
  inset: 0;
}

.ski-fake__arm--turned {
  transform: rotate(45deg);
}

.ski-mode-icon.is-ski-fake :deep(.desktop-icon__label) {
  text-transform: none;
}

.desktop-icon.ski-mode-icon.is-fleeing {
  transform: translate(
    calc(var(--ddx, 0px) + var(--ski-flee-x, 0px)),
    calc(var(--ddy, 0px) + var(--ski-flee-y, 0px))
  );
  pointer-events: none;
}

/* 后院见 src/backyard/。 */
.home.is-backyard > *:not(.backyard-stage):not(.backyard-fade) {
  display: none;
}

/* 黑场过渡：淡入淡出共用同一条 transition，时长要跟 backyard.js 的 FADE_MS 一致 */
.backyard-fade {
  position: fixed;
  inset: 0;
  background: #000;
  opacity: 0;
  pointer-events: none;
  transition: opacity 600ms linear;
  z-index: var(--z-backyard-fade);
}

.backyard-fade.is-on {
  opacity: 1;
}

/* 全局太阳镜滤镜：固定覆盖全屏、不接指针事件，所以只是「看」起来像戴了墨镜。
   multiply 让底色压暗而不是雾化（黑仍是黑），黄褐分量由这里的 RGB 决定。
   层级见 windowZ.js 的 Z.OVERLAY。 */
.sunglasses-filter {
  position: fixed;
  inset: 0;
  z-index: var(--z-overlay);
  pointer-events: none;
  background: rgba(186, 142, 66, 0.72);
  mix-blend-mode: multiply;
}

/* 切换太阳镜时左上角闪的横幅。贴图已经裁掉画布留白，宽度给死后高度自动即可。 */
.toggle-banner {
  /* 横幅本体（不含出血）的渲染宽度。源图本体 SRC_BODY 宽，取 4 倍整数放大，
     pixelated 下每个源像素都是等大的方块。 */
  --body-w: min(256px, 22vw);
  --src-body: 64; /* 源图里横幅本体的宽度（px）——改图要同步 */
  --src-bleed: 6; /* 源图在本体左侧多画的出血宽度（px）——改图要同步 */
  --bleed: calc(var(--body-w) * var(--src-bleed) / var(--src-body));

  position: fixed;
  /* 整图往左挪一个出血宽度，本体正好回到「紧贴视口左边」的原位；多出来的那段藏在
     视口外，只在曲线过冲把整图往右推时才露出来，用来补上左边那条缝。
     出血按比例算而不是写死 px，才能跟着 --body-w 一起缩放（过冲量本身也是按宽度百分比走的）。 */
  left: calc(var(--bleed) * -1);
  top: 6vh;
  z-index: var(--z-banner); /* 压在太阳镜滤镜层之上：横幅自己不被染色 */
  width: calc(var(--body-w) + var(--bleed));
  height: auto;
  image-rendering: pixelated;
  pointer-events: none;
  /* 常态就停在视口外：横幅只在 animation 运行期间可见。
     少了这条，animation 一结束（Vue 会摘掉 enter-active，fill-mode 跟着失效）transform 会
     退回 none，横幅在最终位置完整闪现两帧才被移除——实测是跳回 249.6px、持续约 8ms 的定格幻影。 */
  transform: translateX(-100%);
}

/* 整段演出（滑入 → 还没跑完就开始回撤 → 滑出）合成一条 animation。
   之前是「进场 1800ms 的 transition + 走完才触发 leave」，中间那次 Vue 的 class 切换加上
   ease-in 起步速度为 0，会在折返点留出一个肉眼可见的停顿；现在折返写进同一条 timeline，
   位移是连续的，不存在衔接点。
   关键帧上的 animation-timing-function 只作用于「本帧 → 下一帧」这一区间，所以进场段可以
   沿用调好的那条 cubic-bezier，退场段另用一条；总时长是下面唯一那个数字。 */
.toggle-banner-enter-active {
  animation: toggle-banner-swoop 1800ms both;
}

@keyframes toggle-banner-swoop {
  0% {
    transform: translateX(-100%);
    animation-timing-function: cubic-bezier(0, 1.381, 1, 1.016);
  }
  /* 位移早在这之前就基本到位了（这条曲线 790ms 走到 99.9%），剩下的时间原本只是把过冲的
     那点慢慢倒回去。这里提前收住并开始回撤，等于砍掉那段「看着像停住」的尾巴。
     往大调 = 更晚才走（停留久），往小调 = 来去更匆匆。 */
  85% {
    transform: translateX(0);
    animation-timing-function: cubic-bezier(0.42, 0, 1, 1); /* ease-in：一路加速滑走 */
  }
  100% {
    transform: translateX(-100%);
  }
}

.torch-desktop-icon :deep(.desktop-icon__visual) {
  --icon-size: 100%;
}


/* 离场左移：在组件自己的 translate（v-draggable 写的 --ddx/--ddy）之上叠加一档
   --drift-x，由 rAF 逐帧写入。选择器带 .desktop-icon 提高优先级，确保覆盖组件内
   那条根 transform（同级类选择器下后者会赢）。 */
.desktop-icon.torch-desktop-icon.is-leaving {
  transform: translate(
    calc(var(--ddx, 0px) + var(--drift-x, 0px)),
    var(--ddy, 0px)
  );
}

/* 手电筒熄灭按钮——视觉沿用 gallery 详情页的 .detail-btn（黑底 + 白描边 + hover 反色），
   定位锚点与上方 torch 图标一致，点亮后就出现在图标原来的位置。 */
.torch-off-btn {
  position: absolute;
  left: 5%;
  top: 32%;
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

.torch-off-btn:hover {
  background: #ffffff;
  color: #000000;
}

/* Nothing Desktop Icon */

/* Social Links Window */
.social-window {
  position: absolute;
  top: 10%;
  right: 2%;
  /* 图标与邮箱框随视口变矮一起缩，图标不换行，窗口就不会撑高去盖下方招牌 */
  --sl-item-h: clamp(32px, calc(4vw - 12.8px), 56px);
  --sl-gap: 6px;
  --sl-icon: calc(var(--sl-item-h) * 0.72);
}

/* Tighten spacing for SL window only (no global side effects) */
.social-window :deep(.pixel-titlebar) {
  padding: 8px 12px 6px;
}

.social-window :deep(.pixel-window__content) {
  padding-top: 8px;
}

.social-body {
  display: flex;
  flex-direction: column;
  gap: 0;
  max-height: var(--sl-height, auto);
  transition: max-height 0.25s ease;
}

.social-icons-row {
  display: flex;
  align-items: center;
  gap: var(--sl-gap);
  flex-wrap: wrap;
}

/* ── Social icon items: width follows content (icon + expanding label) ── */
.social-item {
  height: var(--sl-item-h);
  min-width: var(--sl-item-h);
  max-width: var(--sl-item-h);
  flex-shrink: 0;
  transition: max-width 0.25s ease;
}

.social-item:hover {
  max-width: 140px;
}

.social-card {
  display: flex;
  align-items: center;
  width: max-content;
  height: 100%;
  padding: 8px;
  border: 2px solid #808080;
  background: transparent;
  color: #ffffff;
  text-decoration: none;
  transition: border-color 0.15s ease;
  overflow: hidden;
  box-sizing: border-box;
}

.social-card:hover {
  border-color: #ffffff;
}

.social-icon-img {
  width: var(--sl-icon);
  height: var(--sl-icon);
  object-fit: contain;
  image-rendering: pixelated;
  flex-shrink: 0;
}

.social-label {
  font-size: min(14px, calc(var(--sl-item-h) * 0.26));
  white-space: nowrap;
  opacity: 0;
  max-width: 0;
  margin-left: 0;
  color: var(--color-text-cyan);
  transition:
    opacity 0.2s ease 0.05s,
    max-width 0.25s ease,
    margin-left 0.25s ease;
}

.social-item:hover .social-label {
  opacity: 1;
  max-width: 120px;
  margin-left: 6px;
}

/* ── Email box (fills remaining row width) ── */
.social-email {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: var(--sl-item-h);
  flex: 1 1 120px;
  min-width: 0;
  padding: 8px 12px;
  border: 2px solid #808080;
  cursor: pointer;
  transition: border-color 0.15s ease;
  user-select: none;
  overflow: hidden;
  box-sizing: border-box;
}

.social-email:hover {
  border-color: #ffffff;
}

.email-default-text {
  font-size: min(18px, calc(var(--sl-item-h) * 0.34));
  color: #808080;
  white-space: nowrap;
  transition: opacity 0.15s ease;
}

.email-hover-content {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 1px;
  opacity: 0;
  pointer-events: none;
  transition: opacity 0.15s ease;
}

.social-email:hover .email-default-text {
  opacity: 0;
}

.social-email:hover .email-hover-content {
  opacity: 1;
  pointer-events: auto;
}

.email-address {
  font-size: min(15px, calc(var(--sl-item-h) * 0.28));
  color: #ffffff;
  word-break: break-all;
  text-align: center;
}

.email-copy-btn {
  font-size: min(10px, calc(var(--sl-item-h) * 0.19));
  color: #808080;
}


/* Comments Window */
.comments-window {
  position: absolute;
  /* 70% 是 680 基准上的设计稿高度（= 476px），同样加像素上限防拉长 */
  top: 50%;
  right: 2%;
  height: min(70%, 476px);
}

@media (max-height: 820px) {
  .comments-window { top: 53%; }
}

.comments-window.pixel-window {
  overflow: visible;
}

.comments-body {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding-top: 12px;
}

.note-pin {
  position: absolute;
  top: -18px;
  right: 10px;
  width: 30px;
  height: 30px;
  image-rendering: pixelated;
  pointer-events: none;
  z-index: 2;
}

.note-item {
  position: relative;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  border: 3px solid transparent;
  border-image-source: url('/assets/window_frame_sub.png');
  border-image-slice: 5;
  border-image-width: 4px;
  border-image-repeat: round;
  border-radius: 3px;
  padding: 14px;
  color: inherit;
  text-decoration: none;
}

a.note-item[href]:hover {
  border-image-source: url('/assets/window_frame.png');
}

.note-main {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.note-title {
  font-size: clamp(14px, 1.3vw, 20px);
  color: #ffffff;
}

.note-tags {
  font-size: clamp(11px, 1vw, 15px);
  color: #808080;
}

.note-date {
  font-size: clamp(14px, 1.3vw, 20px);
  color: #ffffff;
  white-space: nowrap;
}

/* Doujin Projects Window */
.doujin-outer {
  position: absolute;
  /* 桌面下沿再往下固定一段，不用百分比：桌面高度现在跟着视口走，
     按 % 算的话高屏上这段间距会被放大，挤压到最底下那行 */
  top: calc(100% + var(--dp-gap));
  left: 34%;
  width: 38%;
  z-index: 100;
  pointer-events: none;
  transform: translateY(0);
  transition: transform 0.18s ease-out;
  --dp-glow-radius: 16px;
  --dp-glow-alpha: 0.45;
  --dp-glow-out-ms: 400ms;
}

.doujin-outer.expand-up {
  transform: translateY(calc(-1 * var(--dp-height, 0px)));
}

.doujin-window-inner {
  width: 100%;
  pointer-events: auto;
  box-shadow:
    0 0 0 0 rgba(0, 255, 255, 0),
    0 0 0 0 rgba(0, 255, 255, 0);
  transition: box-shadow var(--dp-glow-out-ms) ease-out;
}

/* @property 注册后才能被 animation 插值，未注册时角度会瞬跳 */
@property --dp-progress {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

/* 只在充能期间放开窗口根裁剪，让描边能落到 border 区；内容区 overflow 不动 */
.doujin-outer.is-charging .doujin-window-inner {
  overflow: visible;
}

/* 用窗口原本的边框贴图当蒙版，青色只填进原框的像素里 */
@supports (-webkit-mask-box-image: url('/assets/window_frame.png') 6 round) {
  .doujin-outer.is-charging .doujin-window-inner::before {
    content: '';
    position: absolute;
    inset: -6px;
    z-index: 3;
    border: 6px solid transparent;
    background-image: conic-gradient(
      from 0deg,
      #00ffff 0 var(--dp-progress, 0deg),
      transparent var(--dp-progress, 0deg) 360deg
    );
    background-origin: border-box;
    -webkit-mask-box-image: url('/assets/window_frame.png') 6 round;
    mask-border: url('/assets/window_frame.png') 6 round;
    pointer-events: none;
    animation: dp-charge-fill var(--dp-hover-ms, 400ms) var(--dp-easing, linear) forwards;
  }

}

/* 光画在窗口自身，阴影是元素装饰不进自身 overflow 裁剪，位置也跟着窗口走 */
.doujin-outer.is-charging .doujin-window-inner {
  box-shadow:
    0 0 var(--dp-glow-radius) 2px rgba(0, 255, 255, var(--dp-glow-alpha)),
    0 0 calc(var(--dp-glow-radius) * 2.5) calc(var(--dp-glow-radius) / 2) rgba(0, 255, 255, 0.18);
  transition-duration: var(--dp-hover-ms, 400ms);
  transition-timing-function: var(--dp-easing, linear);
}

@keyframes dp-charge-fill {
  from { --dp-progress: 0deg; }
  to { --dp-progress: 360deg; }
}

.doujin-collapsible {
  cursor: pointer;
}

.doujin-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 10px 0;
  cursor: move;
}

.doujin-title-text {
  font-size: clamp(24px, 2.2vw, 34px);
  font-weight: bold;
  color: #ffffff;
  text-transform: uppercase;
  letter-spacing: 0.5px;
}

.doujin-logo-small {
  width: clamp(32px, 2.8vw, 48px);
  height: clamp(32px, 2.8vw, 48px);
  object-fit: cover;
  image-rendering: pixelated;
  flex-shrink: 0;
  transition: opacity 0.08s ease;
}

.doujin-content {
  max-height: 0;
  opacity: 0;
  overflow: hidden;
  transition:
    max-height 0.18s ease-out,
    opacity 0.12s ease;
}

.doujin-outer.expanded .doujin-content {
  max-height: var(--dp-height, 0px);
  opacity: 1;
}

.doujin-outer.expanded .doujin-logo-small {
  opacity: 0;
}

.doujin-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 8px;
}

.doujin-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  border: 3px solid transparent;
  border-image-source: url('/assets/window_frame_sub.png');
  border-image-slice: 5;
  border-image-width: 4px;
  border-image-repeat: round;
  border-radius: 3px;
  overflow: hidden;
  padding: 14px;
  cursor: pointer;
}

.doujin-item:hover {
  border-image-source: url('/assets/window_frame.png');
}

.doujin-info {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.doujin-title {
  font-size: clamp(14px, 1.3vw, 20px);
  color: #ffffff;
}

.doujin-tags {
  font-size: clamp(11px, 1vw, 15px);
  color: #808080;
}

.doujin-logo {
  width: clamp(60px, 5.5vw, 100px);
  height: clamp(60px, 5.5vw, 100px);
  object-fit: cover;
  image-rendering: pixelated;
  flex-shrink: 0;
}

/* Power Button */
.power-btn {
  position: absolute;
  bottom: 70px;
  left: 8%;
  background: #c0c0c0;
  color: #000000;
  border: none;
  border-top: 8px solid #ffffff;
  border-left: 8px solid #ffffff;
  border-right: 8px solid #555555;
  border-bottom: 8px solid #555555;
  border-radius: 0;
  padding: 14px 28px;
  font-size: clamp(18px, 1.8vw, 28px);
  font-family: var(--font-fangsong);
  /* drag offset comes from v-draggable (CSS vars) */
  transform: translate(var(--ddx, 0px), var(--ddy, 0px));
}

.power-btn:active:not(.is-dragging) {
  border-top: 8px solid #555555;
  border-left: 8px solid #555555;
  border-right: 8px solid #ffffff;
  border-bottom: 8px solid #ffffff;
  /* Sunken press = current (dragged) position + 4px, NOT a replacement of
     the drag transform, or the button would jump back to origin on click. */
  transform: translate(calc(var(--ddx, 0px) + 4px), calc(var(--ddy, 0px) + 4px));
}

/* Footer */
.site-footer {
  position: absolute;
  bottom: 16px;
  left: 16px;
  display: flex;
  flex-direction: column;
  color: #808080;
  user-select: text;
  -webkit-user-select: text;
}

.site-footer p:first-child {
  font-size: clamp(14px, 1.3vw, 20px);
}

.site-footer p:last-child {
  font-size: clamp(10px, 0.9vw, 14px);
}
</style>
