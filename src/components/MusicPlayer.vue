<template>
  <Transition name="player-float">
    <section v-if="currentTrack" ref="playerEl" class="player" aria-label="Music player">
      <Transition name="album-queue">
        <aside v-if="queueOpen && activePlaylist.length" class="queue">
          <header>
            <span><small>Playing album</small><strong>{{ currentTrack.albumTitle ?? 'Track list' }}</strong></span>
            <button type="button" aria-label="Close queue" @click="queueOpen = false">&times;</button>
          </header>
          <ol>
            <li v-for="(track, index) in activePlaylist" :key="track.id">
              <button type="button" class="queue__track" :class="{ active: track.id === currentTrack.id }" @click="loadTrack(track)">
                <span>{{ String(index + 1).padStart(2, '0') }}</span><b>{{ track.title }}</b>
                <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7-11-7z" fill="currentColor" /></svg>
              </button>
            </li>
          </ol>
        </aside>
      </Transition>

      <div class="details">
        <div v-if="currentTrack.cover" class="cover" :style="coverStyle"></div>
        <div class="meta"><h3>{{ currentTrack.title }}</h3><p>{{ currentTrack.artist }}</p></div>
      </div>

      <div class="controls">
        <button type="button" class="icon-button skip" aria-label="Previous track" @click="playPrevious"><svg viewBox="0 0 24 24"><path d="M17 5v14l-10-7 10-7zM5 5h2v14H5z" fill="currentColor" /></svg></button>
        <button type="button" class="play" :disabled="waveLoading" :aria-label="waveLoading ? 'Loading waveform' : isPlaying ? 'Pause' : 'Play'" @click="togglePlay">
          <svg v-if="!isPlaying" viewBox="0 0 24 24"><path d="M8 5v14l11-7-11-7z" fill="currentColor" /></svg>
          <svg v-else viewBox="0 0 24 24"><path d="M7 5h4v14H7zM14 5h4v14h-4z" fill="currentColor" /></svg>
        </button>
        <button type="button" class="icon-button skip" :disabled="!canSkipNext" aria-label="Next track" @click="playNext"><svg viewBox="0 0 24 24"><path d="M7 5v14l10-7-10-7zM19 5h-2v14h2z" fill="currentColor" /></svg></button>
      </div>

      <span class="time current">{{ formattedCurrentTime }}</span>
      <div ref="waveformEl" class="waveform" aria-label="Track progress"></div>
      <span class="time duration">{{ formattedDuration }}</span>

      <div class="volume">
        <button type="button" class="icon-button" :aria-label="muted ? 'Unmute' : 'Mute'" @click="toggleMute">
          <svg viewBox="0 0 24 24"><path v-if="!muted && volume" d="M3 9v6h4l5 4V5L7 9H3zm13.5 3A4.5 4.5 0 0 0 14 7.97v8.06A4.5 4.5 0 0 0 16.5 12zm0-8.27v2.06a7 7 0 0 1 0 12.42v2.06a9 9 0 0 0 0-16.54z" fill="currentColor"/><path v-else d="M3 9v6h4l5 4V5L7 9H3zm12.5 1.1 1.9 1.9-1.9 1.9 1.1 1.1 1.9-1.9 1.9 1.9 1.1-1.1-1.9-1.9 1.9-1.9-1.1-1.1-1.9 1.9-1.9-1.9z" fill="currentColor"/></svg>
        </button>
        <input v-model.number="volume" type="range" min="0" max="1" step="0.01" aria-label="Volume" @input="updateVolume" />
      </div>

      <div class="actions">
        <button type="button" class="icon-button" :class="{ selected: queueOpen }" :disabled="!activePlaylist.length" aria-label="Toggle queue" :aria-expanded="queueOpen" @click="queueOpen = !queueOpen">
          <!-- Placeholder queue icon; replace with the final SVG asset later. -->
          <svg viewBox="0 0 24 24"><path d="M4 6h12v2H4V6zm0 5h12v2H4v-2zm0 5h8v2H4v-2zm14-4 5 3-5 3v-6z" fill="currentColor" /></svg>
        </button>
        <button type="button" class="icon-button" aria-label="Close player" @click="closePlayer"><svg viewBox="0 0 24 24"><path d="m6.7 5.3 5.3 5.3 5.3-5.3 1.4 1.4-5.3 5.3 5.3 5.3-1.4 1.4-5.3-5.3-5.3 5.3-1.4-1.4 5.3-5.3-5.3-5.3 1.4-1.4z" fill="currentColor" /></svg></button>
      </div>
      <audio ref="audioEl" preload="metadata" @ended="handleEnded" @pause="isPlaying = false" @play="isPlaying = true" @timeupdate="syncTime" @loadedmetadata="syncTime"></audio>
    </section>
  </Transition>
