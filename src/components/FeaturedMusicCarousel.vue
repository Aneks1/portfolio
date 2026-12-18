<template>
  <div
    ref="carouselEl"
    class="featured-music"
    @mouseenter="pauseAutoplay('hover')"
    @mouseleave="resumeAutoplay('hover')"
    @focusin="handleFocusIn"
    @focusout="handleFocusOut"
  >
    <Transition name="project-card" mode="out-in">
      <article v-if="activeAlbum" :key="activeAlbum.id" class="project-card">
        <div class="project-artwork" :class="{ 'project-artwork--placeholder': !activeAlbum.cover }" :style="coverStyle"></div>
        <div class="project-info">
          <p v-if="activeAlbum.category" class="project-category">{{ activeAlbum.category }}</p>
          <h3>{{ activeAlbum.title }}</h3>
          <p class="project-description">{{ activeAlbum.description }}</p>
          <p class="project-meta">
            <span v-if="activeAlbum.year">{{ activeAlbum.year }}</span>
            <span>{{ activeAlbum.tracks.length }} {{ activeAlbum.tracks.length === 1 ? 'track' : 'tracks' }}</span>
          </p>
          <div v-if="activeAlbum.assetPackUrl || activeAlbum.itchUrl || activeAlbum.youtubeUrl || activeAlbum.robloxUrl" class="project-links">
            <a v-if="activeAlbum.assetPackUrl" :href="activeAlbum.assetPackUrl" target="_blank" rel="noopener noreferrer">Buy Asset Pack</a>
            <a v-if="activeAlbum.youtubeUrl" :href="activeAlbum.youtubeUrl" target="_blank" rel="noopener noreferrer">YouTube</a>
            <a v-if="activeAlbum.robloxUrl" :href="activeAlbum.robloxUrl" target="_blank" rel="noopener noreferrer">Roblox</a>
            <a v-if="activeAlbum.itchUrl" :href="activeAlbum.itchUrl" target="_blank" rel="noopener noreferrer">itch.io</a>
          </div>
        </div>
        <button type="button" class="project-play" :aria-label="isActiveAndPlaying ? `Pause ${activeAlbum.title}` : `Play ${activeAlbum.title}`" @click="toggleAlbum">
          <svg v-if="isActiveAndPlaying" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zm6 0h4v14h-4z" fill="currentColor" /></svg>
          <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
        </button>
      </article>
    </Transition>

    <div class="carousel-footer">
      <div class="indicators" aria-label="Featured music projects">
        <button
          v-for="(album, index) in albums"
          :key="album.id"
          type="button"
          class="indicator"
          :class="{ 'indicator--active': index === activeIndex }"
          :style="index === activeIndex ? { '--indicator-progress': `${autoplayProgress}%` } : undefined"
          :aria-label="`Show ${album.title}`"
          :aria-current="index === activeIndex ? 'true' : undefined"
          @click="selectAlbum(index)"
        ></button>
      </div>
      <a class="view-all" href="/music">View All Music <span aria-hidden="true">→</span></a>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

type Track = { id: string; title: string; src: string; artist?: string; cover?: string; duration?: string };
type Album = { id: string; title: string; artist: string; tracks: Track[]; cover?: string; description?: string; year?: number; category?: string; assetPackUrl?: string; itchUrl?: string; youtubeUrl?: string; robloxUrl?: string };

const props = defineProps<{ albums: Album[] }>();
const activeIndex = ref(0);
const autoplayProgress = ref(0);
const playingTrackId = ref<string | null>(null);
const isPlaying = ref(false);
const carouselEl = ref<HTMLElement | null>(null);
const autoplayDuration = 7000;
const pauseReasons = new Set<string>();
let autoplayTimer: number | undefined;
let cycleStartedAt = 0;
let pausedAt = 0;
const activeAlbum = computed(() => props.albums[activeIndex.value]);
const coverStyle = computed(() => activeAlbum.value?.cover ? { backgroundImage: `url(${activeAlbum.value.cover})` } : undefined);
const playlist = computed(() => activeAlbum.value?.tracks.map((track) => ({ ...track, artist: track.artist ?? activeAlbum.value?.artist, cover: track.cover ?? activeAlbum.value?.cover, albumId: activeAlbum.value?.id, albumTitle: activeAlbum.value?.title })) ?? []);
const isActiveAlbum = computed(() => Boolean(activeAlbum.value?.tracks.some((track) => track.id === playingTrackId.value)));
const isActiveAndPlaying = computed(() => isActiveAlbum.value && isPlaying.value);

