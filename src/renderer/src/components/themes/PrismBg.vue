<script setup lang="ts">
import { computed } from 'vue'
import { ui } from '../../composables/ui'

const props = withDefaults(
  defineProps<{
    mx?: number
    my?: number
    wallpaper?: string
    accent?: string
    accent2?: string
  }>(),
  {
    mx: 50,
    my: 40,
    accent: '#94a3b8',
    accent2: '#64748b'
  }
)

const bgVars = computed(() => ({
  '--bgx': `${props.mx}%`,
  '--bgy': `${props.my}%`,
  '--wp-a': props.accent,
  '--wp-b': props.accent2,
  '--px': `${((50 - props.mx) * 0.18).toFixed(2)}px`,
  '--py': `${((50 - props.my) * 0.14).toFixed(2)}px`
}))
</script>

<template>
  <div class="prism-bg" :class="[`bg-${ui.bg}`, { 'has-wp': !!wallpaper }]" :style="bgVars" aria-hidden="true">
    <!-- 用户自定义壁纸（仅当用户主动上传时显示） -->
    <Transition name="wp-fade">
      <div v-if="wallpaper" :key="wallpaper" class="wp-layer" :style="{ backgroundImage: `url(${wallpaper})` }" />
    </Transition>
    <div v-if="wallpaper" class="wp-scrim" />

    <!-- 影棚柔光箱漫射 -->
    <div class="studio-glow g-left" />
    <div class="studio-glow g-right" />

    <!-- 顶部极细银边光带 -->
    <div class="lamp">
      <div class="lamp-bar" />
      <div class="lamp-wash" />
    </div>

    <!-- 1. 建筑微点阵 + 随动聚光灯 -->
    <template v-if="ui.bg === 'nebula'">
      <div class="dot-matrix" />
      <div class="cursor-spotlight" />
    </template>

    <!-- 2. Dark Veil 极简流幕 -->
    <template v-else-if="ui.bg === 'aurora'">
      <div class="veil v1" />
      <div class="veil v2" />
    </template>

    <!-- 3. 美术馆斜向光束 -->
    <template v-else-if="ui.bg === 'rays'">
      <div class="dot-matrix" />
      <div class="beam b1" />
      <div class="beam b2" />
    </template>

    <!-- 4. 等高线地形 -->
    <template v-else-if="ui.bg === 'topo'">
      <div class="topo-lines" />
      <div class="cursor-spotlight" />
    </template>

    <!-- 5. 建筑经纬网 -->
    <template v-else>
      <div class="dot-matrix" />
      <div class="mesh-horizon" />
      <div class="mesh-floor-wrap">
        <div class="mesh-floor" />
      </div>
    </template>

    <div class="bg-grain" />
  </div>
</template>

<style scoped>
.prism-bg {
  position: absolute;
  inset: 0;
  pointer-events: none;
  overflow: hidden;
  z-index: 0;
  background: #08090c;
}

.wp-layer {
  position: absolute;
  inset: -2%;
  background-size: cover;
  background-position: center;
  filter: saturate(1.06) contrast(1.04) brightness(0.76);
  transform: translate3d(var(--px), var(--py), 0) scale(1.02);
  transition: transform 260ms ease-out;
}
.wp-fade-enter-active,
.wp-fade-leave-active {
  transition: opacity 550ms cubic-bezier(0.22, 1, 0.36, 1);
}
.wp-fade-enter-from,
.wp-fade-leave-to {
  opacity: 0;
}
.wp-scrim {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(
      to bottom,
      rgba(8, 9, 12, 0.78) 0%,
      rgba(8, 9, 12, 0.25) 22%,
      rgba(8, 9, 12, 0.25) 74%,
      rgba(8, 9, 12, 0.9) 100%
    ),
    radial-gradient(ellipse 82% 74% at 50% 48%, rgba(8, 9, 12, 0.16) 0%, rgba(8, 9, 12, 0.72) 100%);
}

/* 影棚柔光箱：低饱和克制漫射 */
.studio-glow {
  position: absolute;
  border-radius: 50%;
  filter: blur(110px);
  transition: background 700ms ease, opacity 700ms ease;
}
.g-left {
  width: 620px;
  height: 460px;
  top: -8%;
  left: 6%;
  opacity: 0.14;
  background: radial-gradient(circle, var(--wp-a) 0%, transparent 70%);
}
.g-right {
  width: 580px;
  height: 440px;
  bottom: -10%;
  right: 8%;
  opacity: 0.1;
  background: radial-gradient(circle, var(--wp-b) 0%, transparent 70%);
}

/* 顶部极细金属边光 */
.lamp {
  position: absolute;
  top: 0;
  left: 50%;
  transform: translateX(-50%);
  width: 640px;
  height: 220px;
}
.lamp-bar {
  margin: 0 auto;
  width: 280px;
  height: 1px;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 255, 255, 0.42) 35%,
    color-mix(in srgb, var(--wp-a) 65%, #ffffff) 50%,
    rgba(255, 255, 255, 0.42) 65%,
    transparent
  );
  transition: background 600ms ease;
}
.lamp-wash {
  width: 100%;
  height: 100%;
  background: radial-gradient(
    ellipse 55% 65% at 50% 0%,
    color-mix(in srgb, var(--wp-a) 11%, rgba(255, 255, 255, 0.04)) 0%,
    transparent 75%
  );
  filter: blur(16px);
}

