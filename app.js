'use strict';
const $=(q,root=document)=>root.querySelector(q);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const shapes={
 search:'<circle cx="10.8" cy="10.8" r="6.6"/><path d="m16 16 4.5 4.5"/>',
 box:'<path d="m3 7 9-4 9 4v11l-9 4-9-4z"/><path d="m3 7 9 4 9-4M12 11v11M7.5 5l9 4"/>',
 cabinet:'<rect x="4" y="3" width="16" height="17" rx="2"/><path d="M4 10h16M4 16h16M9 6.5h6M9 13h6M7 20v2M17 20v2"/>',
 history:'<path d="M3 10a9 9 0 1 1 .8 7M3 4v6h6M12 7v5l3 2"/>',
 family:'<circle cx="9" cy="7" r="3"/><path d="M3 21v-3a6 6 0 0 1 12 0v3M17 4a3 3 0 0 1 0 6M18 14a5 5 0 0 1 3 4v3"/>',
 heart:'<path d="M20.8 4.8a5.5 5.5 0 0 0-7.8 0L12 5.9l-1.1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.4a5.5 5.5 0 0 0 0-7.8Z"/>',
 home:'<path d="m3 10 9-7 9 7v11H3zM9 21v-8h6v8"/>',
 refresh:'<path d="M20 7a9 9 0 0 0-15-2L2 8M2 2v6h6M4 17a9 9 0 0 0 15 2l3-3M16 16h6v6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 close:'<path d="m6 6 12 12M18 6 6 18"/>',
 pin:'<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
 camera:'<path d="M4 6h4l2-3h4l2 3h4a2 2 0 0 1 2 2v11H2V8a2 2 0 0 1 2-2Z"/><circle cx="12" cy="12.5" r="4"/>',
 move:'<path d="M3 7h18M17 3l4 4-4 4M21 17H3M7 13l-4 4 4 4"/>',
 edit:'<path d="m15 4 5 5M4 20l5-1L21 7l-5-5L4 14z"/>',
 shirt:'<path d="m8 3-6 4 3 6 3-1v10h8V12l3 1 3-6-6-4c-1 4-7 4-8 0Z"/><path d="M8 3c0 5 8 5 8 0"/>',
 tools:'<path d="M14 3a7 7 0 0 0-8 9L2 18a3 3 0 0 0 4 4l6-6a7 7 0 0 0 9-8l-5 5-5-5 5-5z"/>',
 document:'<path d="M5 2h9l5 5v15H5zM14 2v6h5M8 12h8M8 16h8"/>',
 check:'<path d="m5 12 4 4L20 5"/>',
 download:'<path d="M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5"/>',
 cloud:'<path d="M7 18a5 5 0 1 1-1-9 7 7 0 0 1 14 2 4 4 0 0 1-1 8H7"/>',
 shelf:'<path d="M4 3v19M20 3v19M4 9h16M4 19h16M7 9V3h4v6M14 19v-7h3v7"/>',
 bell:'<path d="M6 9a6 6 0 0 1 12 0v7l2 2H4l2-2zM10 21h4"/>'
};
const icon=(name,cls='')=>`<svg viewBox="0 0 24 24" aria-hidden="true" class="${cls}">${shapes[name]||shapes.box}</svg>`;
document.querySelectorAll('[data-icon]').forEach(e=>e.innerHTML=icon(e.dataset.icon));
const categories=['衣物','日用品','工具','证件资料','其他'];

