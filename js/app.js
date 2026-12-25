(() => {
'use strict';
const $ = id => document.getElementById(id);
const TODO_KEY='lenovo-dashboard-todos-v2';
const SETTINGS_KEY='lenovo-dashboard-settings-v2';
const WEATHER_KEY='lenovo-dashboard-weather-v1';
const MARKET_KEY='lenovo-dashboard-market-v1';
const WEATHER_INTERVAL=30*60*1000;
const MARKET_INTERVAL=30*60*1000;
const weatherText={0:'Jasno',1:'Prevažne jasno',2:'Polooblačno',3:'Zamračené',45:'Hmla',48:'Mrznúca hmla',51:'Slabé mrholenie',53:'Mrholenie',55:'Silné mrholenie',61:'Slabý dážď',63:'Dážď',65:'Silný dážď',71:'Slabé sneženie',73:'Sneženie',75:'Silné sneženie',80:'Prehánky',81:'Prehánky',82:'Silné prehánky',95:'Búrka',96:'Búrka',99:'Silná búrka'};
const weatherIcons={0:'☀',1:'☀',2:'◐',3:'☁',45:'≋',48:'≋',51:'☂',53:'☂',55:'☂',61:'☂',63:'☂',65:'☂',71:'❄',73:'❄',75:'❄',80:'☂',81:'☂',82:'☂',95:'ϟ',96:'ϟ',99:'ϟ'};
function read(key,fallback){try{const value=JSON.parse(localStorage.getItem(key));return value===null?fallback:value}catch(e){return fallback}}
function write(key,value){try{localStorage.setItem(key,JSON.stringify(value))}catch(e){}}
let settings=read(SETTINGS_KEY,{});
const BUILT_IN_ITICK_TOKEN=typeof window.ITICK_API_TOKEN==='string'?window.ITICK_API_TOKEN:'';
let weatherData=read(WEATHER_KEY,null);
let marketData=read(MARKET_KEY,null);
let wakeLock=null;
let weatherTimer=null;
let marketTimer=null;
let detailTimer=null;
let toastTimer=null;
let longPressTimer=null;
let suppressNextClick=false;
let lowBatteryNotified=false;
let marketPoints=[];
let marketStatusData=null;
let activeDetail=null;
let lastWeatherAt=0;
let lastMarketAt=0;
let lastInteraction=Date.now();
let lastMarketRequest=0;
let lastWeatherRequest=0;

function showToast(message){
 const el=$('toast');el.textContent=message;el.classList.add('show');
 clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove('show'),2600);
}
function formatTime(value){
 if(!value)return '—';
 const d=new Date(value);
 return d.toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit'});
}
function formatDate(value,opts){
 return new Date(value).toLocaleDateString('sk-SK',opts||{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}
function setConnection(){
 const online=navigator.onLine;
 $('systemConnection').textContent=online?'Online':'Offline';
}
function updateClock(){
 const now=new Date();
 $('clock').textContent=now.toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit',hour12:false});
 $('dateLabel').textContent=formatDate(now,{weekday:'long',day:'numeric',month:'long',year:'numeric'});
}
updateClock();
setInterval(updateClock,15000);

function todos(){const current=read(TODO_KEY,null);if(current!==null)return current;const legacy=read('lenovo-dashboard-todos-v1',[]);write(TODO_KEY,legacy);return legacy}
function saveTodos(items){write(TODO_KEY,items);renderTodos()}
function makeTodoRow(item,expanded){
 const row=document.createElement('div');row.className='todo-row'+(item.done?' done':'');
 const check=document.createElement('input');check.type='checkbox';check.className='todo-check';check.checked=!!item.done;check.setAttribute('aria-label','Označiť úlohu ako dokončenú');
 check.addEventListener('change',()=>{const items=todos();const target=items.find(x=>x.id===item.id);if(target)target.done=check.checked;saveTodos(items);if($('todoOverlay').hidden===false)renderAllTodos()});
 const label=document.createElement('span');label.className='todo-text';label.textContent=item.text;
 const del=document.createElement('button');del.type='button';del.className='delete-task';del.textContent='×';del.setAttribute('aria-label','Vymazať úlohu');
 del.addEventListener('click',()=>{if(!window.confirm('Naozaj chceš vymazať túto úlohu?'))return;saveTodos(todos().filter(x=>x.id!==item.id));if($('todoOverlay').hidden===false)renderAllTodos()});
 row.append(check,label,del);return row;
}
function renderTodos(){
 const items=todos();const root=$('todoList');root.replaceChildren();
 $('todoCount').textContent=items.filter(x=>!x.done).length;
 items.slice(0,4).forEach(item=>root.append(makeTodoRow(item,false)));
 if(items.length>4){
  $('showAllTodos').hidden=false;
  $('showAllTodos').textContent='Zobraziť všetky ('+items.length+')';
 }else $('showAllTodos').hidden=true;
 if(!items.length){const empty=document.createElement('div');empty.className='todo-row';empty.textContent='Zatiaľ bez úloh';empty.style.color='var(--muted)';root.append(empty)}
}
function renderAllTodos(){
 const root=$('allTodoList');root.replaceChildren();
 const items=todos();
 if(!items.length){const empty=document.createElement('p');empty.className='setting-note';empty.textContent='Zatiaľ tu nemáš žiadne úlohy.';root.append(empty);return}
 items.forEach(item=>root.append(makeTodoRow(item,true)));
}
$('todoForm').addEventListener('submit',e=>{
 e.preventDefault();const input=$('todoInput'),value=input.value.trim();if(!value)return;
 const items=todos();items.unshift({id:Date.now()+Math.random(),text:value,done:false});
 saveTodos(items);input.value='';input.blur();
});
$('showAllTodos').addEventListener('click',()=>{renderAllTodos();openOverlay('todoOverlay')});
renderTodos();

function openOverlay(id){
 closeOverlays();$(id).hidden=false;activeDetail=id==='settingsOverlay'?null:id;
 if(id==='weatherOverlay'||id==='marketOverlay'||id==='todoOverlay')resetDetailTimer();
}
function closeOverlays(){
 ['settingsOverlay','weatherOverlay','marketOverlay','todoOverlay'].forEach(id=>$(id).hidden=true);
 activeDetail=null;clearTimeout(detailTimer);
}
document.querySelectorAll('[data-close]').forEach(button=>button.addEventListener('click',closeOverlays));
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeOverlays()});
document.querySelectorAll('.tab').forEach(button=>button.addEventListener('click',()=>{
 document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
 document.querySelectorAll('.settings-page').forEach(x=>x.classList.remove('active'));
 button.classList.add('active');$(button.getAttribute('data-tab')).classList.add('active');
}));
function openSettings(){
 closeOverlays();
 $('marketApiKey').value=BUILT_IN_ITICK_TOKEN||settings.marketApiKey||'';
 $('themeSelect').value=settings.theme||'auto';
 $('systemBattery').textContent=$('batteryText').textContent;
 $('wakeStatus').textContent=wakeLock?'Aktívny':'Podľa podpory prehliadača';
 $('locationStatus').textContent=settings.coords?'Používa sa posledná uložená poloha.':'Poloha zatiaľ nebola načítaná.';
 $('marketApiStatus').textContent=marketData?'Posledné dáta: '+formatTime(marketData.updatedAt):'Trhové dáta čakajú na nastavenie zdroja.';
 document.querySelectorAll('.tab').forEach(x=>x.classList.remove('active'));
 document.querySelectorAll('.settings-page').forEach(x=>x.classList.remove('active'));
 document.querySelector('.tab[data-tab="weatherSettings"]').classList.add('active');
 $('weatherSettings').classList.add('active');
 openOverlay('settingsOverlay');
}
$('saveMarketKey').addEventListener('click',()=>{
 settings.marketApiKey=$('marketApiKey').value.trim();write(SETTINGS_KEY,settings);
 $('marketApiStatus').textContent=settings.marketApiKey?'API kľúč uložený v tomto zariadení.':'API kľúč bol vymazaný.';
 if(settings.marketApiKey)loadMarket(true);
 showToast('Nastavenie trhu uložené.');
});
$('themeSelect').addEventListener('change',()=>{
 settings.theme=$('themeSelect').value;write(SETTINGS_KEY,settings);applyTheme();
});
$('locateBtn').addEventListener('click',()=>locate(true));

function showSettingsOnLongPress(){
 openSettings();
}
const dashboard=$('dashboard');
dashboard.addEventListener('pointerdown',e=>{
 if(e.target.closest('input,select,a,.overlay,.todo-form button,.show-all,.delete-task'))return;
 clearTimeout(longPressTimer);
 longPressTimer=setTimeout(()=>{suppressNextClick=true;setTimeout(()=>{suppressNextClick=false},500);showSettingsOnLongPress()},750);
});
['pointerup','pointercancel','pointerleave'].forEach(type=>dashboard.addEventListener(type,()=>clearTimeout(longPressTimer)));
dashboard.addEventListener('contextmenu',e=>{e.preventDefault();openSettings()});

function setFreshness(id,stale){
 const el=$(id);el.classList.toggle('stale',!!stale);
}
function weatherAgeLabel(at){
 if(!at)return 'Bez dát';
 const age=Math.max(0,Math.round((Date.now()-at)/60000));
 return age<1?'Aktuálne':age+' min';
}
function renderWeather(data,stale){
 if(!data)return;
 const c=data.current||{};
 const code=Number(c.weather_code);
 $('weatherLocation').textContent=data.city||'Vaša lokalita';
 $('temperature').textContent=Math.round(Number(c.temperature_2m))+'°';
 $('weatherDescription').textContent=weatherText[code]||'Aktuálne počasie';
 $('weatherSymbol').textContent=weatherIcons[code]||'☁';
 $('feelsLike').textContent=Math.round(Number(c.apparent_temperature))+'°C';
 const hourly=data.hourly||{};
 const currentTime=c.time||'';
 let hourIndex=hourly.time?hourly.time.indexOf(currentTime):-1;
 if(hourIndex<0&&hourly.time&&currentTime){
  hourIndex=hourly.time.findIndex(t=>t>=currentTime);
 }
 $('rainChance').textContent=hourIndex>=0&&hourly.precipitation_probability?hourly.precipitation_probability[hourIndex]+' %':'—';
 const daily=data.daily||{};
 $('sunrise').textContent=daily.sunrise&&daily.sunrise[0]?formatTime(daily.sunrise[0]):'—';
 $('sunset').textContent=daily.sunset&&daily.sunset[0]?formatTime(daily.sunset[0]):'—';
 const forecast=$('forecast');forecast.replaceChildren();
 for(let i=1;i<5;i++){
  if(!daily.time||!daily.time[i])continue;
  const day=document.createElement('div');day.className='forecast-day';
  const date=document.createElement('span');date.textContent=new Date(daily.time[i]+'T12:00:00').toLocaleDateString('sk-SK',{weekday:'short'});
  const icon=document.createElement('span');icon.className='forecast-icon';icon.textContent=weatherIcons[Number(daily.weather_code[i])]||'☁';
  const temp=document.createElement('strong');temp.textContent=Math.round(daily.temperature_2m_max[i])+'° / '+Math.round(daily.temperature_2m_min[i])+'°';
  const rain=document.createElement('span');rain.textContent=(daily.precipitation_probability_max&&daily.precipitation_probability_max[i]!=null?daily.precipitation_probability_max[i]+'%':'—');
  day.append(date,icon,temp,rain);forecast.append(day);
 }
 $('weatherUpdated').textContent=(stale?'Neaktuálne · ':'Aktualizované · ')+formatTime(data.updatedAt);
 setFreshness('weatherFreshness',stale);
 applyTheme();
}
async function reverseGeocode(lat,lon){
 try{
  const url='https://api.bigdatacloud.net/data/reverse-geocode-client?latitude='+encodeURIComponent(lat)+'&longitude='+encodeURIComponent(lon)+'&localityLanguage=sk';
  const response=await fetch(url);if(!response.ok)throw new Error('Reverse geocoding unavailable');
  const data=await response.json();
  return data.city||data.locality||data.principalSubdivision||'Vaša lokalita';
 }catch(e){return 'Vaša lokalita'}
}
async function fetchWeather(lat,lon){
 if(!navigator.onLine){if(weatherData)renderWeather(weatherData,true);return}
 if(Date.now()-lastWeatherRequest<15000)return;
 lastWeatherRequest=Date.now();
 try{
  const url='https://api.open-meteo.com/v1/forecast?latitude='+encodeURIComponent(lat)+'&longitude='+encodeURIComponent(lon)+'&current=temperature_2m,apparent_temperature,weather_code&hourly=temperature_2m,apparent_temperature,precipitation_probability,weather_code&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunrise,sunset&forecast_days=5&timezone=auto';
  const response=await fetch(url,{cache:'no-store'});if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();
  const city=await reverseGeocode(lat,lon);
  data.city=city;data.updatedAt=Date.now();data.coords={lat:lat,lon:lon};
  weatherData=data;settings.coords=data.coords;write(WEATHER_KEY,data);write(SETTINGS_KEY,settings);
  lastWeatherAt=data.updatedAt;renderWeather(data,false);
  $('locationStatus').textContent='Poloha úspešne aktualizovaná: '+city+'.';
 }catch(error){
  if(weatherData)renderWeather(weatherData,true);
  showToast('Počasie sa nepodarilo obnoviť.');
 }
}
function locate(force){
 if(!navigator.geolocation){if(weatherData)renderWeather(weatherData,true);$('locationStatus').textContent='Tento prehliadač nepodporuje GPS.';return}
 if(!navigator.onLine){if(weatherData)renderWeather(weatherData,true);return}
 if(!force&&settings.coords&&Date.now()-lastWeatherAt<WEATHER_INTERVAL){renderWeather(weatherData,false);return}
 navigator.geolocation.getCurrentPosition(position=>{
  fetchWeather(position.coords.latitude,position.coords.longitude);
 },error=>{
  if(settings.coords)fetchWeather(settings.coords.lat,settings.coords.lon);
  else if(weatherData)renderWeather(weatherData,true);
  $('locationStatus').textContent='GPS nie je dostupná. Používam poslednú známu polohu, ak existuje.';
 },{enableHighAccuracy:false,timeout:12000,maximumAge:WEATHER_INTERVAL});
}
function applyTheme(){
 let theme=settings.theme||'auto';
 if(theme==='auto'){
  const daily=weatherData&&weatherData.daily;
  if(daily&&daily.sunrise&&daily.sunset&&daily.sunrise[0]&&daily.sunset[0]){
   const now=new Date();
   const sunrise=new Date(daily.sunrise[0]),sunset=new Date(daily.sunset[0]);
   theme=now>=sunrise&&now<sunset?'light':'dark';
  }else{
   const hour=new Date().getHours();theme=hour>=7&&hour<19?'light':'dark';
  }
 }
 document.body.classList.toggle('dark',theme==='dark');
 document.querySelector('meta[name="theme-color"]').setAttribute('content',theme==='dark'?'#242724':'#eee7da');
}
function openWeatherDetail(){
 if(!weatherData){showToast('Údaje o počasí zatiaľ nie sú dostupné.');return}
 const c=weatherData.current||{};
 $('weatherDetailTitle').textContent=weatherData.city||'Počasie';
 $('weatherDetailCurrent').innerHTML='<div class="weather-symbol">'+(weatherIcons[Number(c.weather_code)]||'☁')+'</div><div><div class="temperature">'+Math.round(Number(c.temperature_2m))+'°</div><div class="weather-description">'+(weatherText[Number(c.weather_code)]||'Počasie')+' · pocitovo '+Math.round(Number(c.apparent_temperature))+'°C</div></div>';
 const list=$('hourlyList');list.replaceChildren();
 const hourly=weatherData.hourly||{};
 if(!hourly.time||!hourly.time.length){$('hourlyList').textContent='Hodinová predpoveď nie je dostupná.';openOverlay('weatherOverlay');return}
 let start=hourly.time.findIndex(t=>t>=(c.time||''));if(start<0)start=0;
 for(let i=start;i<Math.min(start+24,hourly.time.length);i++){
  const item=document.createElement('div');item.className='hourly-item';
  const time=document.createElement('span');time.textContent=hourly.time[i].slice(11,16);
  const icon=document.createElement('span');icon.className='hour-icon';icon.textContent=weatherIcons[Number(hourly.weather_code[i])]||'☁';
  const temp=document.createElement('strong');temp.textContent=Math.round(hourly.temperature_2m[i])+'°';
  const feel=document.createElement('span');feel.textContent='Pocit '+Math.round(hourly.apparent_temperature[i])+'°';
  const rain=document.createElement('span');rain.textContent=(hourly.precipitation_probability[i]||0)+' %';
  item.append(time,icon,temp,feel,rain);list.append(item);
 }
 const daily=weatherData.daily||{};
 $('weatherDetailSun').textContent='Východ '+(daily.sunrise?formatTime(daily.sunrise[0]):'—')+' · Západ '+(daily.sunset?formatTime(daily.sunset[0]):'—');
 $('weatherDetailUpdated').textContent=(Date.now()-weatherData.updatedAt>WEATHER_INTERVAL?'Neaktuálne · ':'Aktualizované · ')+formatDate(weatherData.updatedAt,{day:'numeric',month:'long'})+' o '+formatTime(weatherData.updatedAt);
 openOverlay('weatherOverlay');
}
$('weatherCard').addEventListener('click',()=>{if(suppressNextClick){suppressNextClick=false;return}openWeatherDetail()});

function nyTimeParts(){
 const parts=new Intl.DateTimeFormat('en-US',{timeZone:'America/New_York',weekday:'short',hour:'2-digit',minute:'2-digit',hour12:false}).formatToParts(new Date());
 const out={};parts.forEach(p=>out[p.type]=p.value);return out;
}
function marketSession(){
 try{
  const p=nyTimeParts(),day=['Mon','Tue','Wed','Thu','Fri'].indexOf(p.weekday);
  const mins=Number(p.hour)*60+Number(p.minute);
  return day>=0&&mins>=570&&mins<960;
 }catch(e){return false}
}
function setMarketStatus(label,type){
 const el=$('marketState');el.textContent='● '+label;el.className='market-state'+(type?' '+type:'');
}
function makeChart(points,chartId,fillId,lineId){
 const svg=$(chartId),fill=$(fillId),line=$(lineId);
 if(!points||points.length<2){fill.setAttribute('d','');line.setAttribute('d','');return}
 const vals=points.map(p=>Number(p.close)).filter(Number.isFinite);
 if(vals.length<2){fill.setAttribute('d','');line.setAttribute('d','');return}
 const min=Math.min.apply(null,vals),max=Math.max.apply(null,vals),range=max-min||1;
 const width=svg.viewBox.baseVal.width||320,height=svg.viewBox.baseVal.height||105;
 const coords=vals.map((v,i)=>({x:8+i*(width-16)/(vals.length-1),y:height-10-((v-min)/range)*(height-22)}));
 let path='M '+coords.map(p=>p.x.toFixed(1)+' '+p.y.toFixed(1)).join(' L ');
 line.setAttribute('d',path);
 fill.setAttribute('d',path+' L '+coords[coords.length-1].x+' '+(height-4)+' L '+coords[0].x+' '+(height-4)+' Z');
}
function normalizeMarketValues(values){
 return (values||[]).map(v=>({date:v.datetime||v.date,open:Number(v.open),high:Number(v.high),low:Number(v.low),close:Number(v.close)}))
  .filter(v=>v.date&&Number.isFinite(v.close)).sort((a,b)=>a.date.localeCompare(b.date));
}
function renderMarket(data,stale){
 if(!data||!data.points||!data.points.length)return;
 marketPoints=data.points;
 const latest=marketPoints[marketPoints.length-1],previous=marketPoints.length>1?marketPoints[marketPoints.length-2]:latest;
 const change=latest.close-previous.close,pct=previous.close?change/previous.close*100:0;
 $('marketValue').textContent=latest.close.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
 $('marketChange').textContent=(change>=0?'+':'')+change.toFixed(2)+' ('+(pct>=0?'+':'')+pct.toFixed(2)+'%)';
 $('marketChange').className='market-change '+(change>=0?'up':'down');
 $('marketCard').classList.toggle('down',change<0);
 makeChart(marketPoints,'marketChart','chartFill','chartLine');
 $('marketUpdated').textContent=(stale?'Neaktuálne · ':'')+formatTime(data.updatedAt);
 if(!navigator.onLine)setMarketStatus('Offline · uložené','error');
 else if(stale)setMarketStatus('Dáta neaktuálne','error');
 else if(marketStatusData&&marketStatusData.o===true)setMarketStatus('Otvorený · EOD','open');
 else if(marketStatusData&&marketStatusData.o===false)setMarketStatus('Trh zatvorený','delayed');
 else if(marketSession())setMarketStatus('Otvorený · EOD','open');
 else setMarketStatus('Trh zatvorený','delayed');
}
function renderMarketUnavailable(message){
 if(marketData)renderMarket(marketData,true);
 else{
  $('marketValue').textContent='—';$('marketChange').textContent=message||'Vyžaduje sa API kľúč';
  $('marketUpdated').textContent='Zdroj: iTick';setMarketStatus('Nedostupné','error');
 }
}
async function loadMarket(force){
 const apiToken=BUILT_IN_ITICK_TOKEN||settings.marketApiKey;
 if(!apiToken){renderMarketUnavailable('Chýba iTick token – skontroluj GitHub Secret ITICK_API_TOKEN.');$('marketApiStatus').textContent='Token sa do aplikácie nenačítal.';return}
 if(!navigator.onLine){renderMarketUnavailable('Offline · posledné údaje');return}
 if(Date.now()-lastMarketRequest<15000)return;
 lastMarketRequest=Date.now();
 try{
  const headers={'accept':'application/json','token':apiToken};
  const url='https://api-free.itick.org/indices/kline?region=US&code=SPX500&kType=8&limit=5';
  const statusRequest=fetch('https://api-free.itick.org/market/status?code=US',{headers:headers,cache:'no-store'}).then(r=>r.ok?r.json():null).then(r=>r&&r.code===0?r.data:null).catch(()=>null);
  const response=await fetch(url,{headers:headers,cache:'no-store'});
  const responseText=await response.text();
  let data;
  try{data=JSON.parse(responseText)}catch(e){throw new Error('iTick vrátil neplatnú odpoveď (HTTP '+response.status+').')}
  if(!response.ok){
   const detail=data.msg||data.message||data.error||'Bez podrobností od servera.';
   throw new Error('HTTP '+response.status+' – '+detail);
  }
  marketStatusData=await statusRequest;
  if(data.code!==0||!Array.isArray(data.data)){
   const apiCode=data.code!==undefined?' (kód '+data.code+')':'';
   throw new Error((data.msg||'iTick neposkytol údaje pre index SPX.')+apiCode);
  }
  const points=data.data.map(v=>({date:new Date(Number(v.t)).toISOString().slice(0,10),open:Number(v.o),high:Number(v.h),low:Number(v.l),close:Number(v.c)})).filter(v=>v.date&&Number.isFinite(v.close)).sort((a,b)=>a.date.localeCompare(b.date));
  if(!points.length)throw new Error('iTick vrátil prázdne dáta pre SPX500 (region US, denný interval). Skontroluj dostupnosť symbolu v pláne iTick.');
  marketData={points:points,updatedAt:Date.now(),providerTime:points[points.length-1].date};
  write(MARKET_KEY,marketData);lastMarketAt=marketData.updatedAt;renderMarket(marketData,false);
  $('marketApiStatus').textContent='Denné dáta prijaté. Čas poslednej odpovede: '+formatTime(marketData.updatedAt)+'.';
 }catch(error){
  renderMarketUnavailable(error.message||'Trhové dáta sa nepodarilo načítať.');
  $('marketApiStatus').textContent=error.message||'API nedostupné.';
 }
}
function openMarketDetail(){
 if(!marketData||!marketData.points||!marketData.points.length){showToast('Trhové údaje nie sú dostupné. Nastav API kľúč v nastaveniach.');return}
 const points=marketData.points,latest=points[points.length-1],prev=points.length>1?points[points.length-2]:latest;
 const pct=prev.close?(latest.close-prev.close)/prev.close*100:0;
 $('marketDetailCurrent').innerHTML='<strong>'+latest.close.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2})+'</strong><span class="'+(pct>=0?'up':'down')+'">'+(pct>=0?'+':'')+pct.toFixed(2)+'%</span>';
 makeChart(points,'detailChart','detailChartFill','detailChartLine');
 $('marketHigh').textContent=Number.isFinite(latest.high)?latest.high.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
 $('marketLow').textContent=Number.isFinite(latest.low)?latest.low.toLocaleString('en-US',{maximumFractionDigits:2}):'—';
 $('marketDetailUpdated').textContent='Posledná dostupná seansa: '+formatDate(latest.date,{day:'numeric',month:'long',year:'numeric'})+' · načítané '+formatTime(marketData.updatedAt)+' · '+(marketSession()?'Trh otvorený':'Trh zatvorený');
 $('chartReadout').textContent='Ťukni na bod grafu pre hodnotu a dátum.';
 openOverlay('marketOverlay');
}
$('marketCard').addEventListener('click',()=>{if(suppressNextClick){suppressNextClick=false;return}openMarketDetail()});
function chartPointFromEvent(event){
 const svg=$('detailChart'),rect=svg.getBoundingClientRect();
 const x=(event.clientX-rect.left)/rect.width*(svg.viewBox.baseVal.width||640);
 const count=marketPoints.length;if(!count)return;
 const index=Math.max(0,Math.min(count-1,Math.round((x-8)/( (svg.viewBox.baseVal.width||640)-16)*(count-1))));
 const point=marketPoints[index];
 $('chartReadout').textContent=formatDate(point.date,{day:'numeric',month:'short',year:'numeric'})+' · '+point.close.toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
}
$('detailChart').addEventListener('click',chartPointFromEvent);
$('detailChart').addEventListener('touchend',e=>{if(e.changedTouches&&e.changedTouches[0])chartPointFromEvent(e.changedTouches[0])},{passive:true});