</template>

<script setup lang="ts">
import WaveSurfer from 'wavesurfer.js';
import { computed, nextTick, onBeforeUnmount, onMounted, ref, watch } from 'vue';

type Track = { id:string; title:string; artist:string; duration?:string; cover?:string; src:string; albumId?:string; albumTitle?:string };
const props = defineProps<{ playlist?: Track[] }>();
const audioEl = ref<HTMLAudioElement|null>(null);
const playerEl = ref<HTMLElement|null>(null);
const waveformEl = ref<HTMLElement|null>(null);
const currentTrack = ref<Track|null>(null);
const activePlaylist = ref<Track[]>([]);
const isPlaying = ref(false);
const waveLoading = ref(false);
const queueOpen = ref(false);
const muted = ref(false);
const volume = ref(.8);
const currentTime = ref(0);
const trackDuration = ref(0);
let wave: WaveSurfer|null = null;
let resizeObserver: ResizeObserver|null = null;
let loadRequest = 0;

const playbackQueue = computed(() => activePlaylist.value.length ? activePlaylist.value : (props.playlist ?? []));
const currentIndex = computed(() => currentTrack.value ? playbackQueue.value.findIndex(track => track.id === currentTrack.value?.id) : -1);
const canSkipNext = computed(() => playbackQueue.value.length > 1 && currentIndex.value >= 0);
const coverStyle = computed(() => currentTrack.value?.cover ? { backgroundImage:`url(${currentTrack.value.cover})` } : undefined);
const formatTime = (seconds:number) => Number.isFinite(seconds) && seconds >= 0 ? `${Math.floor(seconds/60)}:${String(Math.floor(seconds)%60).padStart(2,'0')}` : '0:00';
const formattedCurrentTime = computed(() => formatTime(currentTime.value));
const formattedDuration = computed(() => trackDuration.value ? formatTime(trackDuration.value) : currentTrack.value?.duration ?? '--:--');

async function ensureWave() {
  await nextTick();
  if (wave || !waveformEl.value || !audioEl.value) return;
  const tokens = getComputedStyle(document.documentElement);
  const primary = tokens.getPropertyValue('--main-color-1').trim();
  const secondary = tokens.getPropertyValue('--main-color-2').trim();
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');
  const gradient = context?.createLinearGradient(0,0,Math.max(waveformEl.value.clientWidth,1),0);
  gradient?.addColorStop(0,primary);
  gradient?.addColorStop(1,secondary);
  wave = WaveSurfer.create({ container:waveformEl.value, media:audioEl.value, height:36, waveColor:'rgba(190,190,205,.42)', progressColor:gradient ?? primary, cursorColor:primary, cursorWidth:1, barWidth:2, barGap:4, barRadius:2, normalize:true });
}