function toggleAlbum() {
  if (!activeAlbum.value) return;
  if (isActiveAlbum.value) {
    window.dispatchEvent(new CustomEvent('music:toggle'));
    return;
  }
  const track = playlist.value[0];
  if (track) window.dispatchEvent(new CustomEvent('music:play', { detail: { track, playlist: playlist.value } }));
}

function resetAutoplay() {
  cycleStartedAt = Date.now();
  autoplayProgress.value = 0;
}

function selectAlbum(index: number) {
  activeIndex.value = index;
  resetAutoplay();
}

function pauseAutoplay(reason: string) {
  if (!pauseReasons.size) pausedAt = Date.now();
  pauseReasons.add(reason);
}

function resumeAutoplay(reason: string) {
  pauseReasons.delete(reason);
  if (!pauseReasons.size && pausedAt) {
    cycleStartedAt += Date.now() - pausedAt;
    pausedAt = 0;
  }
}

function handleFocusOut() {
  window.setTimeout(() => {
    if (!carouselEl.value?.contains(document.activeElement)) resumeAutoplay('focus');
  });
}

function handleFocusIn(event: FocusEvent) {
  const target = event.target;
  if (target instanceof HTMLElement && target.matches(':focus-visible')) {
    pauseAutoplay('focus');
  }
}

function updateAutoplay() {
  if (pauseReasons.size || props.albums.length < 2) return;
  const elapsed = Date.now() - cycleStartedAt;
  autoplayProgress.value = Math.min((elapsed / autoplayDuration) * 100, 100);
  if (elapsed >= autoplayDuration) {
    activeIndex.value = (activeIndex.value + 1) % props.albums.length;
    resetAutoplay();
  }
}

function handlePlaybackState(event: Event) {
  const detail = (event as CustomEvent<{ trackId?: string; isPlaying?: boolean }>).detail;
  playingTrackId.value = detail?.trackId ?? null;
  isPlaying.value = Boolean(detail?.isPlaying);
}

function handleVisibilityChange() {
  if (document.hidden) pauseAutoplay('visibility');
  else resumeAutoplay('visibility');
}

onMounted(() => {
  window.addEventListener('music:state', handlePlaybackState as EventListener);
  document.addEventListener('visibilitychange', handleVisibilityChange);
  resetAutoplay();
  if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    autoplayTimer = window.setInterval(updateAutoplay, 80);
  }
});

onBeforeUnmount(() => {
  window.removeEventListener('music:state', handlePlaybackState as EventListener);
  document.removeEventListener('visibilitychange', handleVisibilityChange);
  if (autoplayTimer) window.clearInterval(autoplayTimer);
});
</script>

