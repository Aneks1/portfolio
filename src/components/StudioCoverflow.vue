<template>
  <section class="studio" id="studio" aria-labelledby="studio-title" @keydown.left.prevent="step(-1)" @keydown.right.prevent="step(1)">
    <header>
      <h2 id="studio-title">My Studio</h2>
      <p>The tools behind my sound.</p>
    </header>
    <div class="stage">
    <div class="coverflow">
      <article v-for="(item, index) in items" :key="index" class="gear" :data-position="position(index)" :aria-hidden="index !== active ? 'true' : undefined">
        <img :src="item.image || '/studio/placeholder.svg'" alt="" width="480" height="320" loading="lazy" />
        <p class="brand">{{ item.brand }}</p>
        <h3>{{ item.model }}</h3>
        <div class="details" :aria-hidden="index !== active ? 'true' : undefined">
        <div class="details-inner">
        <p class="category">{{ item.category }}</p>
        <p v-if="item.description" class="description">{{ item.description }}</p>
        <a v-if="productUrl(item.url)" :href="productUrl(item.url)" :tabindex="index === active ? undefined : -1" target="_blank" rel="noopener noreferrer">View Product <span aria-hidden="true">↗</span></a>
        </div>
        </div>
      </article>
    </div>
    <button v-if="items.length > 1" type="button" class="arrow previous" aria-label="Previous product" @click="step(-1)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" /></svg>
    </button>
    <button v-if="items.length > 1" type="button" class="arrow next" aria-label="Next product" @click="step(1)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m10 6 6 6-6 6" /></svg>
    </button>
    </div>
    <div v-if="items.length > 1" class="controls" aria-label="Studio carousel controls">
      <button v-for="(item, index) in items" :key="index" type="button" class="dot" :aria-current="index === active ? 'true' : undefined" :aria-label="'Show ' + item.model" @click="active = index"></button>
    </div>
    <p class="sr-only" role="status">{{ active + 1 }} of {{ items.length }}: {{ items[active]?.model }}</p>
  </section>
</template>

<script setup lang="ts">
import { ref } from 'vue';

type Gear = { brand: string; model: string; category: string; description?: string; image?: string; url?: string };
const props = defineProps<{ items: Gear[] }>();
const active = ref(0);
function step(offset: number) {
  const count = props.items.length;
  if (count > 1) active.value = (active.value + offset + count) % count;
}
function position(index: number) {
  const count = props.items.length;
  if (index === active.value) return 'center';
  if (index === (active.value + 1) % count) return 'right';
  if (index === (active.value - 1 + count) % count) return 'left';
  return 'hidden';
}
function productUrl(value?: string) {
  if (!value) return;
  try {
    const url = new URL(value);
    if (url.protocol === 'https:' || url.protocol === 'http:') return url.href;
  } catch { /* An incomplete CMS URL is not a product link. */ }
}
</script>

<style scoped>
.studio { padding-block: clamp(3rem, 7vw, 5rem); }
header { text-align: center; margin-bottom: 2rem; }
h2 { margin: 0; font-size: clamp(2rem, 5vw, 3rem); }
header p, .brand, .description { color: #ffffffa0; }
.coverflow { display: grid; justify-items: center; align-items: center; perspective: 950px; overflow: clip; padding: .25rem; }
.gear {
  grid-area: 1 / 1;
  width: min(100%, 23rem);
  min-width: 0;
  padding: .85rem;
  padding-bottom: 1.1rem;
  border: 1px solid #ffffff24;
  border-radius: 18px;
  background: rgb(19 21 34 / .96);
  overflow-wrap: anywhere;
  transition: transform .45s ease, opacity .35s ease, border-color .35s ease;
}
.gear[data-position='center'] {
  z-index: 2;
  border: 2px solid transparent;
  padding: calc(.85rem - 1px);
  padding-bottom: calc(1.1rem - 1px);
  background: linear-gradient(#131522, #131522) padding-box,
    linear-gradient(135deg, var(--main-color-1), var(--main-color-2)) border-box;
}
.details {
  display: grid;
  grid-template-rows: 0fr;
  opacity: 0;
  transition: grid-template-rows .45s ease, opacity .3s ease;
}
.details-inner { min-height: 0; overflow: hidden; }
.gear[data-position='center'] .details { grid-template-rows: 1fr; opacity: 1; }
.gear[data-position='left'] { transform: translateX(-83%) rotateY(27deg) scale(.68); }
.gear[data-position='right'] { transform: translateX(83%) rotateY(-27deg) scale(.68); }
.gear:not([data-position='center']) { opacity: .64; pointer-events: none; }
.gear[data-position='hidden'] { opacity: 0; visibility: hidden; transform: scale(.58); }
.gear img { display: block; width: 100%; height: auto; aspect-ratio: 4 / 3; object-fit: contain; background: #0f1019; border-radius: 10px; }
.gear h3 { margin: .35rem 0; }
.brand { margin: .75rem 0 0; font-size: .85rem; }
.category { margin: 0; color: var(--main-color-2); font-size: .75rem; }
.description { line-height: 1.55; font-size: .9rem; }
.gear a { display: inline-block; margin-top: .5rem; color: var(--main-color-2); text-underline-offset: .2em; }
.controls { display: flex; flex-wrap: wrap; align-items: center; justify-content: center; gap: .25rem; margin-top: 1rem; }
.controls button { display: grid; place-items: center; min-width: 28px; min-height: 40px; padding: 0; border: 0; background: transparent; color: inherit; cursor: pointer; }
.stage { position: relative; padding-inline: clamp(2rem, 5vw, 3rem); }
.arrow {
  position: absolute;
  top: 50%;
  z-index: 3;
  translate: 0 -50%;
  display: grid;
  place-items: center;
  width: clamp(32px, 5vw, 42px);
  aspect-ratio: 1;
  padding: 0;
  border: 1px solid #ffffff30;
  border-radius: 50%;
  background: #131522;
  color: inherit;
  font-size: 1.45rem;
  cursor: pointer;
}
.arrow:hover { border-color: var(--main-color-2); color: var(--main-color-2); }
.arrow svg { display: block; width: 1.1rem; height: 1.1rem; fill: none; stroke: currentColor; stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; }
.previous { left: 0; }
.next { right: 0; }
.dot::after { content: ''; width: .45rem; height: .45rem; border-radius: 999px; background: #ffffff50; }
.dot[aria-current]::after { width: 1.25rem; background: var(--main-color-2); }
:focus-visible { outline: 2px solid var(--main-color-2); outline-offset: 2px; }
.sr-only { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }
@media (max-width: 640px) {
  .coverflow { perspective: none; }
  .gear { width: min(100%, 20rem); }
  .gear:not([data-position='center']) { opacity: 0; }
  .gear[data-position='left'] { transform: translateX(-110%); }
  .gear[data-position='right'] { transform: translateX(110%); }
  .gear[data-position='hidden'] { transform: none; }
}
@media (prefers-reduced-motion: reduce) { .gear, .details { transition: none; } }
</style>
