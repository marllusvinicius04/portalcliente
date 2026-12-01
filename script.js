// Cole aqui a URL /exec da implantação do Apps Script.
const APPS_SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbzE9pB_3Y7AaqeWFO9p2T0v_rBxrTJsd2SEKOK3pk0jn73Rgr5NlHzK2thNR3TwGryQwA/exec';
async function requestMAX(url, request) {
  if (!/^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/.test(url)) {
    throw new Error('Configure no JavaScript a URL /exec do Apps Script.');
  }
  let response;
  try {
    response = await fetch(url, {
      method:'POST', headers:{'Content-Type':'text/plain;charset=UTF-8'},
      body:JSON.stringify(request), credentials:'omit', redirect:'follow'
    });
  } catch {
    throw new Error('Falha na conexão. Confira a URL e o acesso público da implantação.');
  }
  if (!response.ok) throw new Error('A implantação respondeu com erro '+response.status+'.');
  try { return await response.json(); }
  catch { throw new Error('A implantação deve responder JSON. Confira a versão do Apps Script.'); }
}

;


const $ = id => document.getElementById(id);
const clone = value => JSON.parse(JSON.stringify(value));
const node = (tag,text,className) => {
  const element = document.createElement(tag);
  if (text != null) element.textContent = text;
  if (className) element.className = className;
  return element;
};
const button = (label,action,className) => {
  const el = node('button',label,className); el.type = 'button'; el.onclick = action; return el;
};
const msg = (id,text,loading=false) => {
  $(id).textContent = text; $(id).classList.toggle('busy',loading);
};
const date = iso => iso ? new Date(iso).toLocaleString('pt-BR') : '';
const safeName = value => value.replace(/[\\/:*?"<>|\x00-\x1f]/g,'_').replace(/[. ]+$/,'') || 'arquivo';
const format = height => height === 1920 ? 'Stories · 1080 × 1920' : 'Feed · 1080 × 1350';
const uid = () => crypto.randomUUID ? crypto.randomUUID() : Array.from(crypto.getRandomValues(new Uint32Array(4)),n=>n.toString(16)).join('-');
const storage = (key,value) => {
  try {
    if (value === undefined) return localStorage.getItem(key) || '';
    if (value) localStorage.setItem(key,value); else localStorage.removeItem(key);
    return true;
  } catch { return value === undefined ? '' : false; }
};
function endpoint(value) {
  try {
    const url = new URL(value);
    return url.origin === 'https://script.google.com' && /^\/macros\/s\/[\w-]+\/exec$/.test(url.pathname) && !url.search && !url.hash;
  } catch { return false; }
}
let apiURL = '', accessKey = '', session = null;
async function api(action,fields={}) {
  const request = JSON.parse(JSON.stringify({action,key:accessKey,...fields}));
  const body = await requestMAX(apiURL,request);
  if (!body.ok) throw Object.assign(new Error(body.error || 'Operação recusada.'),{code:body.code});
  return body.data;
}
function asBlob(file) {
  const text = atob(file.base64), bytes = new Uint8Array(text.length);
  for (let i=0;i<text.length;i++) bytes[i]=text.charCodeAt(i);
  return new Blob([bytes],{type:file.type});
}
function data64(file) {
  if (file.size > 12*1024*1024) return Promise.reject(new Error('Use arquivos de até 12 MB.'));
  return new Promise((resolve,reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo.'));
    reader.readAsDataURL(file);
  });
}
function download(blob,name) {
  const url = URL.createObjectURL(blob), a = node('a');
  a.href=url; a.download=safeName(name); document.body.append(a); a.click(); a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),60000);
}
async function copyText(value) {
  try { await navigator.clipboard.writeText(value); }
  catch {
    const control = node('textarea'); control.value=value; document.body.append(control); control.select();
    const copied = document.execCommand('copy'); control.remove();
    if (!copied) throw new Error('Não foi possível copiar. Selecione o texto manualmente.');
  }
}
function setupLogin(role,enter,exit) {
  const prefix = 'max-portal:'+role+':', urlBox = $('url'), keyBox = $('key');
  urlBox.value = APPS_SCRIPT_URL || storage(prefix+'url');
  $('urlField').hidden=!!APPS_SCRIPT_URL;
  const keyName = url => prefix+'key:'+url;
  let busy = false;
  async function connect(key,remember,restoring=false) {
    if (busy) return;
    apiURL=(APPS_SCRIPT_URL || urlBox.value).trim(); accessKey=key;
    if (!endpoint(apiURL) || !accessKey) { msg('loginStatus','Informe a URL /exec e a chave de acesso.'); return; }
    busy=true; $('enter').disabled=true; keyBox.disabled=true; urlBox.disabled=true;
    msg('loginStatus',restoring?'Restaurando acesso…':'Conectando…',true);
    try {
      const result=await api('session');
      if (result.role !== role) throw Object.assign(new Error(role === 'admin'?'Use a chave administrativa no editor.':'Use a chave da sua empresa no portal.'),{code:'AUTH'});
      session=result;
      await enter();
      storage(prefix+'url',apiURL);
      const stored=storage(keyName(apiURL),remember?accessKey:'');
      $('login').hidden=true; $('app').hidden=false; $('logout').hidden=false; keyBox.value='';
      msg('loginStatus','');
      if (remember && !stored) msg('appStatus','O navegador impediu salvar o acesso.');
    } catch (error) {
      if (restoring && error.code === 'AUTH') { storage(keyName(apiURL),''); $('remember').checked=true; }
      else if (restoring) keyBox.value=key;
      session=null; accessKey=''; msg('loginStatus',error.message);
    } finally { busy=false; $('enter').disabled=false; keyBox.disabled=false; urlBox.disabled=false; }
  }
  $('loginForm').onsubmit=event=>{event.preventDefault();connect(keyBox.value,$('remember').checked);};
  $('logout').onclick=async()=>{
    if (exit && await exit() === false) return;
    storage(keyName(apiURL),''); session=null; accessKey='';
    $('remember').checked=true; $('app').hidden=true; $('logout').hidden=true; $('login').hidden=false; keyBox.focus();
  };
  const saved=storage(keyName(urlBox.value.trim()));
  if (saved) { $('remember').checked=true; connect(saved,true,true); }
}