async function loadTrack(track:Track,startTime=0) {
  if (!track.src) return;
  const request = ++loadRequest;
  const changed = currentTrack.value?.id !== track.id;
  currentTrack.value = track; currentTime.value = 0; trackDuration.value = 0;
  await ensureWave();
  if (!audioEl.value || request !== loadRequest) return;
  waveLoading.value = changed;
  if (changed) {
    try {
      if (wave) await wave.load(track.src);
      else audioEl.value.src = track.src;
    } catch {
      if (request === loadRequest) waveLoading.value = false;
      return;
    }
  }
  if (request !== loadRequest) return;
  waveLoading.value = false;
  if(startTime>0&&Number.isFinite(startTime))audioEl.value.currentTime=startTime;
  void audioEl.value.play().catch(() => { isPlaying.value = false; });
}
function togglePlay() { if (!audioEl.value) return; audioEl.value.paused ? void audioEl.value.play() : audioEl.value.pause(); }
function playNext() { const index=currentIndex.value; const next=index<0?playbackQueue.value[0]:playbackQueue.value[(index+1)%playbackQueue.value.length]; if(next) void loadTrack(next); }
function playPrevious() { if(!audioEl.value||!currentTrack.value)return; if(audioEl.value.currentTime>3||currentIndex.value<0){audioEl.value.currentTime=0;return} const track=playbackQueue.value[(currentIndex.value-1+playbackQueue.value.length)%playbackQueue.value.length]; if(track)void loadTrack(track); }
function handleEnded(){ isPlaying.value=false; playNext(); }
function syncTime(){if(!audioEl.value)return;currentTime.value=audioEl.value.currentTime;if(Number.isFinite(audioEl.value.duration))trackDuration.value=audioEl.value.duration;emitState();}
function updateVolume(){ if(!audioEl.value)return; audioEl.value.volume=volume.value; audioEl.value.muted=false; muted.value=false; }
function toggleMute(){ if(!audioEl.value)return; audioEl.value.muted=!audioEl.value.muted; muted.value=audioEl.value.muted; }
function closePlayer(){loadRequest++;waveLoading.value=false;audioEl.value?.pause();if(audioEl.value){audioEl.value.removeAttribute('src');audioEl.value.load()}wave?.empty();currentTrack.value=null;activePlaylist.value=[];queueOpen.value=false;currentTime.value=0;trackDuration.value=0;}
function handleTrackRequest(event:Event){const detail=(event as CustomEvent<Track|{track:Track;playlist?:Track[];startTime?:number}>).detail;if(!detail)return;const album='track' in detail;const requested=album?detail.track:detail;activePlaylist.value=album&&detail.playlist?.length?detail.playlist:[];queueOpen.value=false;const track=requested.src?requested:playbackQueue.value.find(item=>item.id===requested.id);if(track)void loadTrack(track,album?detail.startTime:0);}
function handleSeek(event:Event){const time=(event as CustomEvent<{time?:number}>).detail?.time;if(audioEl.value&&typeof time==='number'&&Number.isFinite(time)){audioEl.value.currentTime=Math.min(Math.max(time,0),audioEl.value.duration||time);syncTime();}}
function emitState(){window.dispatchEvent(new CustomEvent('music:state',{detail:{trackId:currentTrack.value?.id,isPlaying:isPlaying.value,currentTime:currentTime.value,duration:trackDuration.value}}));}
async function updateOffset(){await nextTick();if(playerEl.value&&resizeObserver)resizeObserver.observe(playerEl.value);const height=currentTrack.value&&playerEl.value?playerEl.value.getBoundingClientRect().height:0;document.documentElement.style.setProperty('--music-player-offset',height?`${Math.ceil(height+42)}px`:'0px');}
watch([currentTrack,isPlaying],emitState);watch(currentTrack,updateOffset,{flush:'post'});
onMounted(()=>{window.addEventListener('music:play',handleTrackRequest as EventListener);window.addEventListener('music:toggle',togglePlay as EventListener);window.addEventListener('music:seek',handleSeek as EventListener);resizeObserver=new ResizeObserver(()=>void updateOffset());document.documentElement.style.setProperty('--music-player-offset','0px');emitState();});
onBeforeUnmount(()=>{window.removeEventListener('music:play',handleTrackRequest as EventListener);window.removeEventListener('music:toggle',togglePlay as EventListener);window.removeEventListener('music:seek',handleSeek as EventListener);resizeObserver?.disconnect();wave?.destroy();audioEl.value?.pause();document.documentElement.style.setProperty('--music-player-offset','0px');});
</script>

