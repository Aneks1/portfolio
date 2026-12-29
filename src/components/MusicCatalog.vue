<template>
  <div class="catalog">
    <section class="catalog-controls" aria-label="Music filters">
      <label class="search">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m20.7 19.3-4.2-4.2a7 7 0 1 0-1.4 1.4l4.2 4.2 1.4-1.4zM5 11a6 6 0 1 1 12 0 6 6 0 0 1-12 0z" fill="currentColor"/></svg>
        <span class="sr-only">Search music</span>
        <input v-model.trim="query" type="search" placeholder="Search tracks or soundtracks..." />
      </label>
      <div class="filter-row">
        <div class="category-filters" aria-label="Filter by category">
          <button v-for="option in categories" :key="option" type="button" :class="{active:category===option}" @click="category=option">{{ option }}</button>
        </div>
        <label class="genre-filter"><span>Genre</span><select v-model="genre"><option v-for="option in genres" :key="option" :value="option">{{ option }}</option></select></label>
      </div>
    </section>

    <div v-if="filteredAlbums.length" class="projects">
      <article v-for="album in filteredAlbums" :key="album.id" class="project">
        <aside class="project__summary">
          <img v-if="album.cover" :src="album.cover" :alt="`${album.title} cover`" />
          <div v-else class="cover-placeholder" aria-hidden="true"></div>
          <p v-if="album.category" class="eyebrow">{{ album.category }}</p>
          <p class="project__meta"><span v-if="album.year">{{ album.year }}</span><span>{{ album.tracks.length }} {{ album.tracks.length===1?'track':'tracks' }}</span></p>
          <div v-if="albumGenres(album).length" class="project__genres"><span v-for="item in albumGenres(album)" :key="item">{{ item }}</span></div>
          <div v-if="projectLinks(album).length" class="project__links">
            <a v-for="link in projectLinks(album)" :key="link.label" :href="link.url" target="_blank" rel="noopener noreferrer"><img :src="link.icon" alt="" />{{ link.label }}</a>
          </div>
        </aside>
        <div class="project__content">
          <header><h2>{{ album.title }}</h2><p v-if="album.description">{{ album.description }}</p></header>
          <div class="tracks">
            <CatalogTrack v-for="item in album.visibleTracks" :key="item.id" :track="item" :playlist="album.playlist" :index="album.tracks.findIndex(track=>track.id===item.id)" :waveform="waveforms[item.id]" />
          </div>
        </div>
      </article>
    </div>
    <p v-else class="empty">No music matches these filters.</p>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import CatalogTrack from './CatalogTrack.vue';
type Track={id:string;title:string;src:string;artist?:string;duration?:string;description?:string;genres?:string[]};
type Album={id:string;title:string;artist:string;cover?:string;description?:string;year?:number;category?:string;featured?:boolean;assetPackUrl?:string;youtubeUrl?:string;robloxUrl?:string;itchUrl?:string;tracks:Track[]};
type Waveform={duration:number;peaks:number[]};
const props=defineProps<{albums:Album[];waveforms:Record<string,Waveform>}>();
const query=ref('');const category=ref('All Music');const genre=ref('All Genres');
const categories=computed(()=>['All Music',...new Set(props.albums.map(album=>album.category).filter(Boolean) as string[])]);
const genres=computed(()=>['All Genres',...new Set(props.albums.flatMap(album=>album.tracks.flatMap(track=>track.genres??[])))]);
const albumGenres=(album:Album)=>[...new Set(album.tracks.flatMap(track=>track.genres??[]))];
const enriched=(album:Album)=>album.tracks.map(track=>({...track,artist:track.artist??album.artist,cover:album.cover,albumId:album.id,albumTitle:album.title}));
const filteredAlbums=computed(()=>props.albums.flatMap(album=>{
  if(category.value!=='All Music'&&album.category!==category.value)return[];
  if(genre.value!=='All Genres'&&!album.tracks.some(track=>track.genres?.includes(genre.value)))return[];
  const needle=query.value.toLocaleLowerCase();const projectMatches=!needle||[album.title,album.description,album.category].some(value=>value?.toLocaleLowerCase().includes(needle));
  const visibleTracks=projectMatches?album.tracks:album.tracks.filter(track=>[track.title,track.description,...(track.genres??[])].some(value=>value?.toLocaleLowerCase().includes(needle)));
  return visibleTracks.length?[{...album,visibleTracks,playlist:enriched(album)}]:[];
}));
const projectLinks=(album:Album)=>[
  album.assetPackUrl&&{label:'Asset Pack',url:album.assetPackUrl,icon:'/svgs/asset-pack.svg'},
  album.youtubeUrl&&{label:'YouTube',url:album.youtubeUrl,icon:'/svgs/youtube.svg'},
  album.robloxUrl&&{label:'Roblox',url:album.robloxUrl,icon:'/svgs/roblox.svg'},
  album.itchUrl&&{label:'itch.io',url:album.itchUrl,icon:'/svgs/itch.svg'},
].filter(Boolean) as Array<{label:string;url:string;icon:string}>;
</script>

