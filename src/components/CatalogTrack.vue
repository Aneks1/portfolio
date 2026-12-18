<template>
  <article class="track" :class="{ 'track--active': active }">
    <div class="track__heading">
      <span>{{ String(index + 1).padStart(2, '0') }}</span>
      <div><h3>{{ track.title }}</h3><p v-if="track.description">{{ track.description }}</p></div>
    </div>
    <div class="track__player">
      <button type="button" :aria-label="active && playing ? `Pause ${track.title}` : `Play ${track.title}`" @click="toggle">
        <svg v-if="active && playing" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h4v14H7zm6 0h4v14h-4z" fill="currentColor"/></svg>
        <svg v-else viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor"/></svg>
      </button>
      <div ref="waveEl" class="track__wave" :aria-label="`${track.title} waveform`"></div>
      <time>{{ formattedDuration }}</time>
    </div>
  </article>
</template>

<script setup lang="ts">
import WaveSurfer from 'wavesurfer.js';
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
type Track={id:string;title:string;src:string;artist?:string;cover?:string;duration?:string;description?:string};
type Waveform={duration:number;peaks:number[]};
const props=defineProps<{track:Track;playlist:Track[];index:number;waveform?:Waveform}>();
const waveEl=ref<HTMLElement|null>(null);const active=ref(false);const playing=ref(false);const loadedDuration=ref(props.waveform?.duration??0);let wave:WaveSurfer|null=null;
const formattedDuration=computed(()=>{const seconds=loadedDuration.value;if(!seconds)return props.track.duration??'—';return `${Math.floor(seconds/60)}:${String(Math.floor(seconds)%60).padStart(2,'0')}`});
function requestPlay(startTime?:number){const playableTrack=props.playlist.find(track=>track.id===props.track.id)??props.track;window.dispatchEvent(new CustomEvent('music:play',{detail:{track:playableTrack,playlist:props.playlist,startTime}}));}
function toggle(){if(active.value)window.dispatchEvent(new CustomEvent('music:toggle'));else requestPlay();}
function handleState(event:Event){const detail=(event as CustomEvent<{trackId?:string;isPlaying?:boolean;currentTime?:number;duration?:number}>).detail;active.value=detail?.trackId===props.track.id;playing.value=active.value&&Boolean(detail?.isPlaying);if(active.value&&wave&&detail?.duration){wave.seekTo(Math.min(Math.max((detail.currentTime??0)/detail.duration,0),1));}else if(!active.value)wave?.seekTo(0);}
onMounted(()=>{if(waveEl.value){const tokens=getComputedStyle(document.documentElement);const primary=tokens.getPropertyValue('--main-color-1').trim();const secondary=tokens.getPropertyValue('--main-color-2').trim();const context=document.createElement('canvas').getContext('2d');const gradient=context?.createLinearGradient(0,0,Math.max(waveEl.value.clientWidth,1),0);gradient?.addColorStop(0,primary);gradient?.addColorStop(1,secondary);wave=WaveSurfer.create({container:waveEl.value,height:38,...(props.waveform?{peaks:[props.waveform.peaks],duration:props.waveform.duration}:{}),waveColor:'rgba(190,190,205,.46)',progressColor:gradient??primary,cursorWidth:0,barWidth:2,barGap:3,barRadius:2,normalize:true,interact:true});wave.on('ready',(duration)=>{loadedDuration.value=duration});wave.on('interaction',(time)=>{if(active.value)window.dispatchEvent(new CustomEvent('music:seek',{detail:{time}}));else requestPlay(time);});if(!props.waveform)void wave.load(props.track.src).catch(()=>undefined);}window.addEventListener('music:state',handleState as EventListener);});
onBeforeUnmount(()=>{window.removeEventListener('music:state',handleState as EventListener);wave?.destroy();});
</script>

<style scoped>
.track{padding:1.25rem 0;border-bottom:1px solid rgba(255,255,255,.1)}.track:last-child{border-bottom:0}.track__heading{display:grid;grid-template-columns:1.6rem minmax(0,1fr);gap:.45rem}.track__heading>span{padding-top:.16rem;color:rgba(255,255,255,.52);font-size:.78rem}h3,p{margin:0}h3{font-size:1rem;color:rgba(255,255,255,.86)}p{margin-top:.5rem;color:rgba(255,255,255,.48);font-size:.85rem;line-height:1.5}.track__player{display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:.75rem;margin-top:.7rem}.track__player button{display:grid;width:34px;height:34px;place-items:center;border:1px solid rgba(255,255,255,.14);border-radius:50%;background:rgba(255,255,255,.05);color:var(--main-color-2);cursor:pointer}.track__player button:hover{border-color:var(--main-color-2)}.track__player svg{width:15px}.track__wave{min-width:0;cursor:pointer}.track__player time{min-width:2.4rem;color:rgba(255,255,255,.58);font-size:.75rem;text-align:right}.track--active h3{color:var(--main-color-2)}
@media(max-width:560px){.track{padding:1rem 0}.track__player{grid-template-columns:32px minmax(0,1fr) auto;gap:.55rem}.track__player button{width:32px;height:32px}.track__wave{overflow:hidden}}
</style>