const host="https://jialiyou-lxy.pages.dev"
const access=()=>localStorage.getItem('home-access')||''
const remote=(path,options={})=>fetch(host+path,{...options,credentials:'omit',redirect:'error',headers:{...options.headers,...(access()?{Authorization:'Bearer '+access()}:{})}})
const photoCache=new Map()
function resetPhotos(){for(const p of photoCache.values())p.then(url=>URL.revokeObjectURL(url)).catch(()=>{});photoCache.clear()}
new MutationObserver(()=>{
 for(const img of document.querySelectorAll('img[data-photo-src]')){
 const path=img.getAttribute('data-photo-src');img.removeAttribute('data-photo-src');if(!path.startsWith('/api/photos/')){if(/^(blob:|data:image\/)/.test(path))img.src=path;continue}
 if(!photoCache.has(path))photoCache.set(path,remote(path).then(async r=>{if(!r.ok)throw Error();return URL.createObjectURL(await r.blob())}))
 photoCache.get(path).then(url=>{if(img.isConnected)img.src=url}).catch(()=>{photoCache.delete(path);img.alt='照片加载失败，请刷新'})
 }
}).observe(document.body,{childList:true,subtree:true})
const S={entries:[],movements:[],page:'search',place:null,q:'',category:'全部',sort:'recent',demo:new URLSearchParams(location.search).get('demo')==='1',loading:true,error:'',saving:false,auth:{logged_in:false},invite:null};
let toastTimer,selectedPhoto=null,lastSync=0;
function toast(message){$('#toast').textContent=message;$('#toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('#toast').hidden=true,4300);}
const getEntry=id=>S.entries.find(e=>e.id===id);
function ancestors(id){const result=[],seen=new Set();while(id&&!seen.has(id)){seen.add(id);const e=getEntry(id);if(!e)break;result.unshift(e);id=e.parent_id;}return result;}
const pathName=id=>ancestors(id).map(e=>e.name).join(' / ')||'家中';
const descendant=(child,parent)=>ancestors(child).some(e=>e.id===parent);
const itemIcon=e=>e.is_container?'box':({'衣物':'shirt','工具':'tools','证件资料':'document'}[e.category]||'box');
const photoUrl=e=>e.photo_key?(e.photo_key.startsWith('data:')?e.photo_key:'/api/'+e.photo_key):'';
const shortDate=iso=>new Date(iso).toLocaleDateString('zh-CN',{month:'numeric',day:'numeric'});
const fullDate=iso=>new Date(iso).toLocaleString('zh-CN',{year:'numeric',month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit',hour12:false});
async function api(path,options={}){
 const response=await remote(path,{...options,headers:{...(typeof options.body==='string'?{'Content-Type':'application/json'}:{}),...options.headers}});
 let data;try{data=await response.json();}catch{throw new Error('暂时连接不上，请检查网络后重试。');}
 if(!response.ok){const error=Object.assign(new Error(data.error||'操作失败，请重试。'),{status:response.status});throw error;}if(path==="/api/auth/join")localStorage.setItem("home-access",data.token);if(path==="/api/auth/logout"){localStorage.removeItem("home-access");resetPhotos()}return data;
}
async function sync(initial=false){
 if(S.demo){S.loading=false;render();return;}
 if(initial){S.loading=true;render();}
 const button=$('#refresh');button.disabled=true;
 try{const data=await api('/api/state');S.entries=data.entries;S.movements=data.movements;S.error='';lastSync=Date.now();}
 catch(e){S.error=e.message;if(e.status===401){resetPhotos();S.auth={logged_in:false};S.entries=[];S.movements=[];S.invite=null;closeModal();}if(!initial)toast(e.message);}
 finally{S.loading=false;button.disabled=false;render();}
}
async function bootstrap(){
 S.loading=true;S.error='';render();
 try{S.auth=await api('/api/auth/status');if(S.auth.logged_in){await sync();return;}}
 catch(e){S.error='暂时连接不上，请检查网络后重试。';}
 S.loading=false;render();
}
function renderJoin(){
 $('#main').innerHTML=`<section class="join-card"><div class="join-brand">${icon('box')}家里有<span>家庭物品簿</span></div><div class="join-welcome">${icon('home')}</div><h1>欢迎回家</h1><p class="join-intro">输入家人给您的邀请码，<br>一起记住每件东西的位置。</p><form id="join-form"><div class="field"><label for="join-code">家庭邀请码或管理员码</label><input type="password" id="join-code" name="code" autocapitalize="characters" autocomplete="off" spellcheck="false" maxlength="40" placeholder="XXXX-XXXX-XXXX" required></div><div class="field"><label for="join-name">怎么称呼您<span class="optional">选填</span></label><input id="join-name" name="name" autocomplete="nickname" maxlength="40" placeholder="例如：奶奶、爸爸"></div><p class="form-error" id="join-error" ${S.error?'':'hidden'}>${esc(S.error)}</p><button class="button primary join-submit" type="submit">${icon('home')}加入我的家</button></form><p class="join-remember">${icon('check')}这台设备可记住登录 180 天</p><p class="join-note">以后用同一个微信或浏览器打开即可。换手机、清理浏览器数据或被管理员移除后，需要重新加入。</p><div class="join-owner"><button class="inline-link" data-action="demo">先体验示例</button></div></section>`;
 $('#join-form').addEventListener('submit',async event=>{
  event.preventDefault();const button=$('#join-form [type=submit]');if(button.disabled)return;button.disabled=true;const error=$('#join-error');error.hidden=true;
  try{await api('/api/auth/join',{method:'POST',body:JSON.stringify({code:$('#join-code').value.trim(),name:$('#join-name').value.trim()||'家人'})});S.error='';S.page='search';await bootstrap();if(S.auth.logged_in)toast('已经加入，以后在这台设备上直接打开即可。');else{S.error='浏览器没有保存登录，请允许本站保存数据 后重试。';render();}}
  catch(e){error.textContent=e.message;error.hidden=false;}finally{if(document.contains(button))button.disabled=false;}
 });
}
function demoSeed(){
 const now=new Date().toISOString();const defaults={category:'',owner:'',aliases:'',note:'',photo_key:'',is_container:0,missing:0,revision:1,created_at:now,updated_at:now};
 S.entries=[
  {id:'bedroom',kind:'place',name:'主卧',parent_id:null},
  {id:'wardrobe',kind:'place',name:'大衣柜',parent_id:'bedroom'},
  {id:'drawer',kind:'place',name:'右边第二个抽屉',parent_id:'wardrobe'},
  {id:'living',kind:'place',name:'客厅',parent_id:null},
  {id:'cabinet',kind:'place',name:'电视柜左侧抽屉',parent_id:'living'},
  {id:'study',kind:'place',name:'书房',parent_id:null},
  {id:'shelf',kind:'place',name:'书架下层',parent_id:'study'},
  {id:'sweater',kind:'item',name:'爸爸的灰色毛衣',parent_id:'drawer',category:'衣物',owner:'爸爸',aliases:'灰毛衣，针织衫，冬衣',note:'圆领的那件，秋冬穿。',demoImage:'shirt'},
  {id:'tools',kind:'item',name:'家用工具箱',parent_id:'cabinet',category:'工具',is_container:1,aliases:'修理工具，螺丝刀',note:'里面有卷尺、螺丝刀和钳子。',demoImage:'tools'},
  {id:'papers',kind:'item',name:'家庭证件袋',parent_id:'shelf',category:'证件资料',is_container:1,aliases:'户口本，证件，文件袋',demoImage:'document'},
  {id:'scarf',kind:'item',name:'妈妈的格子围巾',parent_id:'wardrobe',category:'衣物',owner:'妈妈',aliases:'围脖'},
  {id:'tape',kind:'item',name:'五米卷尺',parent_id:'tools',category:'工具',aliases:'尺子，量尺寸'},
  {id:'charger',kind:'item',name:'备用手机充电器',parent_id:'cabinet',category:'日用品',aliases:'充电头，电源'}
 ].map(e=>({...defaults,...e,is_container:e.kind==='place'||e.is_container?1:0}));
 S.movements=[{id:'demo-move',entry_id:'sweater',entry_name:'爸爸的灰色毛衣',from_path:'主卧 / 大衣柜 / 上层',to_path:'主卧 / 大衣柜 / 右边第二个抽屉',actor:'家人',created_at:now}];
 S.demo=true;S.loading=false;S.error='';
}
function setPage(page,place=null){S.page=page;S.place=place;render();window.scrollTo({top:0,behavior:'instant'});}
function render(){
 document.body.classList.toggle('join-mode',!S.demo&&!S.loading&&!S.auth.logged_in);
 document.querySelectorAll('[data-page]').forEach(b=>{b.classList.toggle('active',b.dataset.page===S.page);b.setAttribute('aria-current',b.dataset.page===S.page?'page':'false');});
 $('#breadcrumb').textContent='我的家 / '+({search:'找东西',places:'收纳位置',history:'搬动记录',family:'家庭与备份'}[S.page]);
 $('#demo-banner').hidden=!S.demo;
 if(S.loading){$('#main').innerHTML='<div class="loading">正在打开家里的物品簿…</div>';return;}
 if(!S.demo&&!S.auth.logged_in){renderJoin();return;}
 if(S.error){$('#main').innerHTML=`<div class="error-panel"><h2>暂时没能打开物品簿</h2><p>${esc(S.error)}</p><button class="button primary" data-action="retry">重新加载</button>  <button class="button secondary" data-action="demo">先体验示例</button></div>`;return;}
 if(S.page==='search')renderSearch();
 else if(S.page==='places')renderPlaces();
 else if(S.page==='history')renderHistory();
 else renderFamily();
}
const illustration=`<svg viewBox="0 0 210 130" aria-hidden="true"><rect x="40" y="15" width="125" height="100" rx="7" fill="#f4e6d8" stroke="#ccab88"/><path d="M40 59h125M105 15v100M46 116v7M159 116v7" stroke="#b0845f"/><rect x="52" y="28" width="37" height="21" rx="3" fill="#fffdf9" stroke="#b0845f"/><path d="M62 38h17" stroke="#b0845f"/><path d="m123 30-10 7 5 10 8-4v11h20V43l8 4 5-10-10-7c-6 7-20 7-26 0Z" fill="#ecd5ba" stroke="#b0845f"/><rect x="52" y="76" width="40" height="28" rx="3" fill="#fff4e4" stroke="#b5865b"/><path d="M52 83h40M65 90h14" stroke="#b5865b"/><path d="M119 104V74h11v30M135 104V68h12v36M152 104V80h7v24" fill="#fffdf9" stroke="#b0845f"/><path d="M23 52h7M27 48v8M178 82h9M182 78v8" stroke="#ccab88"/><circle cx="177" cy="27" r="4" fill="#e9b982" stroke="none"/></svg>`;
function renderSearch(){
 $('#main').innerHTML=`<section class="hero"><div><div class="eyebrow">${icon('home')}我的家 · 物品好好放</div><h1>东西放哪了？</h1><p>搜一搜名字，就知道它在哪里。</p></div><div class="hero-art">${illustration}</div></section>
 <form id="search-form" role="search"><div class="search-box">${icon('search')}<input id="search-input" type="search" autocomplete="off" aria-label="查找物品" placeholder="输入物品名称，例如：毛衣" value="${esc(S.q)}"><button class="button primary" type="submit">查找</button></div></form>
 <p class="search-hint">记不清全名也没关系，试试颜色、别名或家人的称呼。</p>
 <div class="filters" aria-label="物品类别">${['全部',...categories].map(c=>`<button class="chip ${S.category===c?'active':''}" data-category="${esc(c)}" aria-pressed="${S.category===c}">${esc(c)}</button>`).join('')}</div>
 <div class="list-heading"><h2><span id="result-label"></span><span class="count" id="result-count"></span></h2><label><span class="sr-only" hidden>排序方式</span><select id="sort" class="sort-select" aria-label="排序方式"><option value="recent" ${S.sort==='recent'?'selected':''}>最近更新</option><option value="name" ${S.sort==='name'?'selected':''}>按名称排序</option></select></label></div><div id="results" aria-live="polite"></div>
 <div class="summary"><div><span>${icon('box')}已登记物品</span><strong>${S.entries.filter(e=>e.kind==='item').length}</strong><small>件</small></div><div><span>${icon('cabinet')}收纳位置</span><strong>${S.entries.filter(e=>e.kind==='place').length}</strong><small>处</small></div><div><span>${icon('bell')}位置待确认</span><strong>${S.entries.filter(e=>e.kind==='item'&&e.missing).length}</strong><small>件</small></div></div>`;
 renderResults();
 $('#search-input').addEventListener('input',e=>{S.q=e.target.value;renderResults();});
 $('#search-form').addEventListener('submit',e=>{e.preventDefault();renderResults();$('#search-input').blur();});
 $('#sort').addEventListener('change',e=>{S.sort=e.target.value;renderResults();});
}
function sorted(items){return [...items].sort((a,b)=>S.sort==='name'?a.name.localeCompare(b.name,'zh-CN'):b.updated_at.localeCompare(a.updated_at));}
function renderResults(){
 const tokens=S.q.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
 const items=sorted(S.entries.filter(e=>e.kind==='item'&&(S.category==='全部'||e.category===S.category)&&tokens.every(t=>[e.name,e.aliases,e.note,e.owner,e.category,pathName(e.parent_id)].join(' ').toLocaleLowerCase().includes(t))));
 $('#result-label').textContent=S.q.trim()?'查找结果':S.category==='全部'?'全部物品':S.category;
 $('#result-count').textContent=items.length;
 const hasItems=S.entries.some(e=>e.kind==='item');
 $('#results').innerHTML=items.length?`<div class="cards">${items.map(card).join('')}</div>`:hasItems?empty('search','还没有找到','换个名字、颜色或其他叫法试试，也可以去收纳位置里看看。','<button class="button secondary" data-page="places">看看收纳位置</button>'):empty('cabinet','从第一件物品开始','记下名称和位置就能保存，照片可以随时补上。下次需要时，打开这里搜一搜。','<button class="button primary" data-action="add-item">'+icon('plus')+'登记第一件物品</button><button class="button secondary" data-action="demo">先用示例体验</button>');
}
function empty(symbol,title,body,actions=''){return `<section class="empty"><div class="empty-symbol">${icon(symbol)}</div><h2>${esc(title)}</h2><p>${esc(body)}</p>${actions?`<div class="empty-actions">${actions}</div>`:''}</section>`;}
function card(e){
 const photo=photoUrl(e);const demo=e.demoImage;
 return `<button class="item-card ${photo||demo?'':'plain-card'}" data-action="detail" data-id="${esc(e.id)}" aria-label="${esc(e.name+'，放在'+pathName(e.parent_id))}">
 ${photo?`<img class="card-image" data-photo-src="${esc(photo)}" alt="${esc(e.name)}的照片" loading="lazy">`:demo?`<div class="demo-image ${demo==='tools'?'warm':demo==='document'?'blue':''}">${icon(demo)}<span class="demo-label">示例插图</span></div>`:''}
 <div class="card-content">${!photo&&!demo?`<div class="plain-symbol">${icon(itemIcon(e))}<span class="tag">${esc(e.category||'未分类')}</span></div>`:''}<h3 class="card-title">${e.is_private?'<span class="tag">私密</span> ':''}${esc(e.name)}</h3><p class="card-location">${icon('pin')}<span>${esc(pathName(e.parent_id))}</span></p>${e.missing?'<span class="missing-tag">位置待确认</span>':''}<div class="card-meta"><span>${photo||demo?esc(e.category||'未分类'):esc(e.is_container?'收纳箱袋':e.owner||'家人物品')}${(photo||demo)&&e.owner?' · '+esc(e.owner):''}</span><span>${shortDate(e.updated_at)} 更新</span></div></div></button>`;
}
function renderPlaces(){
 if(S.place&&!getEntry(S.place))S.place=null;
 const current=getEntry(S.place),chain=ancestors(S.place);const places=S.entries.filter(e=>e.parent_id===(S.place||null)&&(e.kind==='place'||e.is_container));
 const items=sorted(S.entries.filter(e=>e.kind==='item'&&(S.place?descendant(e.parent_id,S.place):true)));
 $('#main').innerHTML=`<div class="page-title"><div><h1>${current?esc(current.name):'收纳位置'}</h1><p>按房间和柜子，看看东西都放在哪。</p></div><button class="button secondary" data-action="add-place">${icon('plus')}新建位置</button></div>
 <nav class="path-nav" aria-label="当前位置"><button data-action="open-place" data-id="">我的家</button>${chain.map(e=>`<span>/</span><button data-action="open-place" data-id="${esc(e.id)}">${esc(e.name)}</button>`).join('')}</nav>
 ${current?`<section class="place-overview"><div class="place-overview-head"><div><p class="small-note">当前位置</p><p class="place-path">${esc(pathName(current.id))}</p></div><div class="place-overview-actions"><button class="inline-link" data-action="edit" data-id="${esc(current.id)}">${icon('edit')}修改信息</button><button class="inline-link" data-action="move" data-id="${esc(current.id)}">${icon('move')}搬到别处</button></div></div>${current.photo_key?`<button class="location-photo-button" data-action="view-photo" data-id="${esc(current.id)}" aria-label="放大${esc(current.name)}的位置照片"><img class="location-photo" data-photo-src="${esc(photoUrl(current))}" alt="${esc(current.name)}的位置照片"><span class="photo-enlarge">查看大图</span></button><div class="place-photo-toolbar"><button class="inline-link" data-action="edit-place-photo" data-id="${esc(current.id)}">${icon('camera')}更换位置照片</button></div>`:`<button class="place-photo-empty" data-action="edit-place-photo" data-id="${esc(current.id)}">${icon('camera')}<span>给这个柜子或位置拍张照片<small>把外观记下来，下次更容易找到。</small></span></button>`}</section>`:''}
 <div class="place-grid">${places.map(placeCard).join('')}</div>
 ${!places.length&&!items.length?empty('cabinet',current?'这里还没有登记物品':'先给东西找个家',current?'可以继续细分抽屉、隔层，也可以直接登记物品。':'从卧室、客厅开始，或直接建一个家里熟悉的柜子名称。',`<button class="button primary" data-action="${current?'add-item':'add-place'}">${icon('plus')}${current?'登记到这里':'新建第一个位置'}</button>`):`<div class="list-heading section-gap"><h2>${current?'这里的物品':'家中的物品'}<span class="count">${items.length}</span></h2>${current?'<button class="inline-link" data-action="add-item">'+icon('plus')+'登记到这里</button>':''}</div>${items.length?`<div class="cards">${items.map(card).join('')}</div>`:''}`}`;
}
function placeCard(p){
 const photo=photoUrl(p);const count=S.entries.filter(e=>e.kind==='item'&&descendant(e.parent_id,p.id)).length;const subplaces=S.entries.filter(e=>e.parent_id===p.id&&e.kind==='place').length;
 return `<article class="place-card ${photo?'has-photo':''}"><button class="place-open" data-action="open-place" data-id="${esc(p.id)}" aria-label="查看${esc(p.name)}，${count}件物品">${photo?`<img class="place-photo" data-photo-src="${esc(photo)}" alt="${esc(p.name)}的位置照片" loading="lazy">`:`<span class="avatar">${icon(p.parent_id?'cabinet':'home')}</span>`}<div class="place-card-content"><h3>${esc(p.name)}</h3><p>${count} 件物品${subplaces?' · '+subplaces+' 处位置':''}</p></div></button><div class="place-card-actions"><button class="inline-link" data-action="edit-place-photo" data-id="${esc(p.id)}" aria-label="${photo?'更换':'添加'}${esc(p.name)}的照片">${icon('camera')}${photo?'更换照片':'添加照片'}</button><button class="inline-link" data-action="open-place" data-id="${esc(p.id)}">查看物品</button></div></article>`;
}
function renderHistory(){
 $('#main').innerHTML=`<div class="page-title"><div><h1>搬动记录</h1><p>每次换个地方，都帮家里记着。</p></div></div>${S.movements.length?`<div class="timeline">${S.movements.map(m=>`<article class="history-card"><span class="avatar">${icon('move')}</span><div><h3><button data-action="detail" data-id="${esc(m.entry_id)}">${esc(m.entry_name)}</button></h3><p>原来在：${esc(m.from_path)}<br><span class="destination">现在放：${esc(m.to_path)}</span></p><small>${fullDate(m.created_at)} · ${esc(m.actor||'家人')}搬动</small></div></article>`).join('')}</div><p class="small-note section-gap">显示最近 200 次搬动。移动整个箱袋时，里面的物品会跟着更新位置。</p>`:empty('history','还没有搬动记录','物品搬到新位置时，打开物品详情，点“搬到别处”，这里就会自动记下一笔。','<button class="button secondary" data-page="search">去找物品</button>')}`;
}
function renderFamily(){
 $('#main').innerHTML=`<div class="page-title"><div><h1>家庭与备份</h1><p>一起记住物品的位置，让家里更好找。</p></div></div>
 <section class="settings-card"><h2>${icon('home')}我的家</h2><p>共登记 ${S.entries.filter(e=>e.kind==='item').length} 件物品、${S.entries.filter(e=>e.kind==='place').length} 处位置。${S.demo?'当前是示例体验，修改不会写入家里的记录。':'物品、位置和照片保存在云端，加入这个家庭的家人共用同一份物品簿。'}</p>${S.demo?'<div class="notice">家庭邀请码和设备管理请回到自家物品簿后使用。</div>':`<div class="notice">${S.auth.role==='owner'?'您是家庭管理员，可以邀请家人和管理设备。':`${esc(S.auth.name)}，这台设备已加入家庭。登录有效至 ${new Date(S.auth.expires_at).toLocaleDateString('zh-CN')}，同一个微信或浏览器中无需重复输入邀请码。`}</div>`}</section>
 ${!S.demo&&S.auth.role==='member'?'<p class="small-note"></p>':''}
 ${!S.demo&&S.auth.role==='owner'?'<section class="settings-card"><h2>'+icon('family')+'邀请家人</h2><p>把网站链接和家庭邀请码发给家人。家人输入一次即可加入，不需要注册账号。</p><div id="family-access"><p class="small-note">正在读取邀请码和设备信息…</p></div></section>':''}
 <section class="settings-card"><h2>${icon('download')}保存一份备份</h2><p>导出物品、位置、照片和搬动记录。照片会包含在备份文件中，方便自己保留。</p><button class="button secondary" data-action="export">${icon('download')}导出完整备份</button></section>
 <section class="settings-card"><h2>${icon('heart')}几个好用的小习惯</h2><p>用家里熟悉的叫法起名，例如“进门左手边的柜子”。<br>搬动物品时，顺手点一下“搬到别处”。<br>一箱、一袋可以记作一件物品，也可以继续登记里面的东西。</p><button class="button subtle" data-action="${S.demo?'exit-demo':'demo'}">${S.demo?'回到自家物品簿':'看看示例怎么登记'}</button>${!S.demo?'<button class="button secondary" data-action="logout-confirm">退出这台设备</button>':''}</section>`;
 if(!S.demo&&S.auth.role==='owner')loadFamilyAccess();
}
async function loadFamilyAccess(){
 try{const data=await api('/api/auth/admin');if(S.page!=='family'||S.demo||!$('#family-access'))return;
  const invite=S.invite;
  $('#family-access').innerHTML=`${invite?`<div class="invite-card"><span>本次家庭邀请码</span><input class="invite-code" id="invite-value" aria-label="本次家庭邀请码" value="${esc(invite.code)}" readonly><p>有效至 ${fullDate(invite.expires_at)}，最多供 20 台设备加入。邀请码只在本次页面中显示，请复制保存。</p><button class="button primary" data-action="copy-invite">复制链接和邀请码</button></div>`:data.active_invite?`<div class="notice">当前有一个邀请码，有效至 ${fullDate(data.active_invite.expires_at)}，已加入 ${data.active_invite.uses} 台设备。如忘记邀请码，可以生成新的。</div>`:'<div class="notice">还没有有效邀请码，生成一个就可以邀请家人。</div>'}<button class="button ${invite?'secondary':'primary'}" data-action="generate-invite">${icon('plus')}${data.active_invite?'生成新邀请码':'生成家庭邀请码'}</button><p class="small-note">邀请码有效 7 天。生成新码会使旧码失效，已经加入的设备可继续使用 180 天。</p><div class="device-section"><h3>已加入的设备 <span class="count">${data.sessions.length}</span></h3><p class="small-note">不认识或不再使用的设备，可以在这里移除。</p>${data.sessions.length?data.sessions.map(device=>`<article class="device-row"><div><strong>${esc(device.name)}</strong><span>${esc(device.device)}</span><small>最近使用：${fullDate(device.last_seen_at)}<br>有效至：${fullDate(device.expires_at)}</small></div><button class="button secondary" data-action="revoke-prompt" data-id="${esc(device.id)}" data-name="${esc(device.name)}" data-device="${esc(device.device)}">移除</button></article>`).join(''):'<p class="small-note">家人加入后，会显示在这里。</p>'}</div>`;
  const input=$('#invite-value');if(input)input.addEventListener('click',()=>input.select());
 }catch(e){if($('#family-access'))$('#family-access').innerHTML=`<p class="form-error">${esc(e.message)}</p><button class="button secondary" data-action="load-family">重新读取</button>`;}
}
async function generateInvite(button){
 if(button.disabled)return;button.disabled=true;
 try{S.invite=await api('/api/auth/invite',{method:'POST',body:'{}'});await loadFamilyAccess();toast('邀请码已生成，可以复制给家人。');}catch(e){toast(e.message);button.disabled=false;}
}
async function copyInvite(){
 if(!S.invite)return;const message=`家里有 · 家庭物品簿\n${location.origin}/\n家庭邀请码：${S.invite.code}\n用微信打开网址，输入邀请码加入即可。`;
 try{await navigator.clipboard.writeText(message);toast('已复制，粘贴到家人的微信聊天即可。');}catch{const input=$('#invite-value');if(input){input.focus();input.select();}toast('请长按邀请码复制，再把网站链接发给家人。');}
}
async function revokeDevice(id,button){
 button.disabled=true;
 try{await api('/api/auth/revoke',{method:'POST',body:JSON.stringify({session_id:id})});closeModal();await loadFamilyAccess();toast('设备已移除，需要重新输入邀请码才能加入。');}catch(e){toast(e.message);button.disabled=false;}
}
async function logoutDevice(button){
 button.disabled=true;const wasOwner=S.auth.role==='owner';
 try{await api('/api/auth/logout',{method:'POST',body:'{}'});closeModal();S.auth={logged_in:false};S.entries=[];S.movements=[];S.invite=null;S.error='';render();toast('这台设备已退出。');}catch(e){toast(e.message);button.disabled=false;}
}
function showModal(title,html){$('#modal-title').textContent=title;$('#modal-body').innerHTML=html;selectedPhoto=null;if(!$('#modal').open)$('#modal').showModal();$('#modal').scrollTop=0;}
function closeModal(){if(S.saving)return;$('#modal').close();selectedPhoto=null;}
function destinationOptions(exclude=null,selected=null,root=false){
 const choices=eligibleDestinations(exclude,root).sort((a,b)=>pathName(a.id).localeCompare(pathName(b.id),'zh-CN'));
 return `${root?`<option value="" ${selected===null?'selected':''}>我的家（最上层）</option>`:'<option value="">请选择收纳位置</option>'}${choices.map(e=>`<option value="${esc(e.id)}" ${e.id===selected?'selected':''}>${esc(pathName(e.id))}</option>`).join('')}`;
}
function openEntryForm(kind='item',editId=null){
 const e=getEntry(editId),place=kind==='place';const parent=e?.parent_id??S.place;
 showModal(e?'修改'+(place?'位置':'物品'):'登记'+(place?'收纳位置':'物品'),`<form id="entry-form" data-kind="${kind}" data-edit="${editId||''}">
 <div class="field"><label for="entry-name">${place?'位置叫什么':'东西叫什么'}<span class="required">*</span></label><input id="entry-name" name="name" maxlength="100" placeholder="${place?'例如：主卧、衣柜、右侧第二个抽屉':'例如：爸爸的灰色毛衣'}" value="${esc(e?.name||'')}" required></div>
 ${!e?`<div class="field"><label for="entry-parent">${place?'放在哪个位置下面':'放在哪里'}${!place?'<span class="required">*</span>':''}</label><select id="entry-parent" name="parent_id" ${place?'':'required'}>${destinationOptions(null,parent,place)}</select>${!place?'<button type="button" class="inline-link" data-action="toggle-quick">'+icon('plus')+'没有合适的位置？新建一个</button>':''}</div>
 <div id="quick-place" class="quick-place" hidden><label for="quick-name">新位置名称</label><input id="quick-name" maxlength="100" placeholder="例如：衣柜左侧抽屉"><label for="quick-parent">属于哪个位置</label><select id="quick-parent">${destinationOptions(null,parent,true)}</select><button type="button" class="button subtle" data-action="quick-save">保存并选用这个位置</button><p id="quick-error" class="form-error" hidden></p></div>`:`<div class="move-current"><small>当前位置</small>${esc(pathName(e.parent_id))}<br><span class="small-note">换位置请在详情里选择“搬到别处”。</span></div>`}
 ${!place&&!e?'<label class="checkbox"><input type="checkbox" name="is_private">仅自己可见</label>':e?.is_private?'<p class="notice">私人物品</p>':''}
 <div class="field" id="photo-field"><div class="field-label">${place?'柜子 / 位置照片':'物品照片'}<span class="optional">选填</span></div>${place?'<p class="photo-field-hint">拍下柜子全貌、抽屉或收纳箱，照片会直接展示在收纳位置中。</p>':''}<input type="file" id="photo-file" accept="image/*" hidden><div id="photo-preview-area">${e?.photo_key?photoPreview(photoUrl(e)):photoAdd()}</div></div>
 ${!place?`<label class="checkbox"><input type="checkbox" name="is_container" ${e?.is_container?'checked':''}>这是一箱、一袋或收纳盒，可以继续登记里面的物品。</label>`:''}
 <details ${e?'open':''}><summary>补充信息<span class="optional">选填</span></summary>${!place?`<div class="two-fields"><div class="field"><label for="entry-category">物品类别</label><select id="entry-category" name="category"><option value="">未分类</option>${categories.map(c=>`<option ${e?.category===c?'selected':''}>${c}</option>`).join('')}</select></div><div class="field"><label for="entry-owner">属于谁</label><input id="entry-owner" name="owner" maxlength="50" placeholder="例如：爸爸" value="${esc(e?.owner||'')}"></div></div>`:''}<div class="field"><label for="entry-aliases">其他叫法</label><input id="entry-aliases" name="aliases" maxlength="300" placeholder="例如：灰毛衣、针织衫" value="${esc(e?.aliases||'')}"></div><div class="field"><label for="entry-note">备注</label><textarea id="entry-note" name="note" maxlength="1500" placeholder="写下帮助辨认的特征，或者其他想记住的事。">${esc(e?.note||'')}</textarea></div></details>
 <p class="form-error" id="form-error" hidden></p><div class="form-actions"><button type="button" class="button secondary" data-action="close">取消</button><button type="submit" class="button primary">${icon('check')}${e?'保存修改':'保存记录'}</button></div>${!e&&!place?'<label class="checkbox small-note"><input type="checkbox" name="continue">保存后继续登记到同一位置</label>':''}</form>`);
 installPickers();const form=$('#entry-form');
 if(form.elements.is_private){
 const updateScope=()=>{const hidden=!!getEntry(form.elements.parent_id.value)?.is_private;
 if(hidden)form.elements.is_private.checked=true;};
 form.elements.parent_id.addEventListener('change',updateScope);updateScope();
 }form.dataset.originalPhoto=e?.photo_key||'';
 $('#photo-file').addEventListener('change',choosePhoto);form.addEventListener('submit',saveEntry);
}
function photoAdd(){return `<button type="button" class="photo-add" data-action="choose-photo">${icon('camera')}<span>拍照或选择照片</span></button>`;}
function photoPreview(url){return `<img class="photo-preview" data-photo-src="${esc(url)}" alt="待保存的照片"><div class="photo-toolbar"><button type="button" class="inline-link" data-action="choose-photo">${icon('camera')}换一张</button><button type="button" class="inline-link danger" data-action="remove-photo">移除照片</button></div>`;}
async function choosePhoto(event){
 const file=event.target.files[0];if(!file)return;
 if(file.size>25*1024*1024){formError('照片过大，请选择小于 25MB 的照片。');return;}
 try{
  const url=URL.createObjectURL(file);const image=new Image();image.src=url;
  try{await image.decode();const scale=Math.min(1,1600/Math.max(image.naturalWidth,image.naturalHeight));const canvas=document.createElement('canvas');canvas.width=Math.max(1,Math.round(image.naturalWidth*scale));canvas.height=Math.max(1,Math.round(image.naturalHeight*scale));const ctx=canvas.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(image,0,0,canvas.width,canvas.height);selectedPhoto=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',.86));if(!selectedPhoto)throw new Error('照片处理失败');const preview=canvas.toDataURL('image/jpeg',.86);$('#photo-preview-area').innerHTML=photoPreview(preview);$('#entry-form').dataset.removePhoto='';$('#entry-form').dataset.uploadedPhoto='';}
  finally{URL.revokeObjectURL(url);}
 }catch{formError('无法读取这张照片，请换一张 JPG 或 PNG 照片试试。');}
}
function formError(message){const el=$('#form-error');if(el){el.textContent=message;el.hidden=false;el.scrollIntoView({block:'nearest'});}else toast(message);}
async function createEntry(data){
 if(S.demo){const now=new Date().toISOString();const entry={...data,id:crypto.randomUUID(),revision:1,missing:0,created_at:now,updated_at:now};S.entries.unshift(entry);return entry;}
 return (await api('/api/entries',{method:'POST',body:JSON.stringify(data)})).entry;
}
async function updateEntry(e,data){
 if(S.demo){
  if(data.action==='move'){if(data.parent_id===e.id||descendant(data.parent_id,e.id))throw new Error('不能放入自己或自己的内部位置。');if(e.parent_id!==data.parent_id)S.movements.unshift({id:crypto.randomUUID(),entry_id:e.id,entry_name:e.name,from_path:pathName(e.parent_id),to_path:pathName(data.parent_id),actor:'家人',created_at:new Date().toISOString()});e.parent_id=data.parent_id;e.missing=0;}
  else if(data.action==='missing')e.missing=data.missing?1:0;
  else {if(!data.is_container&&S.entries.some(x=>x.parent_id===e.id))throw new Error('里面还有物品，暂时不能取消收纳箱袋。');for(const key of ['name','category','owner','aliases','note','photo_key','is_container'])if(data[key]!==undefined)e[key]=data[key];}
  e.revision++;e.updated_at=new Date().toISOString();return e;
 }
 return (await api('/api/entries/'+e.id,{method:'PATCH',body:JSON.stringify({...data,revision:e.revision})})).entry;
}
async function photoKey(form){
 if(selectedPhoto){if(form.dataset.uploadedPhoto)return form.dataset.uploadedPhoto;if(S.demo)return await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(selectedPhoto);});const data=await api('/api/photos',{method:'POST',body:selectedPhoto,headers:{'Content-Type':'image/jpeg'}});form.dataset.uploadedPhoto=data.key;return data.key;}
 return form.dataset.removePhoto?'':form.dataset.originalPhoto||'';
}
async function saveEntry(event){
 event.preventDefault();if(S.saving)return;const form=event.currentTarget;if(!form.reportValidity())return;
 const fields=new FormData(form);const e=getEntry(form.dataset.edit);const kind=form.dataset.kind;const parent=fields.get('parent_id')||null;
 const data={kind,is_private:e?!!e.is_private:fields.has('is_private'),name:String(fields.get('name')||'').trim(),parent_id:parent,category:String(fields.get('category')||''),owner:String(fields.get('owner')||''),aliases:String(fields.get('aliases')||''),note:String(fields.get('note')||''),is_container:kind==='place'||fields.has('is_container')?1:0};
 if(!data.name){formError('请填写名称。');return;}
 if(!e&&kind==='item'&&!parent){formError('请先新建或选择一个收纳位置。');return;}
 if(!e&&getEntry(parent)?.is_private&&!data.is_private){formError('私人箱袋里只能登记私人物品。');return;}
 const keep=fields.has('continue');S.saving=true;form.querySelectorAll('button').forEach(b=>b.disabled=true);
 try{
  data.photo_key=await photoKey(form);
  if(e)await updateEntry(e,{...data,action:'edit'});else await createEntry(data);
  S.saving=false;closeModal();if(!S.demo)await sync();else render();toast(e?'修改已保存':'已登记：'+data.name);
  if(keep){const previous=S.place;S.place=parent;openEntryForm('item');S.place=previous;$('#entry-form [name=continue]').checked=true;if(data.is_private)$('#entry-form [name=is_private]').checked=true;}
 }catch(err){if(err.status===409)await sync();formError(err.message);}
 finally{S.saving=false;if(document.contains(form))form.querySelectorAll('button').forEach(b=>b.disabled=false);}
}
async function quickSave(){
 const name=$('#quick-name').value.trim();const error=$('#quick-error');if(!name){error.textContent='请填写新位置名称。';error.hidden=false;return;}
 const button=$('[data-action=quick-save]');button.disabled=true;
 try{const p=await createEntry({kind:'place',name,parent_id:$('#quick-parent').value||null,is_container:1});if(!S.demo)S.entries.unshift(p);$('#entry-parent').innerHTML=destinationOptions(null,p.id);$('#quick-parent').innerHTML=destinationOptions(null,p.id,true);for(const el of [$('#entry-parent'),$('#quick-parent')])el.dispatchEvent(new Event('change'));$('#quick-place').hidden=true;$('#quick-name').value='';error.hidden=true;toast('位置已建好，已为您选中。');}
 catch(e){error.textContent=e.message;error.hidden=false;}finally{button.disabled=false;}
}
function openDetail(id){
 const e=getEntry(id);if(!e){toast('这条记录不存在，请刷新后重试。');return;}
 const locationPhotos=ancestors(e.parent_id).reverse().filter(p=>p.photo_key).slice(0,2),photo=photoUrl(e);const moves=S.movements.filter(m=>m.entry_id===id).slice(0,10);const contained=S.entries.filter(x=>x.parent_id===id&&x.kind==='item');
 showModal(e.is_private?'私人物品':'物品详情',`${photo?`<img class="detail-photo" data-photo-src="${esc(photo)}" alt="${esc(e.name)}的照片，点击放大" data-action="view-photo" data-id="${esc(e.id)}">`:e.demoImage?`<div class="demo-image ${e.demoImage==='tools'?'warm':e.demoImage==='document'?'blue':''}">${icon(e.demoImage)}<span class="demo-label">示例插图</span></div>`:''}<h2 class="detail-title">${esc(e.name)}</h2>${e.missing?'<p class="notice orange">家人标记了“这里没找到”，这个位置需要重新确认。</p>':''}
 <div class="location-box"><small>${icon('pin')}放在这里</small><p>${esc(pathName(e.parent_id))}</p><button class="inline-link" data-action="open-place" data-id="${esc(e.parent_id)}">${icon('cabinet')}看看这个位置</button></div>${locationPhotos.length?`<section class="detail-location-photos"><h3>认一认存放位置</h3>${locationPhotos.map(p=>`<figure><figcaption>${esc(pathName(p.id))}</figcaption><button class="location-photo-button" data-action="view-photo" data-id="${esc(p.id)}" data-return-id="${esc(e.id)}" aria-label="放大${esc(p.name)}的位置照片"><img class="location-photo" data-photo-src="${esc(photoUrl(p))}" alt="${esc(p.name)}的位置照片"><span class="photo-enlarge">查看大图</span></button></figure>`).join('')}</section>`:''}<div class="detail-buttons"><button class="button primary" data-action="move" data-id="${esc(e.id)}">${icon('move')}搬到别处</button><button class="button secondary" data-action="edit" data-id="${esc(e.id)}">${icon('edit')}修改信息</button></div>
 <dl class="detail-data">${e.category?`<dt>类别</dt><dd>${esc(e.category)}</dd>`:''}${e.owner?`<dt>属于谁</dt><dd>${esc(e.owner)}</dd>`:''}${e.aliases?`<dt>其他叫法</dt><dd>${esc(e.aliases)}</dd>`:''}${e.note?`<dt>备注</dt><dd>${esc(e.note)}</dd>`:''}<dt>更新于</dt><dd>${fullDate(e.updated_at)}</dd></dl>
 <button class="inline-link" data-action="missing" data-id="${esc(e.id)}">${icon(e.missing?'check':'bell')}${e.missing?'已经找到了，取消待确认':'这里没找到，标记位置待确认'}</button>
 ${e.is_container?`<section class="detail-section"><h3>里面的物品 <span class="count">${contained.length}</span></h3>${contained.length?contained.map(x=>`<button class="inline-link" data-action="detail" data-id="${esc(x.id)}">${esc(x.name)}</button><br>`).join(''):'<p class="small-note">可以只登记整箱，也可以继续补充里面的物品。</p>'}<button class="inline-link" data-action="add-inside" data-id="${esc(e.id)}">${icon('plus')}登记里面的物品</button></section>`:''}
 ${moves.length?`<section class="detail-section"><h3>最近搬动</h3><div class="detail-history">${moves.map(m=>`<p>${esc(m.from_path)}<br>搬到：${esc(m.to_path)}<small>${fullDate(m.created_at)}</small></p>`).join('')}</div></section>`:''}`);
}
function openMove(id){
 const e=getEntry(id);if(!e)return;
 showModal('搬到别处',`<form id="move-form"><div class="move-current"><strong>${esc(e.name)}</strong><small class="section-gap">现在放在</small>${esc(pathName(e.parent_id))}</div><div class="field"><label for="move-parent">要搬到哪里<span class="required">*</span></label><select id="move-parent" ${e.kind==='item'?'required':''}>${destinationOptions(e.id,e.parent_id,e.kind==='place')}</select></div>${e.is_container?'<div class="notice">里面的物品会跟着一起移动，不用逐件修改。</div>':''}<p id="form-error" class="form-error" hidden></p><div class="form-actions"><button type="button" class="button secondary" data-action="detail" data-id="${esc(id)}">返回</button><button class="button primary" type="submit">${icon('check')}确认新位置</button></div></form>`);
 installPickers();$('#move-form').addEventListener('submit',async event=>{
  event.preventDefault();if(S.saving)return;const parent=$('#move-parent').value||null;
  if(e.kind==="item"&&!parent){formError("请先选择收纳位置。");return;}if(parent===e.parent_id){toast('这件东西已经在这里了。');return;}
  S.saving=true;const submit=$('#move-form [type=submit]');submit.disabled=true;
  try{await updateEntry(e,{action:'move',parent_id:parent});S.saving=false;closeModal();if(!S.demo)await sync();else render();toast('新位置已记好。');openDetail(id);}
  catch(err){if(err.status===409)await sync();formError(err.message);}finally{S.saving=false;if(document.contains(submit))submit.disabled=false;}
 });
}
async function markMissing(id){
 const e=getEntry(id);if(!e||S.saving)return;S.saving=true;
 try{await updateEntry(e,{action:'missing',missing:!e.missing});if(!S.demo)await sync();else render();openDetail(id);toast(getEntry(id).missing?'已标记位置待确认。':'已取消待确认。');}
 catch(err){if(err.status===409)await sync();toast(err.message);}finally{S.saving=false;}
}
function viewPhoto(id,returnId=null){const e=getEntry(id);if(!e?.photo_key)return;const back=returnId||(e.kind==='item'?e.id:null);showModal(e.name,`<img class="full-photo" data-photo-src="${esc(photoUrl(e))}" alt="${esc(e.name)}的照片"><button class="inline-link" data-action="${back?'detail':'close'}" data-id="${esc(back||'')}">${back?'返回物品详情':'关闭照片'}</button>`);}
async function exportBackup(button){
 button.disabled=true;const original=button.innerHTML;button.textContent='正在整理备份…';
 try{
  if(!S.demo){const data=await api('/api/state');S.entries=data.entries;S.movements=data.movements;}
  const entries=structuredClone(S.entries);let count=0;
  for(const entry of entries){if(entry.photo_key&&!entry.photo_key.startsWith('data:')){const r=await remote(photoUrl(entry));if(!r.ok)throw new Error('有照片未能下载，备份尚未完成，请重试。');const blob=await r.blob();entry.photo_data=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(blob);});}if(entry.photo_key)count++;}
  const blob=new Blob([JSON.stringify({format:'home-things-v1',exported_at:new Date().toISOString(),demo:S.demo,entries,movements:S.movements},null,2)],{type:'application/json'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='家里有-'+new Date().toLocaleDateString('sv-SE')+'.json';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),10000);toast('备份已生成，包含 '+entries.filter(e=>e.kind==='item').length+' 件物品和 '+count+' 张照片。');
 }catch(e){toast(e.message);}finally{button.disabled=false;button.innerHTML=original;}
}
async function exitDemo(){closeModal();S.demo=false;S.entries=[];S.movements=[];S.q='';S.category='全部';S.place=null;S.page='search';const url=new URL(location.href);url.searchParams.delete('demo');history.replaceState(null,'',url);await bootstrap();}
document.addEventListener('click',async event=>{
 const button=event.target.closest('button,[data-action]');if(!button||button.disabled)return;
 if(button.dataset.page){setPage(button.dataset.page);return;}
 if(button.dataset.category){S.category=button.dataset.category;renderSearch();return;}
 const action=button.dataset.action,id=button.dataset.id;if(!action)return;
 if(S.saving)return;
 if(action==='close')closeModal();
 else if(action==='add-item')openEntryForm('item');
 else if(action==='add-place')openEntryForm('place');
 else if(action==='edit'){const e=getEntry(id);if(e)openEntryForm(e.kind,id);}
 else if(action==='edit-place-photo'){const e=getEntry(id);if(e){openEntryForm(e.kind,id);$('#photo-field').scrollIntoView({block:'center'});$('#photo-file').click();}}
 else if(action==='detail')openDetail(id);
 else if(action==='move')openMove(id);
 else if(action==='missing')await markMissing(id);
 else if(action==='open-place'){closeModal();setPage('places',id||null);}
 else if(action==='add-inside'){const previous=S.place;S.place=id;openEntryForm('item');S.place=previous;}
 else if(action==='toggle-quick')$('#quick-place').hidden=!$('#quick-place').hidden;
 else if(action==='quick-save')await quickSave();
 else if(action==='choose-photo')$('#photo-file').click();
 else if(action==='remove-photo'){selectedPhoto=null;$('#entry-form').dataset.removePhoto='1';$('#entry-form').dataset.uploadedPhoto='';$('#photo-file').value='';$('#photo-preview-area').innerHTML=photoAdd();}
 else if(action==='view-photo')viewPhoto(id,button.dataset.returnId);
 else if(action==='export')await exportBackup(button);
 else if(action==='load-family')await loadFamilyAccess();
 else if(action==='generate-invite')await generateInvite(button);
 else if(action==='copy-invite')await copyInvite();
 else if(action==='revoke-prompt')showModal('移除这台设备？',`<p class="confirm-description">${esc(button.dataset.name)} · ${esc(button.dataset.device)}<br>移除后，这台设备需要重新输入邀请码才能查看或登记物品。</p><div class="form-actions"><button class="button secondary" data-action="close">取消</button><button class="button primary" data-action="revoke-confirm" data-id="${esc(id)}">确认移除</button></div>`);
 else if(action==='revoke-confirm')await revokeDevice(id,button);
 else if(action==='logout-confirm')showModal('退出这台设备？','<p class="confirm-description">退出后，需要重新输入家庭邀请码或用管理员账号登录。</p><div class="form-actions"><button class="button secondary" data-action="close">继续使用</button><button class="button primary" data-action="logout">确认退出</button></div>');
 else if(action==='logout')await logoutDevice(button);
 else if(action==='demo'){demoSeed();S.page='search';S.q='';S.category='全部';render();}
 else if(action==='exit-demo')await exitDemo();
 else if(action==='retry')await bootstrap();
});
$('#add-item').addEventListener('click',()=>{if(S.loading||S.error||(!S.demo&&!S.auth.logged_in)){toast('请先打开物品簿，或选择示例体验。');return;}openEntryForm('item');});
$('#refresh').addEventListener('click',async()=>{if(S.saving)return;if(S.demo){toast('当前为示例体验，记录只用于展示。');return;}await sync();if(!S.error)toast('记录已刷新。');});
$('#exit-demo').addEventListener('click',exitDemo);
$('#close-modal').addEventListener('click',closeModal);
$('#modal').addEventListener('cancel',event=>{if(S.saving)event.preventDefault();});
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&!S.demo&&S.auth.logged_in&&!$('#modal').open&&!S.saving&&Date.now()-lastSync>3000)sync();});
if(S.demo){demoSeed();render();}else bootstrap();

