import * as T from '../vendor/three.module.min.js';
import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';
import {clone} from './vendor/utils/SkeletonUtils.js';
const root=new URL('./',import.meta.url);
export function assetURL(path){
 if(typeof path!=='string'||!path.startsWith('models/'))throw Error('Invalid model path');
 const u=new URL(path,root);
 if(u.origin!==root.origin||!u.href.startsWith(new URL('models/',root).href))throw Error('Model outside Beta+');
 return u.href;
}
export class ModelPipeline {
 constructor(){this.cache=new Map();this.manifest=null;this.loader=new GLTFLoader();}
 async init(){const r=await fetch(new URL('models/manifest.json',root));if(!r.ok)throw Error('Manifest '+r.status);const m=await r.json();if(m.version!==1||!m.models||Array.isArray(m.models)||typeof m.models!=='object')throw Error('Invalid manifest');this.manifest=m;return this;}
 async load(id){
 const spec=this.manifest?.models[id];if(!spec)throw Error('Unknown model '+id);
 if(!this.cache.has(id)){const task=this.loader.loadAsync(assetURL(spec.path));this.cache.set(id,task);task.catch(()=>this.cache.delete(id));}
 const gltf=await this.cache.get(id);const scene=clone(gltf.scene);scene.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});
 const bounds=new T.Box3().setFromObject(scene);if(bounds.isEmpty())throw Error('Empty model '+id);
 const size=bounds.getSize(new T.Vector3());const height=spec.height??2;if(!Number.isFinite(height)||height<=0||size.y<=0)throw Error('Invalid model height');
 const scale=height/size.y,center=bounds.getCenter(new T.Vector3());const pivot=new T.Group();scene.scale.multiplyScalar(scale);scene.position.addScaledVector(center,-scale);scene.position.y+=size.y*scale/2;pivot.add(scene);
 const mixer=new T.AnimationMixer(scene);let current=null;
 return {root:pivot,scene,mixer,clips:gltf.animations,play(name,fade=.15){const clip=T.AnimationClip.findByName(gltf.animations,name);if(!clip)return false;const next=mixer.clipAction(clip);if(next===current)return true;next.reset().play();if(current)current.crossFadeTo(next,fade,true);current=next;return true;},update(dt){mixer.update(dt);},dispose(){mixer.stopAllAction();mixer.uncacheRoot(scene);pivot.removeFromParent();}};
 }
}
export async function createModelPipeline(){return new ModelPipeline().init();}
