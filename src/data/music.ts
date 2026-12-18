import catalogData from './music.json';

export interface TrackData { id:string; title:string; src:string; artist?:string; cover?:string; duration?:string; description?:string; genre?:string; featured?:boolean; }
export interface AlbumData { id:string; title:string; artist:string; tracks:TrackData[]; cover?:string; description?:string; year?:number; category?:string; genre?:string; assetPackUrl?:string; youtubeUrl?:string; robloxUrl?:string; itchUrl?:string; }

export class MusicTrack {
  readonly id:string; readonly title:string; readonly src:string; readonly artist?:string; readonly cover?:string;
  readonly duration?:string; readonly description?:string; readonly genre?:string; readonly featured:boolean;
  constructor(data:TrackData) {
    this.id=data.id; this.title=data.title; this.src=data.src; this.artist=data.artist; this.cover=data.cover;
    this.duration=data.duration; this.description=data.description; this.genre=data.genre; this.featured=data.featured??false;
    if(!this.id||!this.title||!this.src) throw new Error('Every music track requires an id, title, and src.');
  }
  toJSON():TrackData { return {id:this.id,title:this.title,src:this.src,featured:this.featured,...(this.artist&&{artist:this.artist}),...(this.cover&&{cover:this.cover}),...(this.duration&&{duration:this.duration}),...(this.description&&{description:this.description}),...(this.genre&&{genre:this.genre})}; }
}

export class MusicAlbum {
  readonly id:string; readonly title:string; readonly artist:string; readonly tracks:readonly MusicTrack[];
  readonly cover?:string; readonly description?:string; readonly year?:number; readonly category?:string; readonly genre?:string;
  readonly assetPackUrl?:string; readonly youtubeUrl?:string; readonly robloxUrl?:string; readonly itchUrl?:string;
  constructor(data:Omit<AlbumData,'tracks'>&{tracks:Array<MusicTrack|TrackData>}) {
    this.id=data.id;this.title=data.title;this.artist=data.artist;this.cover=data.cover;this.description=data.description;this.year=data.year;
    this.category=data.category;this.genre=data.genre;this.assetPackUrl=data.assetPackUrl;this.youtubeUrl=data.youtubeUrl;this.robloxUrl=data.robloxUrl;this.itchUrl=data.itchUrl;
    this.tracks=Object.freeze(data.tracks.map(track=>track instanceof MusicTrack?track:new MusicTrack(track)));
    if(!this.id||!this.title||!this.artist) throw new Error('Every music album requires an id, title, and artist.');
    if(!this.tracks.length) throw new Error(`The album "${this.title}" must contain at least one track.`);
  }
  get firstTrack(){return this.tracks[0];}
  get featured(){return this.tracks.some(track=>track.featured);}
  toJSON():AlbumData { return {id:this.id,title:this.title,artist:this.artist,tracks:this.tracks.map(track=>track.toJSON()),...(this.cover&&{cover:this.cover}),...(this.description&&{description:this.description}),...(this.year&&{year:this.year}),...(this.category&&{category:this.category}),...(this.genre&&{genre:this.genre}),...(this.assetPackUrl&&{assetPackUrl:this.assetPackUrl}),...(this.youtubeUrl&&{youtubeUrl:this.youtubeUrl}),...(this.robloxUrl&&{robloxUrl:this.robloxUrl}),...(this.itchUrl&&{itchUrl:this.itchUrl})}; }
}

export class MusicCatalog {
  readonly albums:readonly MusicAlbum[];
  constructor(albums:Array<MusicAlbum|AlbumData>){this.albums=Object.freeze(albums.map(album=>album instanceof MusicAlbum?album:new MusicAlbum(album)));const albumIds=new Set<string>();const trackIds=new Set<string>();for(const album of this.albums){if(albumIds.has(album.id))throw new Error(`Duplicate album id: ${album.id}`);albumIds.add(album.id);for(const track of album.tracks){if(trackIds.has(track.id))throw new Error(`Duplicate track id: ${track.id}`);trackIds.add(track.id);}}}
  getAlbum(id:string){return this.albums.find(album=>album.id===id);}
  getTrack(id:string){return this.albums.flatMap(album=>album.tracks).find(track=>track.id===id);}
  toJSON():AlbumData[]{return this.albums.map(album=>album.toJSON());}
}
export abstract class MusicRepository{abstract loadCatalog():Promise<MusicCatalog>;}
export class LocalMusicRepository extends MusicRepository{constructor(private readonly catalog:MusicCatalog){super();}async loadCatalog(){return this.catalog;}}
export class ApiMusicRepository extends MusicRepository{constructor(private readonly endpoint:string){super();}async loadCatalog(){const response=await fetch(this.endpoint);if(!response.ok)throw new Error(`Could not load music catalog (${response.status}).`);return new MusicCatalog(await response.json() as AlbumData[]);}}
export const musicCatalog=new MusicCatalog(catalogData as AlbumData[]);
export const localMusicRepository=new LocalMusicRepository(musicCatalog);