let polling=false
setInterval(async()=>{
 if(polling||document.hidden||S.demo||S.saving||S.loading||!S.auth.logged_in||$('#modal').open||Date.now()-lastSync<12000)return
 polling=true
 const token=access(),start=lastSync
 try{
 const d=await api('/api/state')
 if(start!==lastSync||token!==access()||S.saving||S.demo||$('#modal').open||document.activeElement?.matches('input,textarea,select'))return
 lastSync=Date.now()
 if(JSON.stringify(d.entries)!==JSON.stringify(S.entries)||JSON.stringify(d.movements)!==JSON.stringify(S.movements)){
 S.entries=d.entries;S.movements=d.movements;S.error='';render()
 }
 }catch(e){if(e.status===401&&token===access())await sync()}finally{polling=false}
},15000)

function eligibleDestinations(exclude,placesOnly){
 const moving=getEntry(exclude);
 return S.entries.filter(e=>(e.kind==='place'||(!placesOnly&&e.kind==='item'&&e.is_container&&(!moving||moving.is_private||!e.is_private)))&&(!exclude||!descendant(e.id,exclude)));
}
function installPickers(){
 for(const field of document.querySelectorAll('#entry-parent,#quick-parent,#move-parent')){
  const trigger=document.createElement('button');
  trigger.type='button';trigger.className='pick-trigger';trigger.setAttribute('aria-haspopup','dialog');
  field.required=false;field.hidden=true;field.after(trigger);
  const update=()=>{trigger.textContent=field.selectedOptions[0]?.textContent||'请选择收纳位置';trigger.setAttribute('aria-label',(field.labels[0]?.textContent||'选择位置')+' '+trigger.textContent)};
  field.addEventListener('change',update);update();
  const label=field.labels[0];if(label)label.onclick=ev=>{ev.preventDefault();trigger.click()};
  trigger.onclick=()=>pickDestination(field,trigger);
 }
}
function pickDestination(field,trigger){
 const options=Array.from(field.options);
 const valid=new Set(options.map(o=>o.value));
 const entries=S.entries.filter(e=>valid.has(e.id)).sort((a,b)=>a.name.localeCompare(b.name,'zh-CN'));
 const root=options[0].textContent.includes('最上层');
 const boxes=entries.filter(e=>e.kind==='item');
 let box=getEntry(field.value)?.kind==='item',here=null;
 const dlg=document.createElement('dialog');
 dlg.className='pick-dialog';
 dlg.setAttribute('aria-label','选择收纳位置');
 dlg.innerHTML='<div class="modal-header"><h2>选择收纳位置</h2><button type="button" class="inline-link" data-close>取消</button></div><div class="pick-inner"><div class="pick-tabs" hidden><button type="button">位置</button><button type="button">箱袋</button></div><input type="search" placeholder="搜索房间、柜子或抽屉" aria-label="搜索位置"><div class="pick-path"></div><div class="pick-list"></div></div>';
 document.body.append(dlg);
 const q=dlg.querySelector('input'),path=dlg.querySelector('.pick-path'),list=dlg.querySelector('.pick-list'),tabs=dlg.querySelector('.pick-tabs');
 tabs.hidden=root||!boxes.length;
 const choose=id=>{field.value=id;field.dispatchEvent(new Event('change',{bubbles:true}));dlg.close()};
 function button(parent,label,fn,cls=''){
  const b=document.createElement('button');b.type='button';b.textContent=label;b.className=cls;b.onclick=fn;parent.append(b);return b
 }
 function draw(){
  const term=q.value.trim().toLowerCase();
  path.replaceChildren();list.replaceChildren();list.scrollTop=0;
  q.placeholder=box?'搜索箱袋名称':'搜索房间、柜子或抽屉';
  Array.from(tabs.children).forEach((b,i)=>{b.setAttribute('aria-pressed',String(box===!!i));b.onclick=()=>{box=!!i;here=null;q.value='';draw()}});
  const places=entries.filter(e=>e.kind==='place');
  const placeIds=new Set(places.map(x=>x.id)),parents=new Set(places.map(x=>x.parent_id));const parent=e=>placeIds.has(e.parent_id)?e.parent_id:null;
  if(!term&&!box){
   if(here)button(path,'‹ 上一级',()=>{here=parent(getEntry(here));draw()},'inline-link');
   const crumb=document.createElement('strong');crumb.textContent=here?pathName(here):'我的家';path.append(crumb);
   if(here||root)button(path,here?'选这里 · '+getEntry(here).name:'选我的家（最上层）',()=>choose(here||''),'pick-current');
  }
  const rows=(box?boxes:places).filter(e=>term?pathName(e.id).toLowerCase().includes(term):box||parent(e)===here);
  for(const e of rows){
   const deeper=!term&&!box&&parents.has(e.id);
   const b=button(list,e.name,()=>{if(deeper){here=e.id;draw()}else choose(e.id)},deeper?'pick-deeper':'');
   if(term||box){const sub=document.createElement('small');sub.textContent=pathName(e.parent_id);b.append(sub)}
   if(field.value===e.id)b.setAttribute('aria-current','true')
  }
  if(!rows.length)list.textContent=term?'没有找到，换个名称试试。':'还没有收纳位置，请先新建。';
 }
 q.oninput=draw;dlg.querySelector('[data-close]').onclick=()=>dlg.close();
 dlg.onclose=()=>{dlg.remove();trigger.focus()};draw();dlg.showModal()
}