const images = new Map(), duotoneCache = new Map();
function fontFor(item,brand) { return item.fontRole ? (brand[item.fontRole] || item.font) : item.font; }
function fontSpec(item,brand) { return [item.italic?'italic':'normal',item.bold?'700':'400',item.size+'px','"'+fontFor(item,brand)+'", sans-serif'].join(' '); }
function layerAsset(item,brand) { return item.slot==='logo' ? brand.logo : item.asset; }
function wrappedLines(painter,text,maxWidth) {
  const lines=[];
  for(const paragraph of text.split('\n')){
    let line='';
    for(const word of paragraph.split(/\s+/)){
      const combined=line?line+' '+word:word;
      if(line && painter.measureText(combined).width>maxWidth){lines.push(line);line=word;}
      else line=combined;
    }
    lines.push(line);
  }
  return lines;
}
function polygon(painter,points) {
  painter.beginPath();points.forEach(([x,y],index)=>index?painter.lineTo(x,y):painter.moveTo(x,y));painter.closePath();
}
const hexRGB=color=>[1,3,5].map(index=>parseInt(color.slice(index,index+2),16));
function withDuotone(bitmap,asset,effect,max) {
  if(!effect?.enabled)return bitmap;
  const scale=Math.min(1,max/Math.max(bitmap.width,bitmap.height));
  const width=Math.max(1,Math.round(bitmap.width*scale)),height=Math.max(1,Math.round(bitmap.height*scale));
  const key=[asset,width,height,effect.dark,effect.light,effect.amount].join(':');
  if(duotoneCache.has(key))return duotoneCache.get(key);
  const work=node('canvas');work.width=width;work.height=height;
  const painter=work.getContext('2d',{willReadFrequently:true});
  painter.drawImage(bitmap,0,0,width,height);
  const pixels=painter.getImageData(0,0,width,height);
  const a=hexRGB(effect.dark),b=hexRGB(effect.light),amount=effect.amount/100;
  for(let i=0;i<pixels.data.length;i+=4){
    const l=(pixels.data[i]*.2126+pixels.data[i+1]*.7152+pixels.data[i+2]*.0722)/255;
    for(let c=0;c<3;c++)pixels.data[i+c]=pixels.data[i+c]*(1-amount)+(a[c]+(b[c]-a[c])*l)*amount;
  }
  painter.putImageData(pixels,0,0);
  if(duotoneCache.size>=8)duotoneCache.delete(duotoneCache.keys().next().value);
  duotoneCache.set(key,work);
  return work;
}
function drawLayer(painter,item,preview,brand,pixelScale=1) {
  const {w,h}=item;
  painter.save();painter.translate(item.x+w/2,item.y+h/2);painter.rotate(item.rotation*Math.PI/180);painter.scale(item.flipX?-1:1,item.flipY?-1:1);painter.translate(-w/2,-h/2);
  painter.globalAlpha=item.opacity/100;painter.fillStyle=item.color;
  if(item.shadow?.enabled){
    painter.shadowColor=item.shadow.color;painter.shadowBlur=item.shadow.blur*pixelScale;
    painter.shadowOffsetX=item.shadow.x*pixelScale;painter.shadowOffsetY=item.shadow.y*pixelScale;
  }
  if(item.type==='text'){
    painter.beginPath();painter.rect(0,0,w,h);painter.clip();
    painter.font=fontSpec(item,brand);painter.textAlign=item.align;painter.textBaseline='top';
    if('letterSpacing' in painter)painter.letterSpacing=item.letterSpacing+'px';
    const x=item.align==='center'?w/2:item.align==='right'?w:0;
    wrappedLines(painter,item.text,w).forEach((line,i)=>painter.fillText(line,x,i*item.size*item.lineHeight,w));
  }else if(item.type==='image'){
    const asset=layerAsset(item,brand);
    if (!asset && item.slot === 'logo') { painter.restore(); return; }
    const bitmap=images.get(asset)?.bitmap;
    const frame=imageFramePath(w,h,item.frame);
    if(bitmap){
      const scale=item.fit==='contain'?Math.min(w/bitmap.width,h/bitmap.height):Math.max(w/bitmap.width,h/bitmap.height);
      const iw=bitmap.width*scale,ih=bitmap.height*scale;
      const effect=item.duotone;
      const source=withDuotone(bitmap,asset,effect,Math.min(4608,Math.max(256,iw*pixelScale,ih*pixelScale)));
      if(item.blur)painter.filter='blur('+item.blur*pixelScale+'px)';
      if(item.shadow?.enabled){
        painter.fillStyle=item.shadow.color;painter.fill(frame);painter.shadowColor='transparent';
      }
      painter.clip(frame);painter.drawImage(source,(w-iw)*(item.cropX ?? .5),(h-ih)*(item.cropY ?? .5),iw,ih);
    }else if(item.samplePhoto){
      painter.clip(frame);
      const gradient=painter.createLinearGradient(0,0,w,h);gradient.addColorStop(0,'#f8baca');gradient.addColorStop(1,'#a43a62');painter.fillStyle=gradient;painter.fillRect(0,0,w,h);
      painter.fillStyle='#ffffff55';polygon(painter,[[0,h],[w*.33,h*.38],[w*.55,h*.75],[w*.77,h*.28],[w,h]]);painter.fill();
    }else if(preview){
      painter.clip(frame);
      painter.fillStyle='#d8e0e4';painter.fillRect(0,0,w,h);painter.fillStyle='#304656';
      painter.font='26px sans-serif';painter.textAlign='center';painter.textBaseline='middle';
      painter.fillText(images.get(asset)?.error?'Imagem indisponível':asset?'Carregando…':item.label || 'Espaço para imagem',w/2,h/2,w*.9);
    }
  }else{
    painter.beginPath();
    if(item.type==='ellipse')painter.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2);
    else if(item.type==='round'&&painter.roundRect)painter.roundRect(0,0,w,h,Math.min(48,w/3,h/3));
    else if(item.type==='ring'){
      painter.ellipse(w/2,h/2,w/2,h/2,0,0,Math.PI*2);
      painter.moveTo(w*.83,h/2);painter.ellipse(w/2,h/2,w*.33,h*.33,0,0,Math.PI*2,true);
    }
    else if(item.type==='diamond')polygon(painter,[[w/2,0],[w,h/2],[w/2,h],[0,h/2]]);
    else if(['glow','softShadow'].includes(item.type)){
      painter.save();painter.scale(w/2,h/2);
      const glow=painter.createRadialGradient(1,1,0,1,1,1);
      const [r,g,b]=hexRGB(item.color);
      glow.addColorStop(0,'rgba('+[r,g,b,1].join(',')+')');
      glow.addColorStop(.42,'rgba('+[r,g,b,.58].join(',')+')');
      glow.addColorStop(1,'rgba('+[r,g,b,0].join(',')+')');
      painter.fillStyle=glow;painter.fillRect(0,0,2,2);painter.restore();painter.restore();return;
    }
    else if(item.type==='triangle')polygon(painter,[[w/2,0],[w,h],[0,h]]);
    else if(item.type==='arrow')polygon(painter,[[0,h*.3],[w*.65,h*.3],[w*.65,0],[w,h/2],[w*.65,h],[w*.65,h*.7],[0,h*.7]]);
    else if(['star','hex','burst'].includes(item.type)){
      const n=item.type==='star'?10:item.type==='burst'?24:6;
      polygon(painter,Array.from({length:n},(_,i)=>{
        const angle=i*2*Math.PI/n-Math.PI/2, r=i%2 ? (n===10?.43:n===24?.78:1):1;
        return [w/2*(1+r*Math.cos(angle)),h/2*(1+r*Math.sin(angle))];
      }));
    }else{
      if(item.type==='gradient'){
        const gradient=painter.createLinearGradient(0,0,w,h);gradient.addColorStop(0,item.color);gradient.addColorStop(1,item.color2);
        painter.fillStyle=gradient;
      }
      painter.rect(0,0,w,h);
    }
    painter.fill();
  }
  painter.restore();
}
function renderArt(painter,preview,composition,brand,pixelScale=1) {
  painter.clearRect(0,0,composition.width,composition.height);
  painter.fillStyle=composition.background;
  painter.fillRect(0,0,composition.width,composition.height);
  for(const item of composition.layers)if(!item.hidden)drawLayer(painter,item,preview,brand,pixelScale);
}
const checksumTable = Uint32Array.from({length:256},(_,index) => {
  let crc = index;
  for (let bit=0;bit<8;bit++) crc = crc&1 ? 0xedb88320 ^ (crc>>>1) : crc>>>1;
  return crc;
});

