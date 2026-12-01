// Dynamic search endpoint for GitHub-listed 4–5-star online_video resources marked reachable or restricted.
// Existing legacy p01-p47 mappings are retained for compatibility with older pages.
const LEGACY_SITES = {"p01": {"host": "www.kankanya.me"}, "p02": {"host": "ys.cxkjg.cn"}, "p03": {"host": "tv.lxyy.club"}, "p04": {"host": "www.kanmovie.com"}, "p05": {"host": "www.kkys14.com"}, "p06": {"host": "zip0.com"}, "p07": {"host": "juok3.top"}, "p08": {"host": "www.juzong01.me"}, "p09": {"host": "jianyunys.com"}, "p10": {"host": "4k01.pianku.online"}, "p11": {"host": "www.77dpw.vip"}, "p12": {"host": "www.didahd.xyz"}, "p13": {"host": "zhuiying3.cc"}, "p14": {"host": "wbbb1.com"}, "p15": {"host": "www.kxyy1.cc"}, "p16": {"host": "dhvideo.cc"}, "p17": {"host": "fdzys.com"}, "p18": {"host": "www.lsjys11.com"}, "p19": {"host": "www.duse0.com"}, "p20": {"host": "www.hhkan2.com"}, "p21": {"host": "ddmf.net"}, "p22": {"host": "www.appmovie.art"}, "p23": {"host": "www.aeete.com"}, "p24": {"host": "dyrs.tv"}, "p25": {"host": "www.netflixgc.com"}, "p26": {"host": "www.ppnix.com"}, "p28": {"host": "kuhh4jo.com"}, "p29": {"host": "www.937tv.vip"}, "p30": {"host": "gaze.red"}, "p31": {"host": "yingxivod.com"}, "p32": {"host": "skr.skr1.cc"}, "p33": {"host": "www.aipan.me"}, "p34": {"host": "zndy.top"}, "p35": {"host": "naifei.fyi"}, "p36": {"host": "bubuzhuiju.com"}, "p37": {"host": "www.ymck.pro"}, "p38": {"host": "www.dbku.tv"}, "p39": {"host": "iyf.tv"}, "p40": {"host": "libviobd.com"}, "p41": {"host": "novipnoad.org"}, "p42": {"host": "www.sotvla.cc"}, "p43": {"host": "www.4kvm.cc"}, "p44": {"host": "www1.aikanbot.com"}, "p45": {"host": "www.nfyingshi.com"}, "p46": {"host": "www.czzymovie.com"}, "p47": {"host": "jisuzhuiju.com"}};
let catalogCache = null;
let catalogCacheAt = 0;
let catalogPromise = null;
const CACHE_MS = 5 * 60 * 1000;
const clean = (s) => String(s || '').replace(/<script[\s\S]*?<\/script>/gi,' ')
  .replace(/<style[\s\S]*?<\/style>/gi,' ').replace(/<[^>]+>/g,' ')
  .replace(/&nbsp;|&#160;/gi,' ').replace(/&amp;/gi,'&')
  .replace(/&quot;/gi,'"').replace(/&#39;|&apos;/gi,"'")
  .replace(/&lt;/gi,'<').replace(/&gt;/gi,'>').replace(/\s+/g,' ').trim();
const norm = (s) => clean(s).toLowerCase().replace(/[\s\p{P}\p{S}]/gu,'');
function isDetailPath(path) {
  if (/search|category|list|tag|topic|index\.php\/vod\/search|\/index\.php\/?$/i.test(path)) return false;
  return /\/(voddetail|detail|vodplay|play|movie|film|video|detailinfo)(\/|[-_])/i.test(path)
    || /\/(?:vod|video|movie|film)\/(?:detail\/)?[^/]+\.html?$/i.test(path)
    || /\/(?:vod|video|movie)\/detail\/id\//i.test(path)
    || /\/(?:item|subject)\/[a-z0-9_-]+\/?$/i.test(path);
}
function sameSiteHost(a,b) {
  const x=String(a||'').toLowerCase(), y=String(b||'').toLowerCase();
  return x===y || x.endsWith('.'+y) || y.endsWith('.'+x);
}
function findResult(html, baseUrl, allowedHost, query) {
  const qn=norm(query); const re=/<a\b([^>]*)>([\s\S]*?)<\/a>/gi; let m;
  while((m=re.exec(html))!==null){
    const attrs=m[1]||'', body=m[2]||'';
    const hrefMatch=attrs.match(/\bhref\s*=\s*["']([^"'#]+)["']/i);
    if(!hrefMatch)continue;
    const titleAttr=(attrs.match(/\btitle\s*=\s*["']([^"']+)["']/i)||[])[1]||'';
    const aria=(attrs.match(/\baria-label\s*=\s*["']([^"']+)["']/i)||[])[1]||'';
    const dataTitle=(attrs.match(/\bdata-(?:title|name)\s*=\s*["']([^"']+)["']/i)||[])[1]||'';
    const title=clean(titleAttr||aria||dataTitle||body);
    if(!title||!qn||!norm(title).includes(qn))continue;
    let url;try{url=new URL(hrefMatch[1],baseUrl)}catch{continue}
    if(url.protocol!=='https:'&&url.protocol!=='http:')continue;
    if(!sameSiteHost(url.hostname,allowedHost))continue;
    if(!isDetailPath(url.pathname))continue;
    return {title,url:url.href};
  }
  return null;
}

function discoverGetSearchUrl(html, baseUrl, query) {
  const forms = html.match(/<form\b[^>]*>[\s\S]*?<\/form>/gi) || [];
  for (const form of forms) {
    const opening = (form.match(/<form\b[^>]*>/i) || [''])[0];
    const method = ((opening.match(/\bmethod\s*=\s*[\"']?([^\s\"'>]+)/i) || [])[1] || 'get').toLowerCase();
    if (method !== 'get') continue;
    const inputs = [...form.matchAll(/<(?:input|textarea)\b([^>]*)>/gi)].map(m => m[1] || '');
    let field = null;
    const hidden = [];
    for (const attrs of inputs) {
      const name = ((attrs.match(/\bname\s*=\s*[\"']?([^\s\"'>]+)/i) || [])[1] || '').trim();
      const type = ((attrs.match(/\btype\s*=\s*[\"']?([^\s\"'>]+)/i) || [])[1] || '').toLowerCase();
      const value = ((attrs.match(/\bvalue\s*=\s*[\"']([^\"']*)[\"']/i) || [])[1] || '');
      if (name && type === 'hidden') hidden.push([name,value]);
      if (name && !field && (/^(wd|keyword|keywords|searchword|q|query|search|s)$/i.test(name) || type === 'search')) field = name;
    }
    if (!field) continue;
    const action = ((opening.match(/\baction\s*=\s*[\"']([^\"']*)[\"']/i) || [])[1] || '').trim();
    try {
      const url = new URL(action || baseUrl, baseUrl);
      for (const [name,value] of hidden) if (name && !url.searchParams.has(name)) url.searchParams.set(name,value);
      url.searchParams.set(field, query);
      return url.href;
    } catch {}
  }
  return null;
}

// These six have already been confirmed by the user. Keep their existing route logic unchanged.
const CONFIRMED_SEARCH_IDS = new Set([
  'kankanya','dbku','4kvm-cc-18','tv-lxyy-club-36','yingxivod-com-53','dhvideo'
]);

// Protect the user's already-confirmed platforms across both current catalog IDs
// and the legacy p01-p47 IDs used by the deployed front end. New search handling
// below is deliberately limited to every other platform.
function isProtectedSite(id, host) {
  const h = String(host || '').toLowerCase();
  return CONFIRMED_SEARCH_IDS.has(id) ||
    ['p01','p03','p09','p16','p31','p38','p42','p43'].includes(id) ||
    ['www.kankanya.me','tv.lxyy.club','jianyunys.com','jisuzhuiju.com',
     'dhvideo.cc','yingxivod.com','www.dbku.tv','www.sotvla.cc','www.4kvm.cc']
      .some(domain => sameSiteHost(h, domain));
}

// Site-specific route families for the remaining reachable platforms. The homepage GET form
// is attempted first; these are fallback patterns, not assumed-success links.
const SITE_SEARCH_ROUTES = {
  'sotvla': (e) => [`/search.php?q=${e}`],
  'ai-movie': (e) => [`/vodsearch/${e}----------.html`,`/search?wd=${e}`,`/search?keyword=${e}`],
  'auete-video': (e) => [`/vodsearch/${e}----------.html`,`/vodsearch/${e}.html`,`/index.php/vod/search.html?wd=${e}`,`/search?wd=${e}`],
  'dyrs': (e) => [`/vodsearch/${e}----------.html`,`/vodsearch/${e}.html`,`/index.php/vod/search.html?wd=${e}`,`/search?wd=${e}`],
  'nfyingshi': (e) => [`/search?keyword=${e}`,`/search?wd=${e}`,`/vodsearch/${e}----------.html`,`/index.php/vod/search.html?wd=${e}`],
  'ppnix': (e) => [`/cn/search?keyword=${e}`,`/cn/search?q=${e}`,`/search?keyword=${e}`,`/search?q=${e}`],
  'aikanbot': (e) => [`/search?wd=${e}`,`/search?keyword=${e}`,`/vodsearch/${e}----------.html`,`/index.php/vod/search.html?wd=${e}`],
  'fdzys': (e) => [`/vodsearch/${e}----------.html`,`/vodsearch/${e}.html`,`/index.php/vod/search.html?wd=${e}`,`/search?wd=${e}`],
  'sa-video': (e) => [`/search?keyword=${e}`,`/search?wd=${e}`,`/search?q=${e}`,`/movie/search?keyword=${e}`],
  'zndy': (e) => [`/search?q=${e}`,`/search?wd=${e}`,`/search?keyword=${e}`,`/vodsearch/${e}----------.html`],
  'jianyunys': () => [],
  '66-dapianwang': (e) => [`/vodsearch/${e}----------.html`,`/vodsearch/${e}.html`,`/index.php/vod/search.html?wd=${e}`,`/search?wd=${e}`],
  'zip0': (e) => [`/search?q=${e}`,`/search?keyword=${e}`,`/search?query=${e}`,`/?s=${e}`],
  'kanmovie-com-34': (e) => [`/vodsearch/${e}----------.html`,`/vodsearch/${e}.html`,`/index.php/vod/search.html?wd=${e}`,`/search?wd=${e}`],
  'ys-cxkjg-cn-39': (e) => [`/vodsearch/${e}----------.html`,`/vodsearch/${e}.html`,`/index.php/vod/search.html?wd=${e}`,`/search?wd=${e}`]
};

function searchCandidates(id, host, q) {
  const e=encodeURIComponent(q);
  const common=[`/vodsearch/${e}----------.html`,`/vodsearch/${e}.html`,`/index.php/vod/search.html?wd=${e}`,`/search/-------------.html?wd=${e}`,`/search.php?searchword=${e}`,`/search?wd=${e}`,`/search?keyword=${e}`,`/?s=${e}`];
  if (CONFIRMED_SEARCH_IDS.has(id)) {
    if(id==='kankanya'||host.toLowerCase()==='www.kankanya.me') return [`/search/-------------.html?wd=${e}`,`/vodsearch/${e}----------.html`,`/vodsearch/${e}.html`,`/index.php/vod/search.html?wd=${e}`];
    return common;
  }
  if (SITE_SEARCH_ROUTES[id]) return SITE_SEARCH_ROUTES[id](e);
  return common;
}

function isUsableSearchPage(finalUrl, wasFormAction=false) {
  const u = new URL(finalUrl);
  const path = u.pathname.toLowerCase();
  const params = [...u.searchParams.keys()].map(x=>x.toLowerCase());
  const hasSearchParam = params.some(x=>/^(wd|keyword|keywords|searchword|q|query|search|s)$/.test(x));
  const isHome = (path==='/' || path==='/index.html') && !hasSearchParam;
  if (isHome) return false;
  return /search|vodsearch|find|query/i.test(path) || hasSearchParam;
}
async function loadCatalog(){
  if(catalogCache&&Date.now()-catalogCacheAt<CACHE_MS)return catalogCache;
  if(catalogPromise)return catalogPromise;
  catalogPromise=(async()=>{
    const base='https://raw.githubusercontent.com/laoma528/awesome-zhuiju-free/main/';
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),2500);
    try{
      const [rr,ar]=await Promise.all([
        fetch(base+'resources/resources.json',{signal:controller.signal,headers:{'accept':'application/json'}}),
        fetch(base+'reports/availability.json',{signal:controller.signal,headers:{'accept':'application/json'}})
      ]);
      if(!rr.ok||!ar.ok)throw new Error('catalog_unavailable');
      const [resources,availability]=await Promise.all([rr.json(),ar.json()]);
      const states=new Map((availability.results||[]).map(x=>[x.resource_id,x]));
      const map=new Map();
      for(const r of (resources.resources||[])){
        const check=states.get(r.id);
        const score=r.scores||{};
        const ratingValues=['more','speed','clean','stable'].map(key=>Number(score[key]));
        const recommendation=ratingValues.every(Number.isFinite)?Math.round(ratingValues.reduce((sum,value)=>sum+value,0)/ratingValues.length):0;
        if(r.category!=='online_video'||!['reachable','restricted'].includes(check?.status)||recommendation<4||r.id==='tdgo')continue;
        try{const u=new URL(r.url);if(!/^https?:$/.test(u.protocol))continue;let final=u;try{if(check.final_url)final=new URL(check.final_url)}catch{}map.set(r.id,{host:u.hostname,origin:final.origin,home:final.href,name:r.name});}catch{}
      }
      catalogCache=map;catalogCacheAt=Date.now();return map;
    }finally{clearTimeout(timer);catalogPromise=null;}
  })();
  return catalogPromise;
}
function json(statusCode,payload){return new Response(JSON.stringify(payload),{status:statusCode,headers:{'content-type':'application/json; charset=utf-8','cache-control':'no-store'}})}
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const params = Object.fromEntries(url.searchParams.entries());
  const id=String(params.site||''); const q=String(params.q||'').trim();
  if(!q||q.length>80)return json(400,{result:null,error:'invalid_query'});
  if(id==='tdgo')return json(404,{result:null,error:'site_removed'});
  let site=null;
  try{
    const catalog=await loadCatalog();
    site=catalog.get(id)||null;
  }catch(e){
    // If GitHub is temporarily unavailable, retain compatibility with the locally confirmed legacy snapshot.
    if(LEGACY_SITES[id]){const host=LEGACY_SITES[id].host;site={host,origin:`https://${host}`,home:`https://${host}/`,name:id};}
    else return json(503,{result:null,error:'catalog_unavailable'});
  }
  // Legacy IDs remain usable only if the corresponding current resource still meets the 4–5-star and reachable/restricted rules.
  if(!site&&LEGACY_SITES[id]){
    const catalog=await loadCatalog().catch(()=>null);
    if(catalog){
      const legacyHost=LEGACY_SITES[id].host.toLowerCase();
      site=[...catalog.values()].find(x=>x.host.toLowerCase()===legacyHost)||null;
    }
  }
  if(!site)return json(404,{result:null,error:'site_not_reachable_or_unknown'});
  const {host,origin:catalogOrigin}=site;
  const origin=(id==='jianyunys'||host.toLowerCase()==='jianyunys.com')?'https://jisuzhuiju.com':catalogOrigin;

  // PPNIX 的真实搜索返回地址由用户确认：/cn/search/片名--.html。
  if(id==='ppnix'||id==='p26'||host.toLowerCase()==='www.ppnix.com'||host.toLowerCase()==='ppnix.com'){
    const resultUrl=new URL('/cn/search/'+encodeURIComponent(q)+'--.html',origin);
    return json(200,{result:{title:q,url:resultUrl.href,type:'search',label:'打开站内搜索结果 ↗'}});
  }

  // SOTVLA's real search-results URL was confirmed directly by the user.
  // Return that exact browser destination instead of server-fetching it: the
  // server-side request can be redirected or served a homepage by anti-bot logic.
  if(id==='sotvla'||id==='p42'||host.toLowerCase()==='www.sotvla.cc'){
    const resultUrl=new URL('/search.php',origin);
    resultUrl.searchParams.set('q',q);
    return json(200,{result:{title:q,url:resultUrl.href,type:'search',label:'打开站内搜索结果 ↗'}});
  }

  // 电影人生的真实搜索返回地址由用户确认，搜索词放入 name 参数。
  if(id==='dyrs'||id==='p24'||host.toLowerCase()==='dyrs.tv'){
    const resultUrl=new URL('https://viprs4.cc/s.html');
    resultUrl.searchParams.set('attack_key','110');
    resultUrl.searchParams.set('name',q);
    resultUrl.searchParams.set('sion_id','6b0f54c4ca119aaf864a3fff');
    return json(200,{result:{title:q,url:resultUrl.href,type:'search',label:'打开站内搜索结果 ↗'}});
  }

  // 爱壹帆的真实搜索地址已由用户在站内搜索确认：/search/片名。
  if(id==='iyf'||id==='p39'||host.toLowerCase()==='iyf.tv'||host.toLowerCase()==='www.iyf.tv'){
    const resultUrl=new URL('/search/'+encodeURIComponent(q),origin);
    return json(200,{result:{title:q,url:resultUrl.href,type:'search',label:'打开站内搜索结果 ↗'}});
  }

  // 注视影视的真实搜索地址已由用户在站内搜索确认：/filter?search=关键词。
  if(id==='gaze-red'||id==='p30'||host.toLowerCase()==='gaze.red'){
    const resultUrl=new URL('/filter',origin);
    resultUrl.searchParams.set('search',q);
    return json(200,{result:{title:q,url:resultUrl.href,type:'search',label:'打开站内搜索结果 ↗'}});
  }

  // 多多影视的真实搜索地址已由用户在站内搜索确认：/search?q=关键词。
  // 直接把这个地址交给浏览器打开，避免服务端探测时被重定向到主页。
  if(id==='duoduo-yingshi'){
    const resultUrl=new URL('/search',origin);
    resultUrl.searchParams.set('q',q);
    return json(200,{result:{title:q,url:resultUrl.href,type:'search',label:'打开站内搜索结果 ↗'}});
  }

  const paths=searchCandidates(id,host,q);
  let searchPageFallback=null;
  let discoveredUrl=null;

  // For platforms outside the six user-confirmed adapters, inspect the real homepage
  // search form first. This avoids guessing a route that may return 404.
  if(!CONFIRMED_SEARCH_IDS.has(id)){
    const homeController=new AbortController();const homeTimer=setTimeout(()=>homeController.abort(),2200);
    try{
      const homeUrl=(id==='jianyunys'||host.toLowerCase()==='jianyunys.com')?origin+'/':(site.home||origin+'/');
      const home=await fetch(homeUrl,{method:'GET',redirect:'follow',signal:homeController.signal,
        headers:{'user-agent':'Mozilla/5.0 (compatible; MovieSearchDirectory/1.0)','accept':'text/html,application/xhtml+xml'}});
      const ct=home.headers.get('content-type')||'';
      if(home.ok&&(!ct||/html|text/i.test(ct))){
        const html=await home.text();
        const finalHomeUrl=home.url||origin+'/';
        // Jianyun redirects to jisuzhuiju.com. Its homepage already exposes hot titles
        // (including titles such as 八仙), so inspect real homepage detail links first.
        // This avoids missing a title simply because the site's search form is JS-driven
        // or its search endpoint behaves differently from the homepage listing.
        if(id==='p09'||id==='jianyunys'||host.toLowerCase()==='jianyunys.com'){
          let finalHost=origin;
          try{finalHost=new URL(finalHomeUrl).hostname}catch{}
          const homeResult=findResult(html,finalHomeUrl,finalHost,q);
          if(homeResult)return json(200,{result:{...homeResult,type:'detail',label:'打开影片详情页 ↗'}});
        }
        // 爱电影首页会直接展示最新电视剧。先从真实首页卡片中匹配片名，
        // 返回站内真实详情链接；避免猜测搜索路由后被站点重定向或漏掉结果。
        if(id==='ai-movie'||id==='p28'||host.toLowerCase()==='kuhh4jo.com'){
          let finalHost=host;
          try{finalHost=new URL(finalHomeUrl).hostname}catch{}
          const homeResult=findResult(html,finalHomeUrl,finalHost,q);
          if(homeResult)return json(200,{result:{...homeResult,title:q,type:'detail',label:'打开影片详情页 ↗'}});
        }
        discoveredUrl=discoverGetSearchUrl(html,finalHomeUrl,q);
      }
    }catch{}finally{clearTimeout(homeTimer)}
  }

  // For other platforms, a real GET search form is stronger evidence than a guessed
  // route. Send the exact form destination to the user's browser directly. Do not
  // server-fetch it first: some sites redirect server requests to their homepage or
  // block server-side requests while the same URL works in a normal browser.
  if(discoveredUrl && id!=='duoduo-yingshi' && !isProtectedSite(id, host)) {
    try {
      const formUrl = new URL(discoveredUrl);
      if (sameSiteHost(formUrl.hostname, host) && isUsableSearchPage(formUrl.href, true)) {
        return json(200,{result:{title:q,url:formUrl.href,type:'search',label:'打开站内搜索结果 ↗'}});
      }
    } catch {}
  }

  const targets=[];
  if(discoveredUrl && id!=='duoduo-yingshi')targets.push({url:discoveredUrl,form:true});
  for(const path of paths){
    try{const u=new URL(path,origin);if(!targets.some(x=>x.url===u.href))targets.push({url:u.href,form:false});}catch{}
  }
  for(const target of targets){
    const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),1500);
    try{
      const response=await fetch(target.url,{method:'GET',redirect:'follow',signal:controller.signal,
        headers:{'user-agent':'Mozilla/5.0 (compatible; MovieSearchDirectory/1.0)','accept':'text/html,application/xhtml+xml'}});
      if(!response.ok)continue;
      const finalUrl=new URL(response.url);
      const type=response.headers.get('content-type')||'';
      if(type&&!/html|text/i.test(type))continue;
      const html=await response.text();
      const result=findResult(html,response.url,finalUrl.hostname,q);
      if(result)return json(200,{result:{...result,type:'detail',label:'打开影片详情页 ↗'}});
      // A guessed route is accepted only when both the requested and final URLs
      // remain on a recognizable search path. Never turn a homepage redirect into
      // a successful search card, and open the requested URL rather than a possibly
      // misleading server-side redirect destination.
      const requestedUrl = new URL(target.url);
      const finalPath = finalUrl.pathname.toLowerCase();
      const requestedPath = requestedUrl.pathname.toLowerCase();
      const finalLooksSearch = /search|vodsearch|find|query/i.test(finalPath);
      const requestedLooksSearch = /search|vodsearch|find|query/i.test(requestedPath);
      const redirectedHome = finalPath === '/' || finalPath === '/index.html';
      if(!searchPageFallback && !redirectedHome && finalLooksSearch && requestedLooksSearch &&
         sameSiteHost(finalUrl.hostname, host)) {
        searchPageFallback={title:q,url:requestedUrl.href,type:'search'};
      }
    }catch(e){
      // A blocked or timed-out platform does not prevent other platform searches.
    }finally{clearTimeout(timer)}
  }
  return json(200,{result:searchPageFallback});
};