/* 1. 建筑微点阵 + 聚光灯 */
.dot-matrix {
  position: absolute;
  inset: 0;
  background-image: radial-gradient(rgba(255, 255, 255, 0.045) 1px, transparent 1px);
  background-size: 28px 28px;
  mask-image: radial-gradient(ellipse 74% 66% at 50% 48%, #000 10%, transparent 90%);
}
.cursor-spotlight {
  position: absolute;
  inset: 0;
  background: radial-gradient(480px circle at var(--bgx) var(--bgy), rgba(255, 255, 255, 0.04), transparent 65%);
}

/* 2. Dark Veil 流幕 */
.veil {
  position: absolute;
  border-radius: 50%;
  filter: blur(90px);
  opacity: 0.16;
  animation: veilDrift 18s ease-in-out infinite alternate;
}
.v1 {
  width: 680px;
  height: 240px;
  top: 12%;
  left: 8%;
  background: linear-gradient(120deg, var(--wp-a), transparent 75%);
  transform: rotate(-10deg);
}
.v2 {
  width: 620px;
  height: 220px;
  bottom: 14%;
  right: 8%;
  background: linear-gradient(120deg, var(--wp-b), transparent 75%);
  transform: rotate(12deg);
  animation-delay: -6s;
}
@keyframes veilDrift {
  from {
    transform: translateY(0) scale(1);
  }
  to {
    transform: translateY(-14px) scale(1.04);
  }
}

/* 3. 美术馆聚光光束 */
.beam {
  position: absolute;
  top: -20px;
  left: 50%;
  height: 115%;
  transform-origin: top center;
  filter: blur(32px);
  opacity: 0.12;
}
.b1 {
  width: 180px;
  background: linear-gradient(to bottom, var(--wp-a), transparent 78%);
  transform: translateX(-50%) rotate(-22deg);
}
.b2 {
  width: 220px;
  background: linear-gradient(to bottom, var(--wp-b), transparent 78%);
  transform: translateX(-50%) rotate(20deg);
}

/* 4. 等高线地形 */
.topo-lines {
  position: absolute;
  inset: 0;
  opacity: 0.075;
  background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='320' height='320' viewBox='0 0 320 320' fill='none' stroke='white' stroke-width='0.9'%3E%3Cpath d='M0 80 Q80 40 160 80 T320 80 M0 160 Q80 120 160 160 T320 160 M0 240 Q80 200 160 240 T320 240' opacity='0.5'/%3E%3Cellipse cx='160' cy='160' rx='115' ry='68' transform='rotate(-14 160 160)' opacity='0.7'/%3E%3Cellipse cx='160' cy='160' rx='82' ry='46' transform='rotate(-14 160 160)' opacity='0.8'/%3E%3Cellipse cx='160' cy='160' rx='48' ry='25' transform='rotate(-14 160 160)' opacity='0.9'/%3E%3Cellipse cx='275' cy='45' rx='54' ry='34' opacity='0.55'/%3E%3Cellipse cx='45' cy='275' rx='54' ry='34' opacity='0.55'/%3E%3C/svg%3E");
  background-size: 320px 320px;
  mask-image: radial-gradient(ellipse 84% 74% at 50% 48%, #000 15%, transparent 94%);
}

/* 5. 建筑经纬网 */
.mesh-horizon {
  position: absolute;
  left: 8%;
  right: 8%;
  bottom: 168px;
  height: 1px;
  opacity: 0.35;
  background: linear-gradient(
    90deg,
    transparent,
    rgba(255, 255, 255, 0.38) 35%,
    color-mix(in srgb, var(--wp-a) 55%, #ffffff) 50%,
    rgba(255, 255, 255, 0.38) 65%,
    transparent
  );
}
.mesh-floor-wrap {
  position: absolute;
  left: -12%;
  right: -12%;
  bottom: -44px;
  height: 290px;
  perspective: 460px;
  mask-image: linear-gradient(to top, rgba(0, 0, 0, 0.85) 14%, transparent 94%);
}
.mesh-floor {
  width: 100%;
  height: 100%;
  transform: rotateX(68deg);
  transform-origin: bottom center;
  background-image:
    linear-gradient(to right, rgba(255, 255, 255, 0.065) 1px, transparent 1px),
    linear-gradient(to bottom, rgba(255, 255, 255, 0.065) 1px, transparent 1px);
  background-size: 48px 48px;
}

.bg-grain {
  position: absolute;
  inset: 0;
  opacity: 0.022;
  mix-blend-mode: overlay;
  background-image: url("data:image/svg+xml,%3Csvg viewBox='0 0 160 160' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)'/%3E%3C/svg%3E");
}
</style>