async function crc32(blob) {
  const reader = blob.stream().getReader();
  let crc = 0xffffffff;
  while (true) {
    const {done,value} = await reader.read();
    if (done) return (crc ^ 0xffffffff) >>> 0;
    for (const byte of value) crc = checksumTable[(crc^byte)&255] ^ (crc>>>8);
  }
}

function zipHeader(size,values) {
  const bytes = new Uint8Array(size), view = new DataView(bytes.buffer);
  for (const [offset,value,width] of values) {
    if (width === 4) view.setUint32(offset,value,true);
    else view.setUint16(offset,value,true);
  }
  return bytes;
}

class ZipArchive {
  constructor() {
    this.files = []; this.directory = []; this.offset = 0; this.directorySize = 0; this.count = 0;
    const now = new Date();
    this.date = ((now.getFullYear()-1980)<<9)|((now.getMonth()+1)<<5)|now.getDate();
    this.time = (now.getHours()<<11)|(now.getMinutes()<<5)|(now.getSeconds()>>1);
  }
  async add(filename,blob) {
    const name = new TextEncoder().encode(filename), size = blob.size;
    const next = this.offset+30+name.length+size;
    const directorySize = this.directorySize+46+name.length;
    if (this.count >= 65534 || next+directorySize+22 >= 0xffffffff) {
      throw new Error('O ZIP excede o limite de 4 GB ou de arquivos. Divida o lote.');
    }
    const crc = await crc32(blob);
    // Images are already encoded, so archive entries use the ZIP store method.
    const local = zipHeader(30,[[0,0x04034b50,4],[4,20],[6,0x800],[10,this.time],[12,this.date],[14,crc,4],[18,size,4],[22,size,4],[26,name.length]]);
    const central = zipHeader(46,[[0,0x02014b50,4],[4,20],[6,20],[8,0x800],[12,this.time],[14,this.date],[16,crc,4],[20,size,4],[24,size,4],[28,name.length],[42,this.offset,4]]);
    this.files.push(local,name,blob);
    this.directory.push(central,name);
    this.offset = next; this.directorySize = directorySize; this.count++;
  }
  finish() {
    const tail = zipHeader(22,[[0,0x06054b50,4],[8,this.count],[10,this.count],[12,this.directorySize,4],[16,this.offset,4]]);
    return new Blob([...this.files,...this.directory,tail],{type:'application/zip'});
  }
}

