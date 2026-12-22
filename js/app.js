(() => {
'use strict';
const $ = id => document.getElementById(id);
const TODO_KEY = 'lenovo-dashboard-todos-v1';
const SETTINGS_KEY = 'lenovo-dashboard-settings-v1';
const weekdays = ['Po','Ut','St','Št','Pi','So','Ne'];
const months = ['január','február','marec','apríl','máj','jún','júl','august','september','október','november','december'];
const weatherText = {0:'Jasno',1:'Prevažne jasno',2:'Polooblačno',3:'Zamračené',45:'Hmla',48:'Mrznúca hmla',51:'Mrholenie',53:'Mrholenie',55:'Silné mrholenie',61:'Slabý dážď',63:'Dážď',65:'Silný dážď',71:'Slabé sneženie',73:'Sneženie',75:'Silné sneženie',80:'Prehánky',81:'Prehánky',82:'Silné prehánky',95:'Búrka',96:'Búrka',99:'Silná búrka'};
const weatherIcon = {0:'☀',1:'🌤',2:'⛅',3:'☁',45:'🌫',48:'🌫',51:'🌦',53:'🌦',55:'🌧',61:'🌦',63:'🌧',65:'🌧',71:'🌨',73:'❄',75:'❄',80:'🌦',81:'🌧',82:'🌧',95:'⛈',96:'⛈',99:'⛈'};
let settings = read(SETTINGS_KEY, {});
let selected = new Date(); selected.setHours(0,0,0,0);
let month = new Date(selected.getFullYear(), selected.getMonth(), 1);
let events = [];
let googleConnected = false;
let tokenClient = null;
function read(key, fallback){try{return JSON.parse(localStorage.getItem(key)) ?? fallback}catch{return fallback}}
function write(key, value){localStorage.setItem(key, JSON.stringify(value))}
function updateClock(){
 const now = new Date();
 $('clock').textContent = now.toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit'});
 $('dateLabel').textContent = now.toLocaleDateString('sk-SK',{weekday:'long',day:'numeric',month:'long'}).toLocaleUpperCase('sk-SK');
 $('dayLabel').textContent = now.toLocaleDateString('sk-SK',{weekday:'long',year:'numeric',month:'long',day:'numeric'});
}
updateClock(); setInterval(updateClock,1000);
function todos(){return read(TODO_KEY,[])}
function renderTodos(){
 const items=todos(), list=$('todoList'), active=items.filter(x=>!x.done).length;
 $('todoCount').textContent=active; $('todoProgress').textContent=items.length?(items.length-active)+' z '+items.length+' dokončených':'Všetko začína malým krokom.';
 list.replaceChildren();
 if(!items.length){const li=document.createElement('li');li.className='empty-state';li.textContent='Zatiaľ tu nemáš žiadne úlohy.';list.append(li);return}
 items.forEach(item=>{
  const li=document.createElement('li');li.className='todo-item'+(item.done?' done':'');
  const cb=document.createElement('input');cb.type='checkbox';cb.checked=item.done;cb.setAttribute('aria-label','Dokončená úloha');
  cb.addEventListener('change',()=>{const a=todos(), t=a.find(x=>x.id===item.id);if(t)t.done=cb.checked;write(TODO_KEY,a);renderTodos()});
  const span=document.createElement('span');span.textContent=item.text;
  const del=document.createElement('button');del.className='delete-task';del.textContent='×';del.setAttribute('aria-label','Odstrániť úlohu');
  del.addEventListener('click',()=>{write(TODO_KEY,todos().filter(x=>x.id!==item.id));renderTodos()});
  li.append(cb,span,del);list.append(li);
 });
}
$('todoForm').addEventListener('submit',e=>{e.preventDefault();const input=$('todoInput'),value=input.value.trim();if(!value)return;const a=todos();a.unshift({id:Date.now(),text:value,done:false});write(TODO_KEY,a);input.value='';renderTodos()});
$('clearDone').addEventListener('click',()=>{write(TODO_KEY,todos().filter(x=>!x.done));renderTodos()});
renderTodos();
function keyDate(d){return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0')}
function sameDay(a,b){return keyDate(a)===keyDate(b)}
function eventDate(ev){const v=ev.start&&(ev.start.dateTime||ev.start.date);return v?keyDate(new Date(v.length===10?v+'T00:00:00':v)):''}
function renderCalendar(){
 const y=month.getFullYear(),m=month.getMonth(),grid=$('calendarGrid');
 $('monthTitle').textContent=months[m]+' '+y;grid.replaceChildren();
 weekdays.forEach(day=>{const el=document.createElement('div');el.className='weekday';el.textContent=day;grid.append(el)});
 const first=new Date(y,m,1),offset=(first.getDay()+6)%7,start=new Date(y,m,1-offset);
 for(let i=0;i<42;i++){
  const d=new Date(start);d.setDate(start.getDate()+i);
  const b=document.createElement('button');b.className='day-cell'+(d.getMonth()!==m?' muted':'')+(sameDay(d,new Date())?' today':'')+(sameDay(d,selected)?' selected':'')+(events.some(ev=>eventDate(ev)===keyDate(d))?' has-event':'');
  b.textContent=d.getDate();b.addEventListener('click',()=>{selected=d;renderCalendar();renderEvents()});grid.append(b);
 }
 renderEvents();
}
function renderEvents(){
 $('eventsDate').textContent=selected.toLocaleDateString('sk-SK',{day:'numeric',month:'long'}).toLocaleUpperCase('sk-SK');
 const list=$('eventsList');list.replaceChildren();
 if(!googleConnected){const e=document.createElement('div');e.className='empty-state';e.textContent='Pre zobrazenie udalostí pripoj Google Calendar v nastaveniach.';list.append(e);return}
 const items=events.filter(ev=>eventDate(ev)===keyDate(selected)).sort((a,b)=>String(a.start.dateTime||a.start.date||'').localeCompare(String(b.start.dateTime||b.start.date||'')));
 if(!items.length){const e=document.createElement('div');e.className='empty-state';e.textContent='Na tento deň nemáš žiadne udalosti.';list.append(e);return}
 items.forEach(ev=>{const row=document.createElement('div');row.className='event-item';const time=document.createElement('span');time.className='event-time';time.textContent=ev.start.dateTime?new Date(ev.start.dateTime).toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit'}):'Celý deň';const title=document.createElement('span');title.className='event-title';title.textContent=ev.summary||'(Bez názvu)';row.append(time,title);list.append(row)});
}
$('prevMonth').addEventListener('click',()=>{month.setMonth(month.getMonth()-1);renderCalendar();if(googleConnected)fetchEvents()});
$('nextMonth').addEventListener('click',()=>{month.setMonth(month.getMonth()+1);renderCalendar();if(googleConnected)fetchEvents()});
$('todayBtn').addEventListener('click',()=>{selected=new Date();selected.setHours(0,0,0,0);month=new Date(selected.getFullYear(),selected.getMonth(),1);renderCalendar();if(googleConnected)fetchEvents()});
function status(text){$('connectionStatus').textContent='● '+text}
async function loadWeather(lat,lon){
 try{
  $('weatherLocation').textContent='Načítavam počasie…';
  const url='https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lon+'&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&hourly=precipitation_probability&forecast_days=1&timezone=auto';
  const response=await fetch(url);if(!response.ok)throw new Error('Počasie sa nepodarilo načítať');
  const data=await response.json(),c=data.current,code=c.weather_code,idx=data.hourly.time.indexOf(c.time);
  $('temperature').textContent=Math.round(c.temperature_2m)+'°';$('weatherDescription').textContent=weatherText[code]||'Aktuálne počasie';$('weatherIcon').textContent=weatherIcon[code]||'☁';
  $('windSpeed').textContent=Math.round(c.wind_speed_10m);$('rainChance').textContent=idx>=0?data.hourly.precipitation_probability[idx]+'%':'--';
  $('weatherLocation').textContent='Poloha zariadenia · pocitovo '+Math.round(c.apparent_temperature)+'°C';
  settings.coords={lat:lat,lon:lon};write(SETTINGS_KEY,settings);$('lastUpdated').textContent='Počasie aktualizované '+new Date().toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit'});status('Online');
 }catch(e){$('weatherDescription').textContent='Počasie nedostupné';$('weatherLocation').textContent='Skontroluj internetové pripojenie';status('Chyba počasia')}
}
function locate(){
 if(!navigator.geolocation){$('locationHelp').textContent='Prehliadač nepodporuje polohu.';return}
 $('locationHelp').textContent='Čakám na povolenie polohy…';
 navigator.geolocation.getCurrentPosition(p=>{$('locationHelp').textContent='Poloha úspešne získaná.';loadWeather(p.coords.latitude,p.coords.longitude)},e=>{$('locationHelp').textContent=e.code===1?'Povoľ prístup k polohe v nastaveniach prehliadača.':'Polohu sa nepodarilo získať.';if(settings.coords)loadWeather(settings.coords.lat,settings.coords.lon)},{enableHighAccuracy:false,timeout:12000,maximumAge:600000});
}
$('refreshWeather').addEventListener('click',locate);$('locateBtn').addEventListener('click',locate);if(settings.coords)loadWeather(settings.coords.lat,settings.coords.lon);else locate();
function openSettings(){$('settingsModal').hidden=false;$('clientId').value=settings.clientId||'';$('apiKey').value=settings.apiKey||'';$('googleStatus').textContent=googleConnected?'Google Calendar je pripojený.':'Kalendár zatiaľ nie je pripojený.'}
function closeSettings(){$('settingsModal').hidden=true}
$('settingsOpen').addEventListener('click',openSettings);$('settingsClose').addEventListener('click',closeSettings);$('settingsDone').addEventListener('click',closeSettings);
$('settingsModal').addEventListener('click',e=>{if(e.target===$('settingsModal'))closeSettings()});
function waitGoogle(){return new Promise((resolve,reject)=>{let n=0;const timer=setInterval(()=>{n++;if(window.google?.accounts?.oauth2&&window.gapi){clearInterval(timer);resolve()}else if(n>60){clearInterval(timer);reject(new Error('Google knižnice sa nenačítali.'))}},250)})}
async function fetchEvents(){
 const start=new Date(month.getFullYear(),month.getMonth(),1),end=new Date(month.getFullYear(),month.getMonth()+1,1);
 const result=await gapi.client.calendar.events.list({calendarId:'primary',timeMin:start.toISOString(),timeMax:end.toISOString(),singleEvents:true,orderBy:'startTime',maxResults:100});
 events=result.result.items||[];renderCalendar();
}
async function connectGoogle(){
 const clientId=$('clientId').value.trim(),apiKey=$('apiKey').value.trim();
 if(!clientId||!apiKey){$('googleStatus').textContent='Vyplň OAuth Client ID aj API key.';return}
 settings.clientId=clientId;settings.apiKey=apiKey;write(SETTINGS_KEY,settings);$('googleStatus').textContent='Pripájam Google účet…';
 try{
  await waitGoogle();await new Promise((resolve,reject)=>gapi.load('client',{callback:resolve,onerror:reject}));
  await gapi.client.init({apiKey:apiKey,discoveryDocs:['https://www.googleapis.com/discovery/v1/apis/calendar/v3/rest']});
  tokenClient=google.accounts.oauth2.initTokenClient({client_id:clientId,scope:'https://www.googleapis.com/auth/calendar.events.readonly',callback:async response=>{
   if(response.error){$('googleStatus').textContent='Prihlásenie sa nepodarilo: '+response.error;return}
   try{await fetchEvents();googleConnected=true;$('googleStatus').textContent='Google Calendar je pripojený.';$('calendarSource').textContent='Google Calendar · pripojený';renderEvents()}catch(err){$('googleStatus').textContent='Chyba kalendára: '+err.message}
  }});
  tokenClient.requestAccessToken({prompt:'consent'});
 }catch(e){$('googleStatus').textContent=e.message||'Nepodarilo sa pripojiť Google Calendar.'}
}
$('connectGoogle').addEventListener('click',connectGoogle);
$('disconnectGoogle').addEventListener('click',()=>{googleConnected=false;events=[];$('googleStatus').textContent='Google Calendar bol odpojený.';$('calendarSource').textContent='Google Calendar';renderCalendar()});

const leagueSelect=$('sportsLeague');
const leagueNames={'soccer/eng.1':'Premier League','soccer/uefa.champions':'Liga majstrov','soccer/esp.1':'La Liga','soccer/ger.1':'Bundesliga','soccer/ita.1':'Serie A','soccer/fra.1':'Ligue 1','hockey/nhl':'NHL'};
let scoreTimer=null;
function localSportsDate(){const d=new Date();return String(d.getFullYear())+String(d.getMonth()+1).padStart(2,'0')+String(d.getDate()).padStart(2,'0')}
function appendTeamScore(parent,team){
 const row=document.createElement('div');row.className='score-team';
 const name=document.createElement('div');name.className='score-team-name';
 if(team.logo){const img=document.createElement('img');img.src=team.logo;img.alt='';img.loading='lazy';name.append(img)}
 const label=document.createElement('span');label.textContent=team.displayName||team.name||'Tím';name.append(label);
 const score=document.createElement('span');score.className='score-number';score.textContent=team.score??'–';
 row.append(name,score);parent.append(row);
}
function renderScoreEvents(eventsList){
 const root=$('sportsScores');root.replaceChildren();
 if(!eventsList.length){const empty=document.createElement('div');empty.className='empty-state sports-empty';empty.textContent='Pre túto súťaž dnes nie sú dostupné žiadne zápasy.';root.append(empty);return}
 eventsList.forEach(event=>{
  const competition=event.competitions?.[0],teams=competition?.competitors||[];
  const card=document.createElement('article');card.className='score-card';
  const top=document.createElement('div');top.className='score-card-top';
  const statusType=competition?.status?.type||event.status?.type||{};
  const state=statusType.state||'pre';
  const statusText=statusType.shortDetail||statusType.detail||'Naplánované';
  const status=document.createElement('span');status.className='score-status'+(state==='in'?' live':'');status.textContent=state==='in'?'● '+statusText:statusText;
  const time=document.createElement('span');time.textContent=event.date?new Date(event.date).toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit'}):'';
  top.append(status,time);card.append(top);
  const ordered=[...teams].sort((a,b)=>(a.homeAway==='home'?1:0)-(b.homeAway==='home'?1:0));
  ordered.forEach(team=>appendTeamScore(card,team));
  if(!ordered.length){const no=document.createElement('div');no.className='empty-state';no.textContent=event.name||'Zápas';card.append(no)}
  root.append(card);
 });
}
async function loadSportsScores(){
 const path=leagueSelect.value;
 $('sportsLeagueName').textContent=leagueNames[path]||leagueSelect.selectedOptions[0]?.textContent||'Výsledky';
 $('scoresUpdated').textContent='Aktualizujem…';
 try{
  const response=await fetch('https://site.api.espn.com/apis/site/v2/sports/'+path+'/scoreboard?dates='+localSportsDate(),{cache:'no-store'});
  if(!response.ok)throw new Error('HTTP '+response.status);
  const data=await response.json();
  renderScoreEvents(data.events||[]);
  $('scoresUpdated').textContent='Aktualizované '+new Date().toLocaleTimeString('sk-SK',{hour:'2-digit',minute:'2-digit'});
 }catch(error){
  const root=$('sportsScores');root.replaceChildren();const msg=document.createElement('div');msg.className='empty-state sports-empty';msg.textContent='Výsledky sa nepodarilo načítať. Skús obnoviť alebo skontroluj pripojenie.';root.append(msg);
  $('scoresUpdated').textContent='Zdroj momentálne nedostupný';
 }
}
leagueSelect.addEventListener('change',loadSportsScores);
$('refreshScores').addEventListener('click',loadSportsScores);
loadSportsScores();
scoreTimer=setInterval(loadSportsScores,60000);

window.addEventListener('online',()=>{status('Online');loadSportsScores()});window.addEventListener('offline',()=>status('Offline'));
renderCalendar();
if('serviceWorker' in navigator && location.protocol.startsWith('http'))window.addEventListener('load',()=>navigator.serviceWorker.register('./sw.js').catch(()=>{}));
})();