<style scoped>
.featured-music { width: min(1100px, 100%); }
.project-card { position: relative; display: grid; grid-template-columns: minmax(260px, 35fr) minmax(0, 65fr); align-items: center; gap: clamp(3rem, 5vw, 4rem); min-height: 430px; padding: clamp(1.25rem, 2.5vw, 2rem); overflow: hidden; border: 1px solid rgba(255, 255, 255, 0.1); border-radius: 24px; background: rgba(19, 21, 34, 0.72); }
.project-artwork { width: 100%; aspect-ratio: 1; border-radius: 16px; background-color: rgba(255, 255, 255, 0.06); background-position: center; background-size: cover; }
.project-artwork--placeholder { background-image: linear-gradient(135deg, var(--main-color-1), var(--main-color-2)); opacity: 0.6; }
.project-info { display: flex; min-width: 0; flex-direction: column; align-items: flex-start; gap: 1.25rem; padding: 1rem 5rem 3.5rem 0; }
.project-category, .project-description, .project-meta { margin: 0; }
.project-category { color: var(--main-color-2); font-size: 0.72rem; font-weight: 700; letter-spacing: 0.14em; text-transform: uppercase; }
h3 { margin: 0; color: rgba(255, 255, 255, 0.92); font-size: clamp(2rem, 4vw, 3rem); line-height: 1.08; }
.project-description { max-width: 580px; color: rgba(255, 255, 255, 0.62); font-size: 1rem; line-height: 1.7; }
.project-meta { display: flex; align-items: center; gap: 0.65rem; color: rgba(255, 255, 255, 0.42); font-size: 0.85rem; }
.project-meta span + span::before { content: '·'; margin-right: 0.65rem; }
.project-links { display: flex; flex-wrap: wrap; gap: 0.75rem; }
.project-links a { padding: 0.7rem 1.1rem; border: 1px solid rgba(255, 255, 255, 0.16); border-radius: 999px; color: rgba(255, 255, 255, 0.78); font-size: 0.86rem; font-weight: 700; text-decoration: none; transition: border-color 0.2s ease, color 0.2s ease, transform 0.2s ease; }
.project-links a:hover, .project-links a:focus-visible { border-color: var(--main-color-2); color: var(--main-color-2); transform: translateY(-2px); }
.project-play { position: absolute; right: clamp(1.25rem, 2.5vw, 2rem); bottom: clamp(1.25rem, 2.5vw, 2rem); display: grid; width: 62px; height: 62px; place-items: center; border: 0; border-radius: 50%; background: linear-gradient(135deg, var(--main-color-1), var(--main-color-2)); color: #09090f; cursor: pointer; transition: transform 0.2s ease; }
.project-play:hover, .project-play:focus-visible { transform: scale(1.06); }
.project-play svg { width: 25px; height: 25px; }
.carousel-footer { display: flex; align-items: center; justify-content: space-between; gap: 1.5rem; padding: 1.75rem 0 0; }
.indicators { display: flex; align-items: center; gap: 0.7rem; }
.indicator { position: relative; width: 8px; height: 8px; padding: 0; overflow: hidden; border: 0; border-radius: 999px; background: rgba(255, 255, 255, 0.3); cursor: pointer; transition: width 0.25s ease, background 0.25s ease; }
.indicator--active { width: 38px; background: rgba(255, 255, 255, 0.18); }
.indicator--active::after { content: ''; position: absolute; inset: 0 auto 0 0; width: var(--indicator-progress, 0%); border-radius: inherit; background: var(--main-color-2); }
.view-all { color: var(--main-color-2); font-size: 0.92rem; font-weight: 700; text-decoration: none; }
.view-all:hover, .view-all:focus-visible { text-decoration: underline; text-underline-offset: 0.25em; }
.project-card-enter-active, .project-card-leave-active { transition: opacity 0.25s ease, transform 0.25s ease; }
.project-card-enter-from { opacity: 0; transform: translateX(22px); }
.project-card-leave-to { opacity: 0; transform: translateX(-22px); }

@media (max-width: 760px) {
  .project-card { grid-template-columns: 1fr; gap: 1.75rem; min-height: 0; padding: 1rem 1rem 5.5rem; }
  .project-info { gap: 1rem; padding: 0; }
  h3 { font-size: clamp(1.8rem, 9vw, 2.4rem); }
  .project-play { width: 56px; height: 56px; }
  .carousel-footer { align-items: flex-start; }
}

@media (max-width: 420px) {
  .project-card { gap: 1.25rem; padding: 0.85rem 0.85rem 5rem; border-radius: 18px; }
  .project-artwork { border-radius: 13px; }
  .project-info { gap: 0.85rem; }
  h3 { font-size: clamp(1.65rem, 9vw, 2rem); }
  .project-description { font-size: 0.92rem; line-height: 1.6; }
  .project-links { width: 100%; }
  .project-links a { flex: 1 1 135px; padding-inline: 0.8rem; text-align: center; }
  .project-play { width: 52px; height: 52px; }
  .carousel-footer { gap: 0.75rem; padding-top: 1.25rem; }
  .view-all { font-size: 0.84rem; text-align: right; }
}

@media (prefers-reduced-motion: reduce) {
  .project-card-enter-active, .project-card-leave-active { transition: none; }
}
</style>