<style scoped>
.catalog{display:grid;gap:2.5rem}.catalog-controls{display:grid;gap:1rem;padding:1rem;border:1px solid rgba(255,255,255,.09);border-radius:20px;background:rgba(19,21,34,.5)}.search{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:.65rem;padding:0 1rem;border:1px solid rgba(255,255,255,.16);border-radius:13px}.search:focus-within{border-color:var(--main-color-2)}.search svg{width:18px;color:rgba(255,255,255,.6)}.search input{min-width:0;padding:1rem 0;border:0;outline:0;background:transparent;color:#fff;font:inherit}.search input::placeholder{color:rgba(255,255,255,.42)}.filter-row{display:flex;align-items:center;justify-content:space-between;gap:1rem}.category-filters{display:flex;flex-wrap:wrap;gap:.5rem}.category-filters button,.genre-filter select{padding:.6rem .85rem;border:1px solid rgba(255,255,255,.16);border-radius:999px;background:transparent;color:rgba(255,255,255,.65);cursor:pointer}.category-filters button.active{border-color:var(--main-color-2);background:rgb(from var(--main-color-2) r g b/.1);color:var(--main-color-2)}.genre-filter{display:flex;align-items:center;gap:.5rem;color:rgba(255,255,255,.5);font-size:.78rem}.genre-filter select{font:inherit}.genre-filter option{background:#131522;color:#fff}.projects{display:grid;gap:0}.project{display:grid;grid-template-columns:minmax(190px,220px) minmax(0,1fr);gap:clamp(1.5rem,4vw,3rem);padding:2.5rem 0;border-bottom:1px solid rgba(255,255,255,.14)}.project:first-child{padding-top:0}.project__summary>img,.cover-placeholder{display:block;width:100%;aspect-ratio:1;object-fit:cover;border-radius:14px}.cover-placeholder{background:linear-gradient(135deg,var(--main-color-1),var(--main-color-2));opacity:.45}.eyebrow{margin:1rem 0 0;color:var(--main-color-2);font-size:.68rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase}.project__meta{display:flex;gap:.65rem;margin:.85rem 0 0;color:rgba(255,255,255,.55);font-size:.78rem}.project__meta span+span::before{content:'·';margin-right:.65rem}.project__links{display:grid;gap:.5rem;margin-top:1.2rem;padding-top:1.2rem;border-top:1px solid rgba(255,255,255,.12)}.project__links a{display:flex;align-items:center;justify-content:center;gap:.45rem;padding:.65rem;border:1px solid rgba(255,255,255,.16);border-radius:999px;color:rgba(255,255,255,.75);font-size:.75rem;font-weight:600;text-decoration:none}.project__links a:hover{border-color:var(--main-color-2);color:var(--main-color-2)}.project__links img{width:14px;height:14px}.project__content>header{padding-bottom:1.15rem;border-bottom:1px solid rgba(255,255,255,.14)}.project__content h2{margin:0;color:rgba(255,255,255,.9);font-size:clamp(1.35rem,3vw,1.8rem)}.project__content header p{max-width:760px;margin:.75rem 0 0;color:rgba(255,255,255,.52);font-size:.92rem;line-height:1.65}.empty{padding:4rem 1rem;color:rgba(255,255,255,.5);text-align:center}.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0,0,0,0)}
.catalog-controls,.project{border:1px solid rgba(255,255,255,.12);background-color:rgba(19,21,34,.78);-webkit-backdrop-filter:blur(30px);backdrop-filter:blur(30px)}
.project{margin-bottom:1.5rem;padding:clamp(1rem,3vw,2rem);border-radius:22px}
.project:first-child{padding-top:clamp(1rem,3vw,2rem)}
.project__genres{display:flex;flex-wrap:wrap;gap:.4rem;margin-top:.75rem}.project__genres span{padding:.3rem .55rem;border:1px solid rgb(from var(--main-color-2) r g b/.8);border-radius:999px;color:var(--main-color-2);font-size:.66rem;line-height:1}
.genre-filter select{-webkit-appearance:none;appearance:none;padding-right:2.2rem;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 24 24' fill='none' stroke='%23bfc1d0' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E");background-repeat:no-repeat;background-position:right .75rem center}
.project__links img{filter:brightness(0) invert(1);opacity:.75}
@media(max-width:700px){.filter-row{align-items:stretch;flex-direction:column}.genre-filter{justify-content:space-between}.project{grid-template-columns:1fr;padding:1rem}.project__summary{display:grid;grid-template-columns:110px minmax(0,1fr);column-gap:1rem;align-items:start}.project__summary>img,.cover-placeholder{grid-row:1/5}.eyebrow{margin:.2rem 0 0}.project__meta{margin:.65rem 0 0}.project__links{grid-column:1/-1;grid-template-columns:repeat(2,minmax(0,1fr))}.project__content>header{padding-top:.25rem}}
.catalog, .catalog-controls, .projects { grid-template-columns: minmax(0, 1fr); }
.category-filters, .genre-filter, .genre-filter select { min-width: 0; }
.search input { width: 100%; }
.project { overflow-wrap: anywhere; }
@media (max-width: 700px) {
  .project { grid-template-columns: minmax(0, 1fr); }
  .genre-filter select { max-width: 80%; }
}
@media (max-width: 420px) {
  .catalog-controls { padding: .75rem; border-radius: 16px; }
  .category-filters button { max-width: 100%; overflow-wrap: anywhere; }
  .project__summary { grid-template-columns: 88px minmax(0, 1fr); }
  .project__links { grid-template-columns: minmax(0, 1fr); }
}
</style>