let items=[], mode='design', folderId='', epoch=0, previewId=0;
const cache=new Map();
const modes={design:'Conteúdos',image:'Imagens',document:'Documentos'};
const root=$('portalItems');
const assetKey=item=>item.id+':'+(item.version || 0);
function clearCache(){
  epoch++;
  for(const job of cache.values())job.then(({url})=>URL.revokeObjectURL(url),()=>{});
  cache.clear();
}
function getFile(item){
  const id=assetKey(item);
  if(!cache.has(id)){
    const job=api('download',{id:item.id,version:item.version}).then(record=>{
      const blob=asBlob(record);
      return {url:URL.createObjectURL(blob),blob,name:record.name};
    }).catch(error=>{if(cache.get(id)===job)cache.delete(id);throw error;});
    cache.set(id,job);
  }
  return cache.get(id);
}
const imageQueue=[];
let loadingImages=0;
function queuePreview(item,image,loading){
  const job={item,image,loading,epoch};
  imageQueue.push(job);
  drainPreviews();
}
function drainPreviews(){
  while(loadingImages<3 && imageQueue.length){
    const job=imageQueue.shift();
    if(!job.image.isConnected || job.epoch!==epoch)continue;
    loadingImages++;
    (async()=>{
      try{
        const result=await getFile(job.item);
        if(!job.image.isConnected || job.epoch!==epoch)return;
        job.image.src=result.url;
        await job.image.decode();
        if(job.epoch!==epoch || !job.image.isConnected)return;
        job.loading.hidden=true;
        job.image.hidden=false;
      }catch{
        if(job.epoch===epoch && job.image.isConnected)job.loading.textContent='Prévia indisponível. Atualize para tentar novamente.';
      }finally{loadingImages--;drainPreviews();}
    })();
  }
}
function status(item){
  if(item.kind!=='publication')return item.type;
  return item.approved?'Aprovada':'Aguardando aprovação';
}
function render(){
  imageQueue.length=0;
  const previews=[];
  for(const control of document.querySelectorAll('[data-mode]'))control.classList.toggle('active',control.dataset.mode===mode);
  root.replaceChildren();
  const grid=node('div',null,folderId?'grid material-grid':'grid');
  if(!folderId){
    const folders=items.filter(item=>item.kind==='folder'&&item.mode===mode);
    for(const folder of folders){
      const card=node('article',null,'card stack');
      const count=items.filter(item=>item.parent===folder.id).length;
      card.append(node('h3',folder.name),node('small',count+' '+(count===1?'item':'itens')),button('Abrir pasta',()=>{folderId=folder.id;render();}));
      grid.append(card);
    }
    root.append(node('h2',modes[mode],'title'));
    if(!folders.length)root.append(node('p','Nenhuma pasta disponível nesta seção.','muted'));
  }else{
    const folder=items.find(item=>item.id===folderId);
    const heading=node('div',null,'title row');
    heading.append(button('← Pastas',()=>{folderId='';render();}),node('h2',folder?.name||modes[mode]));root.append(heading);
    const visible=items.filter(item=>item.parent===folderId);
    for(const item of visible)grid.append(materialCard(item,previews));
    if(!visible.length)root.append(node('p',mode==='design'?'As artes aparecem aqui quando a MAX publicar.':'Nenhum arquivo nesta pasta.','muted'));
  }
  root.append(grid);
  for(const entry of previews)queuePreview(...entry);
}
function materialCard(item,previews){
  const panel=node('article',null,'card stack material-card'),isImage=item.type.startsWith('image/');
  if(isImage){
    const layout=item.kind==='publication'?(item.height===1920?' story':' feed'):'';
    const preview=button('',()=>openPreview(item),'material-preview'+layout);
    preview.setAttribute('aria-label','Ampliar '+item.name);
    const image=node('img');image.alt=item.name;image.hidden=true;
    const loading=node('span','Carregando prévia…','status');
    preview.append(image,loading);previews.push([item,image,loading]);
    panel.append(preview);
  }
  panel.append(node('h3',item.name),node('small',item.kind==='publication'?format(item.height)+' · Versão '+item.version:item.type),
    node('span',status(item),'badge'+(item.approved?' approved':'')));
  if(item.caption){
    const caption=node('section',null,'material-caption stack');
    caption.append(node('h3','Legenda'),node('p',companyCaption(item.caption),'caption'),
      button('Copiar legenda',async()=>{
        try{await copyText(companyCaption(item.caption));msg('appStatus','Legenda copiada.');}
        catch(error){msg('appStatus',error.message);}
      },'mini'));
    panel.append(caption);
  }
  if(item.approved)panel.append(node('small',date(item.approved)));
  const controls=node('div',null,'row');
  controls.append(button('Baixar',()=>saveFile(item,'appStatus')));
  if(item.kind==='publication')controls.append(button('Ver e aprovar',()=>openPreview(item),'primary'));
  else if(isImage)controls.append(button('Ampliar',()=>openPreview(item)));
  panel.append(controls);
  return panel;
}
async function saveFile(item,target){
  msg(target,'Preparando o arquivo…',true);
  try{const record=await getFile(item);download(record.blob,record.name);msg(target,'Download iniciado.');}
  catch(error){msg(target,error.message);}
}
async function loadMaterials(){
  const result=await api('list');
  clearCache();items=result;
  if(folderId&&!items.some(item=>item.id===folderId))folderId='';
  $('companyName').textContent=session.company.name;render();
}
async function openPreview(item){
  const revision=++previewId;
  $('previewName').textContent=item.name;
  $('large').hidden=true;$('large').removeAttribute('src');$('large').alt=item.name;
  $('previewCaption').hidden=!item.caption;$('previewCaption').textContent=companyCaption(item.caption);
  $('previewActions').replaceChildren(button('Baixar original publicado',()=>saveFile(item,'previewStatus')));
  if(item.caption)$('previewActions').append(button('Copiar legenda',async()=>{try{await copyText(companyCaption(item.caption));msg('previewStatus','Legenda copiada.');}catch(error){msg('previewStatus',error.message);}}));
  const approve=item.kind==='publication'&&!item.approved?button('Aprovar esta versão',()=>approveVersion(item,revision),'primary'):null;
  if(approve){approve.disabled=true;$('previewActions').append(approve);}
  if(!$('previewDialog').open)$('previewDialog').showModal();
  msg('previewStatus','Carregando prévia…',true);
  try{
    const image=await getFile(item);
    if(revision!==previewId)return;
    $('large').src=image.url;$('large').hidden=false;
    if(approve)approve.disabled=false;
    msg('previewStatus',item.approved?'Aprovada por '+item.approvedBy+' · '+date(item.approved):'');
  }catch(error){if(revision===previewId)msg('previewStatus',error.message);}
}
async function approveVersion(item,revision){
  if(!confirm('Aprovar “'+item.name+'”, versão '+item.version+'?'))return;
  const button=$('previewActions').lastElementChild;button.disabled=true;
  msg('previewStatus','Registrando aprovação…',true);
  try{
    const approved=await api('approve',{id:item.id,version:item.version});
    items=items.map(record=>record.id===approved.id?approved:record);render();
    if(revision===previewId)await openPreview(approved);
  }catch(error){
    if(revision===previewId){button.disabled=false;msg('previewStatus',error.message);}
  }
}
for(const button of document.querySelectorAll('[data-mode]'))button.onclick=()=>{
  mode=button.dataset.mode;folderId='';render();
};
$('previewClose').onclick=()=>$('previewDialog').close();
$('previewDialog').addEventListener('close',()=>{previewId++;});
const state = {album:null,photos:[],next:null,selected:new Set(),catalog:null,kit:null,editor:null};
const photoMap = () => new Map(state.photos.map(photo => [photo.id,photo]));
const file = (album,id) => api('portal:photo',{album,id}).then(asBlob);
const setBusy = (control,value) => { control.disabled=value; };
const label = (text,field) => {
  const el=node('label',text,'field');el.append(field);return el;
};
function openDialog(dialog) {
  if (!dialog.open) dialog.showModal();
}
async function run(control,status,work) {
  if(control?.disabled)return;
  if(control)setBusy(control,true);
  const overlay=control?.id!=='suggestModels' && !control?.closest('dialog') && !document.querySelector('dialog[open]');
  if(overlay)$('portalWait').hidden=false;
  msg(status,'Carregando…',true);
  try { await work(); msg(status,''); }
  catch(error){msg(status,error.message);}
  finally{if(overlay)$('portalWait').hidden=true;if(control?.id==='suggestModels')renderSelection();else if(control)setBusy(control,false);}
}
async function load() {
  [state.catalog]=await Promise.all([api('portal:catalog'),loadMaterials()]);
  $('materials').hidden=!items.some(item=>item.kind==='folder');
  state.kit=state.catalog.kit;
  $('companyName').textContent=session.company.name;
  showAlbums();
}
const albumPages=new Map();
function firstPage(album){
  const key=album.id+':'+album.updated;
  if(!albumPages.has(key))albumPages.set(key,api('portal:album',{album:album.id,offset:0}).catch(error=>{albumPages.delete(key);throw error;}));
  return albumPages.get(key);
}
async function loadCovers(entries){
  for(const [album,cover] of entries){
    if(!cover.isConnected)continue;
    try{
      const {photos}=await firstPage(album);
      if(photos[0] && cover.isConnected){
        const image=node('img');image.alt='';image.src=photos[0].thumb;cover.replaceChildren(image);
      }else cover.textContent='Sem fotos';
    }catch{cover.textContent='Capa indisponível';}
  }
}
function showAlbums() {
  state.album=null;state.selected.clear();state.photos=[];state.next=null;
  $('storeView').hidden=true;navActive('navAlbums');msg('appStatus','');msg('albumStatus','');
  $('materialsView').hidden=true;
  $('albumsView').hidden=false;$('albumView').hidden=true;
  const covers=[];
  $('albums').replaceChildren(...state.catalog.albums.map(album=>{
    const launch=button('',()=>run(launch,'appStatus',()=>openAlbum(album)),'album-card');
    const cover=node('span','Carregando capa…','album-cover');
    const copy=node('span',null,'album-copy');
    copy.append(node('strong',album.name),node('small',album.count+' fotos · '+date(album.updated)));
    launch.append(cover,copy);covers.push([album,cover]);
    return launch;
  }));
  $('emptyAlbums').hidden=!!state.catalog.albums.length;
  void loadCovers(covers);
}
async function openAlbum(album) {
  const page=await firstPage(album);
  state.album=album;state.photos=page.photos;state.next=page.next;state.selected.clear();
  $('materialsView').hidden=true;
  $('albumsView').hidden=true;$('albumView').hidden=false;$('albumTitle').textContent=album.name;
  renderPhotos();
  if(pendingModel)msg('albumStatus','Escolha '+pendingModel.model.count+' foto(s) para '+pendingModel.model.name+'.');
}
function renderSelection() {
  const count=state.selected.size;
  $('selectedCount').textContent=count===0?'Selecione fotos':count===1?'1 foto selecionada':count+' fotos selecionadas';
  $('downloadSelected').disabled=!count;$('suggestModels').disabled=pendingModel ? count!==pendingModel.model.count : !count;
  $('suggestModels').textContent=pendingModel?'Aplicar ao modelo':'Escolher design';
}
function renderPhotos() {
  $('photos').replaceChildren(...state.photos.map(photo=>{
    const card=node('article',null,'photo-card');
    const cover=button('',()=>viewPhoto(photo),'photo-cover');
    cover.setAttribute('aria-label','Visualizar '+photo.name);
    const image=node('img');image.src=photo.thumb;image.alt='';image.loading='lazy';
    cover.append(image);
    const select=node('input');select.type='checkbox';select.checked=state.selected.has(photo.id);
    select.onchange=()=>{if(select.checked)state.selected.add(photo.id);else state.selected.delete(photo.id);renderSelection();};
    const caption=node('label',null,'photo-caption');caption.append(select,node('span',photo.name));
    card.append(cover,caption);return card;
  }));
  $('morePhotos').hidden=state.next===null;
  renderSelection();
}
async function viewPhoto(photo) {
  const album=state.album.id, dialog=$('photoDialog');
  $('photoTitle').textContent=photo.name;$('photoLarge').hidden=true;$('photoQuality').hidden=false;
  const use=$('photoUse'),save=$('photoDownload');
  use.disabled=save.disabled=true;
  use.onclick=save.onclick=null;
  openDialog(dialog);msg('photoStatus','Carregando foto…',true);
  const token=Symbol();viewPhoto.token=token;
  try{
    const blob=await file(album,photo.id);
    if(!dialog.open || viewPhoto.token!==token)return;
    const url=URL.createObjectURL(blob);
    try{
      const image=new Image();image.src=url;await image.decode();
      if(!dialog.open || viewPhoto.token!==token){URL.revokeObjectURL(url);return;}
      $('photoLarge').src=url;$('photoLarge').hidden=false;$('photoQuality').hidden=true;msg('photoStatus','');
      use.onclick=()=>{dialog.close();void showModels([photo.id]);};
      save.onclick=()=>download(blob,photo.name);
      use.disabled=save.disabled=false;
      dialog.addEventListener('close',()=>URL.revokeObjectURL(url),{once:true});
    }catch(error){URL.revokeObjectURL(url);throw error;}
  }catch(error){
    if(dialog.open && viewPhoto.token===token){$('photoQuality').hidden=true;msg('photoStatus',error.message);}
  }
}
async function downloadSelection(mode,statusId){
  const album=state.album,names=photoMap(),selected=[...state.selected];
  const archive=mode==='zip' ? new ZipArchive() : null;
  for(const [index,id] of selected.entries()){
    msg(statusId,'Preparando foto '+(index+1)+' de '+selected.length+'…',true);
    const blob=await file(album.id,id),name=names.get(id).name;
    if(archive)await archive.add(String(index+1).padStart(3,'0')+'-'+safeName(name),blob);
    else download(blob,name);
  }
  if(archive)download(archive.finish(),album.name+'.zip');
}
function chooseDownloads(){
  if(state.selected.size<2)return run($('downloadSelected'),'albumStatus',()=>downloadSelection('mass','albumStatus'));
  const dialog=$('downloadOptions'),close=$('downloadClose'),mass=$('downloadMass'),zip=$('downloadZip');
  $('downloadSummary').textContent=state.selected.size+' fotos em resolução integral.';
  msg('downloadStatus','');
  const start=mode=>async()=>{
    close.disabled=mass.disabled=zip.disabled=true;
    try{await downloadSelection(mode,'downloadStatus');dialog.close();}
    catch(error){msg('downloadStatus',error.message);}
    finally{close.disabled=mass.disabled=zip.disabled=false;}
  };
  close.onclick=()=>dialog.close();
  mass.onclick=start('mass');zip.onclick=start('zip');
  dialog.oncancel=event=>{if(close.disabled)event.preventDefault();};
  openDialog(dialog);
}
function bitmapBlob(blob) { return createImageBitmap(blob); }
async function loadBitmap(key,fetchBlob) {
  if(images.get(key)?.bitmap)return;
  const bitmap=await bitmapBlob(await fetchBlob());
  const old=images.get(key);
  if(old)bitmap.close();else images.set(key,{bitmap});
}
const modelAssetKey = (model,id) => 'asset:'+model+':'+id;
const photoKey = (id,full) => 'photo:'+id+':'+(full?'full':'preview');
function releaseImages() {
  for(const {bitmap} of images.values())bitmap.close();
  images.clear();duotoneCache.clear();
}
function compositionFor(doc,ids,model,brand,full=false) {
  const draft=clone(doc);
  let index=0;
  for(const layer of draft.layers) {
    if(layer.type!=='image')continue;
    if(layer.slot==='photo'){const id=ids[index++];layer.asset=id?photoKey(id,full):'';layer.samplePhoto=!id;}
    else if(layer.slot!=='logo')layer.asset=modelAssetKey(model,layer.asset);
  }
  return draft;
}
async function warmModel(doc,model,ids,album,photos,brand,full=false) {
  for(const id of ids) {
    await loadBitmap(photoKey(id,full),()=>full ? file(album,id) : fetch(photos.get(id).thumb).then(response=>response.blob()));
  }
  for(const layer of doc.layers) {
    if(layer.type==='image' && !layer.slot && layer.asset) {
      await loadBitmap(modelAssetKey(model,layer.asset),()=>api('portal:asset',{id:layer.asset,model}).then(asBlob));
    }
    if(layer.type==='text' && document.fonts) await document.fonts.load(fontSpec(layer,brand),layer.text || 'Aa');
  }
  if(brand.logo && !images.has(brand.logo)) {
    await loadBitmap(brand.logo,()=>api('portal:asset',{id:brand.logo}).then(asBlob));
  }
}
function snapshotBrand() {
  const kit=clone(state.kit);
  if(kit.logo)kit.logo='brand:'+kit.logo;
  return kit;
}
async function warmBrand(brand) {
  if(brand.logo)await loadBitmap(brand.logo,()=>api('portal:asset',{id:brand.logo.slice(6)}).then(asBlob));
}
function paint(canvas,doc,model,ids,brand,full=false,scale=1) {
  canvas.width=Math.round(doc.width*scale);canvas.height=Math.round(doc.height*scale);
  const painter=canvas.getContext('2d');
  painter.imageSmoothingEnabled=true;
  painter.imageSmoothingQuality='high';
  painter.save();painter.scale(scale,scale);
  renderArt(painter,false,compositionFor(doc,ids,model,brand,full),brand,scale);
  painter.restore();
}
function showModels(ids) {
  if(state.album)return showModelChoices(ids,state.album.id,photoMap());
}
async function showModelChoices(ids,album,photos) {
  if(!ids.length)return;
  const brand=snapshotBrand();
  const dialog=$('modelDialog');
  const token=Symbol();showModels.token=token;
  openDialog(dialog);
  $('modelSummary').textContent='';$('modelPhotos').replaceChildren();
  const host=$('models'),waiting=loader('Carregando prévias de designs…');
  const gallery=node('div');gallery.hidden=true;
  host.replaceChildren(waiting,gallery);
  const valid=()=>showModels.token===token && dialog.open;
  const timer=setTimeout(()=>{if(valid())waiting.textContent='Quase lá… Estamos finalizando suas prévias.';},2500);
  try {
    const catalog=state.catalog;
    if(!valid())return;
    const models=shuffleModels(catalog.models.filter(model=>model.count===ids.length));
    if(!models.length){host.textContent='Ainda não há modelos para essa quantidade de fotos.';return;}
    await renderModelCards(gallery,models,async model=>{
      const {doc,count}=await getTemplate(model);
      if(!valid())return;
      if(count!==ids.length)throw new Error('O modelo mudou. Atualize a galeria.');
      doc.title=model.name;
      dialog.close();openDesign({doc,model,ids,album,photos,brand});
    },valid);
    if(!valid())return;
    $('modelSummary').textContent=ids.length+' foto(s) selecionada(s) · '+models.length+' modelos para criar';
    waiting.remove();gallery.hidden=false;
  }catch(error){
    if(valid())host.textContent=error.message;
  }finally{clearTimeout(timer);}

}
function shuffleModels(models){
  const list=[...models];
  for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]];}
  return list;
}
function showRails(container,cards){
  const rows=node('div',null,'model-rows');
  const categories=[...new Set(cards.map(card=>card.dataset.category))];
  for(const title of categories){
    const matches=cards.filter(card=>card.dataset.category===title);
    if(!matches.length)continue;
    const section=node('section',null,'design-row'),heading=node('div',null,'row spread');
    const rail=node('div',null,'design-rail');rail.tabIndex=0;rail.setAttribute('aria-label',title);
    const controls=node('div',null,'row');
    for(const [label,direction] of [['←',-1],['→',1]]){
      const arrow=button(label,()=>rail.scrollBy({left:direction*rail.clientWidth*.8,behavior:'smooth'}));
      arrow.setAttribute('aria-label',direction<0?'Anteriores em '+title:'Próximos em '+title);controls.append(arrow);
    }
    heading.append(node('h3',title),controls);rail.append(...matches);section.append(heading,rail);rows.append(section);
  }
  const offsets=[...container.querySelectorAll('.design-rail')].map(rail=>rail.scrollLeft);
  container.replaceChildren(rows.children.length?rows:node('p','Ainda não há modelos nesta coleção.'));
  container.querySelectorAll('.design-rail').forEach((rail,index)=>{rail.scrollLeft=offsets[index] || 0;});
}
function loader(text) {const el=node('div',text,'center-load');el.setAttribute('role','status');return el;}
const templateDocs=new Map();
async function getTemplate(model){
  const key=model.id+':'+model.version;
  if(!templateDocs.has(key))templateDocs.set(key,api('portal:model',{id:model.id}).catch(error=>{templateDocs.delete(key);throw error;}));
  return clone(await templateDocs.get(key));
}
function parseModel(model){
  const separator=' ⟦MAX:',index=model.name.lastIndexOf(separator);
  if(index<0 || !model.name.endsWith('⟧'))return {...model,category:'Outros modelos'};
  return {...model,name:model.name.slice(0,index),category:model.name.slice(index+separator.length,-1) || 'Outros modelos'};
}
function cardComposition(doc){
  const draft=clone(doc);
  for(const layer of draft.layers){
    if(layer.type!=='image' || layer.slot)continue;
    const coversPage=layer.x<=1 && layer.y<=1 && layer.x+layer.w>=doc.width-1 && layer.y+layer.h>=doc.height-1;
    if(coversPage || /fundo|background/i.test(layer.label || '')){
      layer.asset='';
      layer.samplePhoto=true;
    }
  }
  return draft;
}
async function drawModelCard(model,canvas,card){
  try{
    const {doc}=await getTemplate(model);
    if(!card.isConnected)return;
    const preview=cardComposition(doc),brand=snapshotBrand();
    const render=()=>paint(canvas,preview,model.id,[],brand,false,.25);
    render();
    void Promise.allSettled([warmBrand(brand),warmModel(preview,model.id,[],null,new Map(),{...brand,logo:''})]).then(()=>{if(card.isConnected)render();});
  }catch{
    if(card.isConnected)canvas.title='Prévia indisponível. Clique para tentar abrir o modelo.';
  }
}
async function renderModelCards(container,models,choose,ready){
  const previews=new Map();
  const cards=models.map(parseModel).map(model=>{
    const card=node('article',null,'model-card');card.dataset.category=model.category;
    const frame=node('span',null,'model-landscape');
    const canvas=node('canvas');canvas.width=270;canvas.height=Math.round(model.height/4);
    canvas.setAttribute('aria-label','Prévia de '+model.name);
    frame.style.aspectRatio='1080 / '+model.height;
    frame.append(canvas);previews.set(card,{model,canvas});
    const note=node('small','');note.setAttribute('role','status');note.hidden=true;
    const select=button('',async()=>{
      select.disabled=true;note.hidden=false;note.textContent='Carregando prévia…';
      try{await choose(model);note.hidden=true;}
      catch(error){note.textContent=error.message;}
      finally{select.disabled=false;}
    },'model-select');
    select.append(frame,node('strong',model.name),node('small',format(model.height)+' · '+model.count+' foto(s)'));
    card.append(select,note);return card;
  });
  showRails(container,cards);
  const render=card=>{const {model,canvas}=previews.get(card);return drawModelCard(model,canvas,card);};
  const first=ready?cards.splice(0,4):[];
  if(first.length)await Promise.race(first.map(render));
  if(ready && !ready())return;
  if(typeof IntersectionObserver==='undefined'){cards.forEach(render);return;}
  const observer=new IntersectionObserver(entries=>{
    for(const entry of entries){
      if(!entry.target.isConnected){observer.unobserve(entry.target);continue;}
      if(!entry.isIntersecting)continue;
      observer.unobserve(entry.target);
      render(entry.target);
    }
  });
  renderModelCards.observers ||= new Map();
  renderModelCards.observers.get(container)?.disconnect();
  renderModelCards.observers.set(container,observer);
  cards.forEach(card=>observer.observe(card));
}
function companyCaption(value){
  const company=session?.company?.name || '';
  return (value || '').replace(/\*\*\s*MARCA\s*\*\*/gi,()=>company);
}
function editorTab(id){
  for(const tab of document.querySelectorAll('[data-editor-tab]')){
    const selected=tab.dataset.editorTab===id;
    tab.setAttribute('aria-pressed',String(selected));
    $(tab.dataset.editorTab).hidden=!selected;
  }
}
for(const tab of document.querySelectorAll('[data-editor-tab]'))tab.onclick=()=>editorTab(tab.dataset.editorTab);
function openDesign(selection) {
  const editor={...selection,doc:clone(selection.doc),brand:clone(selection.brand)};
  state.editor=editor;
  const caption=companyCaption(editor.doc.caption);
  $('designCaption').textContent=caption;
  document.querySelector('[data-editor-tab="designCaptionPanel"]').hidden=!caption.trim();
  $('copyDesignCaption').onclick=async()=>{
    try{await copyText(caption);msg('designStatus','Legenda copiada.');}
    catch(error){msg('designStatus',error.message);}
  };
  editorTab('designFields');
  $('designTitle').textContent=editor.model.name;
  $('designFormat').textContent=format(editor.doc.height);
  msg('designStatus','');
  let full=false;
  $('designCanvas').hidden=true;$('designQuality').hidden=false;$('exportDesign').disabled=true;
  const refresh=()=>{if(full)paint($('designCanvas'),editor.doc,editor.model.id,editor.ids,editor.brand,true,1);};
  editor.prepare=warmModel(editor.doc,editor.model.id,editor.ids,editor.album,editor.photos,editor.brand,true);
  editor.prepare.then(()=>{
    if(state.editor!==editor || !$('designDialog').open)return;
    full=true;refresh();$('designCanvas').hidden=false;$('designQuality').hidden=true;$('exportDesign').disabled=false;
  },error=>{
    if(state.editor!==editor)return;
    $('designQuality').hidden=true;$('exportDesign').disabled=false;
    msg('designStatus','Falha ao carregar as fotos em alta qualidade. '+error.message);
  });

  const selectColor=configureColors(editor,refresh);
  configureCrop(editor,refresh,selectColor);
  $('changeModel').onclick=()=>{
    if($('exportDesign').disabled && $('designQuality').hidden)return;
    $('designDialog').close();
    showModelChoices(editor.ids,editor.album,editor.photos);
  };
  const controls=$('designFields');controls.replaceChildren();
  const texts=editor.doc.layers.filter(layer=>layer.type==='text' && !layer.hidden);
  for(const [index,layer] of texts.entries()){
    const field=node('textarea');field.value=layer.text;field.rows=2;field.maxLength=layer.text.length || 120;
    const counter=node('small',field.value.length+' / '+field.maxLength+' caracteres');
    field.oninput=()=>{field.value=field.value.slice(0,field.maxLength);layer.text=field.value;counter.textContent=field.value.length+' / '+field.maxLength+' caracteres';refresh();};
    controls.append(label(layer.label || (index===0?'Título':'Texto '+(index+1)),field),counter);
  }
  if(editor.doc.layers.some(layer=>layer.slot==='logo')){
    const logo=node('input');logo.type='checkbox';logo.checked=!!editor.brand.logo;
    const stored=editor.brand.logo;
    const upload=node('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';
    logo.onchange=()=>{editor.brand.logo=logo.checked?(editor.customLogo || stored):'';refresh();};
    upload.onchange=()=>run(null,'designStatus',async()=>{
      const blob=upload.files[0];if(!blob)return;
      if(!/^image\/(png|jpeg|webp)$/i.test(blob.type) || blob.size>12*1024*1024)throw new Error('Use PNG, JPEG ou WebP de até 12 MB.');
      const id='local:'+uid();await loadBitmap(id,()=>blob);
      if(editor.customLogo){images.get(editor.customLogo)?.bitmap.close();images.delete(editor.customLogo);}
      editor.customLogo=id;editor.brand.logo=id;logo.checked=true;refresh();
    });
    controls.append(label('Mostrar logo',logo),label('Trocar logo desta arte',upload));
  }
  refresh();openDialog($('designDialog'));
}
function configureColors(editor,refresh){
  const layers=editor.doc.layers;
  const groups=new Set();
  const targets=[];
  const select=node('select');
  select.append(new Option('Fundo da arte',0));
  for(const [index,layer] of layers.entries()){
    if(layer.hidden || layer.type==='image' || (layer.group && groups.has(layer.group)))continue;
    const name=layer.label || (layer.type==='text'?layer.text.slice(0,40):'Elemento '+(index+1));
    if(layer.group)groups.add(layer.group);
    targets.push(layer);
    select.append(new Option(layer.group?'Grupo · '+name:name,targets.length));
  }
  const color=node('input');color.type='color';
  const end=node('input');end.type='color';
  const endField=label('Cor final do degradê',end);
  const current=()=>targets[Number(select.value)-1];
  const sync=()=>{
    const layer=current();
    color.value=(layer?layer.color:editor.doc.background) || '#000000';
    endField.hidden=layer?.type!=='gradient' || !!layer.group;
    if(!endField.hidden)end.value=layer.color2;
  };
  select.onchange=sync;
  color.oninput=()=>{
    const layer=current();
    if(!layer){
      editor.doc.background=color.value;
      editor.doc.backgroundSlot='';
    }else{
      const members=layer.group?layers.filter(item=>item.group===layer.group && item.type!=='image'):[layer];
      for(const member of members){
        member.color=color.value;
        member.colorSlot='';
        if(layer.group && member.type==='gradient'){
          member.color2=color.value;
          member.color2Slot='';
        }
      }
    }
    refresh();
  };
  end.oninput=()=>{
    const layer=current();
    layer.color2=end.value;
    layer.color2Slot='';
    refresh();
  };
  const panel=$('designColorControls');
  panel.replaceChildren(node('strong','Cores da arte'),
    node('small','Toque em um elemento na arte para abrir a paleta.'),
    label('Elemento ou grupo',select),label('Escolher cor',color),endField);
  sync();
  return layer=>{
    const index=layer?targets.findIndex(item=>item===layer || (layer.group && item.group===layer.group)):-1;
    if(layer && index<0)return;
    select.value=index+1;
    sync();
    color.focus({preventScroll:true});
    try{
      if(typeof color.showPicker==='function')color.showPicker();
      else color.click();
    }catch{
      color.click();
    }
  };
}
function configureCrop(editor,refresh,selectColor){
  const layers=editor.doc.layers.filter(layer=>!layer.hidden && layer.slot==='photo');
  const panel=$('cropControls'),canvas=$('designCanvas');
  panel.replaceChildren();

  const select=node('select');
  for(const [index,layer] of layers.entries())select.append(new Option(layer.label || 'Foto '+(index+1),index));
  const axis=()=>{const input=node('input');Object.assign(input,{type:'range',min:0,max:100});return input;};
  const x=axis(),y=axis();
  const layer=()=>layers[Number(select.value)];
  const sync=()=>{x.value=(layer().cropX ?? .5)*100;y.value=(layer().cropY ?? .5)*100;};
  select.onchange=sync;
  x.oninput=()=>{layer().cropX=Number(x.value)/100;refresh();};
  y.oninput=()=>{layer().cropY=Number(y.value)/100;refresh();};
  if(layers.length)panel.append(node('strong','Enquadramento'),node('small','Clique e arraste a foto na arte ou use os controles.'),
    label('Foto',select),label('Horizontal',x),label('Vertical',y),
    button('Centralizar foto',()=>{layer().cropX=.5;layer().cropY=.5;sync();refresh();}));
  if(layers.length)sync();
  let drag=null;
  function point(event){
    const box=canvas.getBoundingClientRect();
    return {x:(event.clientX-box.left)*editor.doc.width/box.width,y:(event.clientY-box.top)*editor.doc.height/box.height};
  }
  function local(p,l){
    const dx=p.x-l.x-l.w/2,dy=p.y-l.y-l.h/2,r=-(l.rotation || 0)*Math.PI/180;
    return {x:(dx*Math.cos(r)-dy*Math.sin(r))*(l.flipX?-1:1),y:(dx*Math.sin(r)+dy*Math.cos(r))*(l.flipY?-1:1)};
  }
  const hit=event=>{
    const p=point(event);
    return editor.doc.layers.findLast(layer=>{
      if(layer.hidden || layer.opacity===0)return false;
      if(layer.type==='image' && layer.slot==='logo' && !editor.brand.logo)return false;
      const q=local(p,layer);
      if(layer.type==='image' && layer.frame){
        return canvas.getContext('2d').isPointInPath(imageFramePath(layer.w,layer.h,layer.frame),q.x+layer.w/2,q.y+layer.h/2);
      }
      return Math.abs(q.x)<=layer.w/2 && Math.abs(q.y)<=layer.h/2;
    });
  };
  canvas.onclick=event=>{
    const layer=hit(event);
    if(layer?.type!=='image')selectColor(layer);
  };
  canvas.onpointerdown=event=>{
    if(event.button!==0)return;
    const p=point(event);
    const index=layers.indexOf(hit(event));
    if(index<0)return;
    select.value=index;sync();
    const l=layer(),id=editor.ids[index],bitmap=images.get(photoKey(id,true))?.bitmap || images.get(photoKey(id,false))?.bitmap;
    if(!bitmap)return;
    const scale=l.fit==='contain'?Math.min(l.w/bitmap.width,l.h/bitmap.height):Math.max(l.w/bitmap.width,l.h/bitmap.height);
    drag={l,p:local(p,l),x:l.cropX ?? .5,y:l.cropY ?? .5,dx:l.w-bitmap.width*scale,dy:l.h-bitmap.height*scale,id:event.pointerId};
    canvas.setPointerCapture(event.pointerId);
  };
  const clamp=value=>Math.min(1,Math.max(0,value));
  canvas.onpointermove=event=>{
    if(!drag || drag.id!==event.pointerId)return;
    const p=local(point(event),drag.l);
    if(Math.abs(drag.dx)>.1)drag.l.cropX=clamp(drag.x+(p.x-drag.p.x)/drag.dx);
    if(Math.abs(drag.dy)>.1)drag.l.cropY=clamp(drag.y+(p.y-drag.p.y)/drag.dy);
    sync();refresh();
  };
  canvas.onpointerup=canvas.onpointercancel=canvas.onlostpointercapture=()=>{drag=null;};
}
async function exportDesign() {
  const editor=state.editor;
  const doc=clone(editor.doc),brand=clone(editor.brand);
  const scale=Number($('designScale').value)===2?2:1;
  try { await editor.prepare; }
  catch { await warmModel(doc,editor.model.id,editor.ids,editor.album,editor.photos,brand,true); }
  await warmModel(doc,editor.model.id,[],editor.album,editor.photos,brand,true);
  const output=node('canvas');
  paint(output,doc,editor.model.id,editor.ids,brand,true,scale);
  const blob=await new Promise(resolve=>output.toBlob(resolve,'image/png'));
  if(!blob)throw new Error('Não foi possível gerar o PNG.');
  download(blob,doc.title+'.png');
}

$('designDialog').addEventListener('close',()=>{
  const editor=state.editor;
  if(!editor || $('designDialog').open)return;
  state.editor=null;$('exportDesign').disabled=false;
  const release=()=>{
    for(const id of editor.ids) {
      if(state.editor?.ids.includes(id))continue;
      const key=photoKey(id,true);
      images.get(key)?.bitmap.close();images.delete(key);
      for(const effectKey of duotoneCache.keys())if(effectKey.startsWith(key+':'))duotoneCache.delete(effectKey);
    }
  };
  void editor.prepare.then(release,release);
});
function brandDialog(){
  const dialog=$('brandDialog');
  const upload=node('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';
  const remove=node('input');remove.type='checkbox';
  $('brandFields').replaceChildren(label('Enviar logo da empresa',upload),label('Remover logo atual',remove));
  msg('brandStatus','');
  $('saveBrand').onclick=()=>run($('saveBrand'),'brandStatus',async()=>{
    const logo=upload.files[0];
    state.kit=await api('portal:brand',{colors:state.kit.colors,removeLogo:remove.checked,
      ...(logo?{type:logo.type,base64:await data64(logo)}:{})});
    dialog.close();
  });
  openDialog(dialog);
}
let pendingModel=null;
function navActive(id){
  for(const name of ['navAlbums','browseDesigns','materials'])$(name).classList.toggle('active',name===id);
}
async function browseStore(){
  const box=$('storeResults'),token=Symbol();browseStore.token=token;
  $('albumsView').hidden=$('albumView').hidden=$('materialsView').hidden=true;
  $('storeView').hidden=false;navActive('browseDesigns');box.replaceChildren(loader('Carregando modelos…'));
  const valid=()=>browseStore.token===token && !$('storeView').hidden;
  try{
    const {models}=await api('portal:catalog');
    if(!valid())return;
    const chosen=shuffleModels(models);
    renderModelCards(box,chosen,async model=>{
      const {doc}=await getTemplate(model);
      const brand=snapshotBrand(),photos=new Map();
      await warmBrand(brand);
      await warmModel(doc,model.id,[],null,photos,brand);
      if(!valid())return;
      doc.title=model.name;
      const canvas=$('storePreviewCanvas');
      paint(canvas,doc,model.id,[],brand,false,.4);
      $('storePreviewName').textContent=model.name;
      $('storePreviewUse').onclick=()=>{
        $('storePreviewDialog').close();
        pendingModel={model,doc};
        showAlbums();
        msg('appStatus','Modelo '+model.name+' selecionado. Abra um álbum e selecione '+model.count+' foto(s).');
      };
      openDialog($('storePreviewDialog'));
    });
  }catch(error){if(valid())box.replaceChildren(node('p',error.message));}
}
$('browseDesigns').onclick=browseStore;

$('navAlbums').onclick=()=>{pendingModel=null;showAlbums();};
$('backAlbums').onclick=showAlbums;
$('materialsBack').onclick=showAlbums;
$('materials').onclick=()=>{
  $('storeView').hidden=true;navActive('materials');$('albumsView').hidden=true;$('albumView').hidden=true;$('materialsView').hidden=false;
  render();
};
$('refresh').onclick=()=> $('storeView').hidden ? run($('refresh'),'appStatus',load) : browseStore();
$('morePhotos').onclick=()=>run($('morePhotos'),'albumStatus',async()=>{
  const album=state.album.id;
  const {photos,next}=await api('portal:album',{album,offset:state.next});
  if(state.album?.id!==album)return;
  state.photos.push(...photos);state.next=next;renderPhotos();
});
$('downloadSelected').onclick=chooseDownloads;
$('suggestModels').onclick=()=>run($('suggestModels'),'albumStatus',async()=>{
  const ids=[...state.selected];
  if(!pendingModel){await showModels(ids);return;}
  const chosen=pendingModel,{model,doc}=chosen,album=state.album.id,photos=photoMap(),brand=snapshotBrand();
  if(ids.length!==model.count)throw new Error('Selecione '+model.count+' foto(s) para aplicar este modelo.');
  $('portalWait').hidden=false;
  try {await warmBrand(brand);await warmModel(doc,model.id,ids,album,photos,brand);}
  finally {$('portalWait').hidden=true;}
  if(state.album?.id!==album || pendingModel!==chosen)return;
  pendingModel=null;renderSelection();openDesign({model,doc,album,photos,brand,ids});
});
$('brand').onclick=brandDialog;
$('exportDesign').onclick=()=>run($('exportDesign'),'designStatus',exportDesign);
for(const close of document.querySelectorAll('[data-close]'))close.onclick=()=>$(close.dataset.close).close();
$('photoDialog').addEventListener('close',()=>{msg('photoStatus','');$('photoLarge').removeAttribute('src');});
$('designDialog').addEventListener('cancel',event=>{if($('exportDesign').disabled && $('designQuality').hidden)event.preventDefault();});
$('designClose').addEventListener('click',()=>{if(!$('exportDesign').disabled || !$('designQuality').hidden)$('designDialog').close();});
setupLogin('company',load,()=>{releaseImages();state.catalog=null;showLoggedOut();});
function showLoggedOut(){
  clearCache();templateDocs.clear();albumPages.clear();pendingModel=null;items=[];folderId='';root.replaceChildren();
  state.selected.clear();state.photos=[];state.album=null;state.editor=null;state.kit=null;
  $('albums').replaceChildren();$('photos').replaceChildren();$('models').replaceChildren();
}