<style scoped>
.player{position:fixed;z-index:20;right:clamp(.75rem,2vw,1.5rem);bottom:calc(clamp(.75rem,2vw,1.5rem) + env(safe-area-inset-bottom,0px));left:clamp(.75rem,2vw,1.5rem);display:grid;grid-template-columns:minmax(170px,1.1fr) auto auto minmax(180px,2fr) auto minmax(105px,.65fr) auto;align-items:center;gap:clamp(.6rem,1.2vw,1.1rem);width:min(1180px,calc(100% - clamp(1.5rem,4vw,3rem)));min-height:82px;margin:auto;padding:.75rem 1rem;border:1px solid rgba(255,255,255,.12);border-radius:22px;background-color:rgba(19,21,34,.78);color:#f2f1ff;box-shadow:0 18px 55px rgba(0,0,0,.35);-webkit-backdrop-filter:blur(30px);backdrop-filter:blur(30px)}
audio{display:none}.details{display:flex;min-width:0;align-items:center;gap:.8rem}.cover{width:54px;flex:0 0 54px;aspect-ratio:1;border-radius:11px;background-position:center;background-size:cover}.meta{min-width:0}h3,p{overflow:hidden;margin:0;text-overflow:ellipsis;white-space:nowrap}h3{font-size:.86rem}p{margin-top:.18rem;color:rgba(255,255,255,.48);font-size:.68rem}.controls,.actions,.volume{display:flex;align-items:center}.controls{gap:.2rem}.icon-button,.play{display:grid;flex:0 0 auto;place-items:center;border:0;background:transparent;color:rgba(255,255,255,.62);cursor:pointer}.icon-button:disabled,.play:disabled{opacity:.45;cursor:wait}.icon-button svg{width:16px;height:16px}.icon-button{width:29px;height:29px;border-radius:9px}.skip{width:27px}.play{width:46px;height:46px;border-radius:50%;background:linear-gradient(135deg,var(--main-color-1),var(--main-color-2));color:#09090f;box-shadow:0 8px 24px rgb(from var(--main-color-1) r g b/.25)}.play svg{width:22px}.icon-button:hover:not(:disabled),.selected{color:#fff}.time{color:rgba(255,255,255,.48);font-size:.68rem;font-variant-numeric:tabular-nums;white-space:nowrap}.waveform{min-width:0;width:100%;cursor:pointer}.volume{gap:.35rem}.volume input{width:76px;accent-color:var(--main-color-2)}.actions{gap:.05rem}
.queue{position:absolute;right:0;bottom:calc(100% + 12px);width:min(360px,calc(100vw - 1.5rem));max-height:min(420px,60vh);overflow:auto;border:1px solid rgba(255,255,255,.12);border-radius:18px;background-color:rgba(19,21,34,.88);box-shadow:0 18px 45px rgba(0,0,0,.32);-webkit-backdrop-filter:blur(30px);backdrop-filter:blur(30px)}.queue header{display:flex;align-items:center;justify-content:space-between;gap:1rem;padding:1rem 1rem .65rem}.queue header span{display:grid;min-width:0;gap:.2rem}.queue small{color:rgba(255,255,255,.42);font-size:.58rem;letter-spacing:.14em;text-transform:uppercase}.queue strong{overflow:hidden;font-size:.9rem;text-overflow:ellipsis;white-space:nowrap}.queue header button{border:0;background:transparent;color:rgba(255,255,255,.55);cursor:pointer;font-size:1.3rem}.queue ol{display:grid;gap:.15rem;margin:0;padding:0 .65rem .7rem;list-style:none}.queue__track{display:grid;width:100%;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:.55rem;padding:.6rem .65rem;border:0;border-radius:11px;background:transparent;color:rgba(255,255,255,.65);cursor:pointer;text-align:left}.queue__track:hover,.queue__track:focus-visible{background:rgba(255,255,255,.07);color:#fff}.queue__track.active{background:rgb(from var(--main-color-1) r g b/.12);color:var(--main-color-2)}.queue__track span{color:rgba(255,255,255,.32);font-size:.68rem}.queue__track b{overflow:hidden;font-size:.78rem;text-overflow:ellipsis;white-space:nowrap}.queue__track svg{width:13px}
.player-float-enter-active,.player-float-leave-active,.album-queue-enter-active,.album-queue-leave-active{transition:opacity .3s ease,transform .3s cubic-bezier(.22,1,.36,1)}.player-float-enter-from,.player-float-leave-to{opacity:0;transform:translateY(24px) scale(.98)}.album-queue-enter-from,.album-queue-leave-to{opacity:0;transform:translateY(12px) scale(.98)}
@media(max-width:900px){.player{grid-template-columns:minmax(0,1fr) auto auto minmax(120px,1.4fr) auto auto}.current{display:none}.volume input{display:none}}
@media(max-width:640px){.player{grid-template-columns:minmax(0,1fr) auto auto;gap:.45rem .5rem;min-height:0;padding:.65rem .7rem;border-radius:18px}.details{grid-column:1;gap:.55rem}.controls{grid-column:2;gap:.05rem}.actions{grid-column:3}.current{display:block;z-index:1;grid-column:1;grid-row:2;align-self:center;justify-self:start}.waveform{grid-column:1/-1;grid-row:2;padding-inline:2.35rem 2.45rem}.duration{z-index:1;grid-column:3;grid-row:2;align-self:center;justify-self:end}.volume{display:none}.cover{width:40px;flex-basis:40px;border-radius:9px}.icon-button{width:24px;height:24px}.skip{display:grid;width:22px}.play{width:40px;height:40px}.play svg{width:20px}.queue{right:0}}
@media(prefers-reduced-motion:reduce){.player-float-enter-active,.player-float-leave-active,.album-queue-enter-active,.album-queue-leave-active{transition:none}}
</style>
