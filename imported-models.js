import * as T from './vendor/three.module.js';
import data from './imported-data.js';
const cache=new Map(),materials=new Map();
function floats(s,integer=false){const bin=atob(s),bytes=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);return integer?new Uint32Array(bytes.buffer):new Float32Array(bytes.buffer);}
function material(id){
 if(materials.has(id))return materials.get(id);
 const m=new T.MeshStandardMaterial({color:0xffffff,roughness:.65,metalness:.25,side:T.DoubleSide});
 if(typeof document.createElementNS==='function'){
  const loader=new T.TextureLoader();
  for(const [slot,key] of [['map','color'],['normalMap','normal'],['roughnessMap','roughness'],['metalnessMap','metalness']]){
   if(!data[id].textures[key])continue;const tex=loader.load(data[id].textures[key]);if(key==='color')tex.colorSpace=T.SRGBColorSpace;
   tex.anisotropy=4;m[slot]=tex;
  }
  m.normalScale.set(.55,.55);m.metalness=.7;
 }
 materials.set(id,m);return m;
}
function quickRaycast(raycaster,hits){
 const inverse=new T.Matrix4().copy(this.matrixWorld).invert(),ray=raycaster.ray.clone().applyMatrix4(inverse),point=new T.Vector3();
 if(!ray.intersectBox(this.geometry.boundingBox,point))return;point.applyMatrix4(this.matrixWorld);const distance=raycaster.ray.origin.distanceTo(point);
 if(distance>=raycaster.near&&distance<=raycaster.far)hits.push({distance,point,object:this});
}
const mapping={cell:'cell',connector:'connector',module:'module',battery:'pack',crate:'pack',packBody:'pack',lid:'pack'};
// Trim the returning U-bend, preserving the original plug, neck and UVs.
// The extended tail starts at this exact cut rather than at the bend's extremum.
function trimLeadTail(g,z=-.055){
 const attrs=Object.keys(g.attributes),out=Object.fromEntries(attrs.map(k=>[k,[]]));
 for(let i=0;i<g.attributes.position.count;i+=3){
  let poly=[0,1,2].map(j=>Object.fromEntries(attrs.map(k=>[k,Array.from({length:g.attributes[k].itemSize},(_,a)=>g.attributes[k].array[(i+j)*g.attributes[k].itemSize+a])])));
  const clipped=[];
  for(let j=0;j<poly.length;j++){const a=poly[j],b=poly[(j+1)%poly.length],ia=a.position[2]>=z,ib=b.position[2]>=z;if(ia)clipped.push(a);if(ia!==ib){const t=(z-a.position[2])/(b.position[2]-a.position[2]);clipped.push(Object.fromEntries(attrs.map(k=>[k,a[k].map((v,n)=>v+(b[k][n]-v)*t)])));}}
  for(let j=1;j<clipped.length-1;j++)for(const v of [clipped[0],clipped[j],clipped[j+1]])for(const k of attrs)out[k].push(...v[k]);
 }
 for(const k of attrs)g.setAttribute(k,new T.Float32BufferAttribute(out[k],g.attributes[k].itemSize));
 g.normalizeNormals();
}
export function importedProp(kind){
 const id=mapping[kind];if(!id)return null;
 if(!cache.has(kind)){
  const asset=data[id],entries=kind==='packBody'?asset.parts.body:kind==='lid'?asset.parts.lid:id==='cell'?asset.single:asset.meshes;
  const group=new T.Group();group.name=kind;group.userData.imported=true;group.userData.assetId=id;
  for(const entry of entries){
   const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(floats(entry.p),3));if(entry.n)g.setAttribute('normal',new T.BufferAttribute(floats(entry.n),3));if(entry.uv)g.setAttribute('uv',new T.BufferAttribute(floats(entry.uv),2));if(entry.i)g.setIndex(new T.BufferAttribute(floats(entry.i,true),1));
   if(id==='cell'){
    g.computeBoundingBox();const b=g.boundingBox,c=b.getCenter(new T.Vector3()),s=b.getSize(new T.Vector3());g.translate(-c.x,-b.min.y,-c.z);const k=Math.min(.21/s.x,.325/s.y,.14/s.z);g.scale(k,k,k);
   }else{
    const target=id==='pack'?[1.10,kind==='packBody'?.41/.62:kind==='lid'?.09/.38:.50,.68]:id==='module'?[1.10,.43,.68]:[.22,.15,.28];
    g.scale(target[0]/asset.size[0],target[1]/asset.size[1],target[2]/asset.size[2]);
   }
   if(id==='connector'){
    // The supplied mesh contains two disconnected props. Keep the complete
    // right-hand lead; the empty gap at x=-.01 is between the components.
    const position=g.attributes.position,keep=[];
    for(let i=0;i<position.count;i+=3)if(position.getX(i)>-.01&&position.getX(i+1)>-.01&&position.getX(i+2)>-.01)keep.push(i,i+1,i+2);
    for(const name of Object.keys(g.attributes)){const old=g.attributes[name],array=new Float32Array(keep.length*old.itemSize);keep.forEach((index,n)=>{for(let a=0;a<old.itemSize;a++)array[n*old.itemSize+a]=old.array[index*old.itemSize+a];});g.setAttribute(name,new T.BufferAttribute(array,old.itemSize));}
    g.computeBoundingBox();const b=g.boundingBox,c=b.getCenter(new T.Vector3());g.translate(-c.x,-b.min.y,-c.z);
    trimLeadTail(g);
   }
   g.computeBoundingBox();g.computeBoundingSphere();
   const mesh=new T.Mesh(g,material(id));mesh.name=entry.name;mesh.castShadow=true;mesh.receiveShadow=true;mesh.userData.sharedGeometry=true;mesh.userData.imported=true;mesh.userData.preciseRay=kind==='packBody'||kind==='lid';mesh.raycast=mesh.userData.preciseRay?T.Mesh.prototype.raycast:quickRaycast;group.add(mesh);
  }
  if(id==='connector'){
   const p=group.children[0].geometry.attributes.position,b=group.children[0].geometry.boundingBox;
   for(const [name,z,sign] of [['connector-mouth',b.max.z,1],['connector-tail',b.min.z,-1]]){
    const slice=new T.Box3();for(let i=0;i<p.count;i++)if(sign*(p.getZ(i)-z)>-.003)slice.expandByPoint(new T.Vector3(p.getX(i),p.getY(i),p.getZ(i)));
    const anchor=new T.Object3D();anchor.name=name;anchor.position.copy(slice.getCenter(new T.Vector3()));anchor.position.z=z;group.add(anchor);
   }
  }
  if(id==='cell'){
   // The supplied multi-cell scan has no internal faces between adjacent cells.
   // Close the two cut sides after extracting one cell for individual handling.
   const bounds=new T.Box3().setFromObject(group),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
   for(const side of [-1,1]){const geom=new T.BoxGeometry(.003,size.y*.95,size.z*.92),mesh=new T.Mesh(geom,new T.MeshStandardMaterial({color:0x17202a,roughness:.65,metalness:.15}));mesh.position.set(center.x+side*(size.x/2-.002),center.y,center.z);geom.computeBoundingBox();mesh.userData.sharedGeometry=true;mesh.userData.imported=true;mesh.raycast=quickRaycast;mesh.castShadow=true;group.add(mesh);}
  }
  // Normalize the actual mesh, not the original FBX's oversized transformed bounds.
  // Body and cover must share a real footprint and a zero-height support plane.
  if(id==='pack'){
   const bounds=new T.Box3().setFromObject(group),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3());
   const target=[1.10,kind==='packBody'?.41:kind==='lid'?.09:.50,.68];
   group.traverse(o=>{if(o.isMesh){o.geometry.translate(-center.x,-bounds.min.y,-center.z);o.geometry.scale(target[0]/size.x,target[1]/size.y,target[2]/size.z);o.geometry.computeBoundingBox();o.geometry.computeBoundingSphere();}});
  }
  cache.set(kind,group);
 }
 const result=cache.get(kind).clone(true);result.traverse(o=>{if(o.isMesh)o.raycast=o.userData.preciseRay?T.Mesh.prototype.raycast:quickRaycast;});return result;
}