function resetDetailTimer(){
 clearTimeout(detailTimer);lastInteraction=Date.now();
 if(activeDetail&&activeDetail!=='settingsOverlay')detailTimer=setTimeout(()=>{closeOverlays();},60000);
}
['pointerdown','keydown','touchstart'].forEach(type=>document.addEventListener(type,()=>{if(activeDetail&&activeDetail!=='settingsOverlay')resetDetailTimer()},{passive:true}));
document.querySelectorAll('.detail-dialog').forEach(el=>el.addEventListener('click',resetDetailTimer));

async function updateBattery(){
 if(!navigator.getBattery){$('batteryText').textContent='Batéria —';$('systemBattery').textContent='API nepodporované';return}
 try{
  const battery=await navigator.getBattery();
  const update=()=>{
   const level=Math.round(battery.level*100),charging=battery.charging;
   $('batteryText').textContent=level+' %'+(charging?' · Nabíja sa':'');
   $('batteryIcon').textContent=charging?'⚡':level>60?'▰':level>30?'▱':'▱';
   $('battery').classList.toggle('low',level<30&&!charging);
   $('battery').classList.toggle('charging',charging);
   $('systemBattery').textContent=level+' %'+(charging?' · Nabíja sa':'');
   if(level<30&&!charging&&!lowBatteryNotified){showToast('Batéria telefónu klesla pod 30 %.');lowBatteryNotified=true}
   if(level>=30||charging)lowBatteryNotified=false;
  };
  update();battery.addEventListener('levelchange',update);battery.addEventListener('chargingchange',update);
 }catch(e){$('batteryText').textContent='Batéria —';$('systemBattery').textContent='Nedostupný'}
}
async function requestWakeLock(){
 if(!navigator.wakeLock||!navigator.wakeLock.request){
  $('wakeStatus').textContent='Nepodporované – použi systémové nastavenie';
  return;
 }
 try{
  wakeLock=await navigator.wakeLock.request('screen');
  $('wakeStatus').textContent='Aktívny';
  wakeLock.addEventListener('release',()=>{$('wakeStatus').textContent='Uvoľnený'});
 }catch(e){$('wakeStatus').textContent='Nepodarilo sa aktivovať'}
}
$('wakeRetry').addEventListener('click',requestWakeLock);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){if(!wakeLock)requestWakeLock();refreshIfNeeded()}});
function refreshIfNeeded(){
 if(!navigator.onLine){if(weatherData)renderWeather(weatherData,true);if(marketData)renderMarket(marketData,true);return}
 if(weatherData&&settings.coords&&Date.now()-weatherData.updatedAt<WEATHER_INTERVAL)renderWeather(weatherData,false);
 else if(settings.coords)fetchWeather(settings.coords.lat,settings.coords.lon);
 else locate(false);
 if(Date.now()-lastMarketAt>=MARKET_INTERVAL)loadMarket(false);
}
window.addEventListener('online',()=>{setConnection();refreshIfNeeded();showToast('Internetové pripojenie obnovené.')});
window.addEventListener('offline',()=>{setConnection();if(weatherData)renderWeather(weatherData,true);if(marketData)renderMarket(marketData,true);showToast('Offline – zobrazujú sa posledné dostupné údaje.')});

function initialize(){
 setConnection();
 if(weatherData){renderWeather(weatherData,Date.now()-weatherData.updatedAt>WEATHER_INTERVAL);lastWeatherAt=weatherData.updatedAt}
 if(settings.coords)locate(false);else locate(false);
 if(marketData){renderMarket(marketData,!navigator.onLine);lastMarketAt=marketData.updatedAt}
 else renderMarketUnavailable('Nastav API kľúč v nastaveniach');
 loadMarket(false);
 applyTheme();
 updateBattery();
 requestWakeLock();
 weatherTimer=setInterval(()=>{if(settings.coords)fetchWeather(settings.coords.lat,settings.coords.lon);else locate(false)},WEATHER_INTERVAL);
 marketTimer=setInterval(()=>loadMarket(false),MARKET_INTERVAL);
 setInterval(()=>{if((settings.theme||'auto')==='auto')applyTheme()},60000);
 if('serviceWorker' in navigator&&location.protocol.indexOf('http')===0){
  window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
 }
}
initialize();
})();