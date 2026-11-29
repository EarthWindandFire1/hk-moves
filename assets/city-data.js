// Shared, live city datasets for the mobility and climate views.
(()=>{
 'use strict';
 const climate=location.pathname.endsWith('/climate.html');
 const $=id=>document.getElementById(id);
 const lang=()=>document.documentElement.lang==='en'?'en':'zh';
 const words={zh:{airTitle:'空氣質素 · AQHI',parkingTitle:'智慧泊車',forecastTitle:'未來三日預報',notes:'資料來源與觀測說明',updated:'更新',waiting:'等待官方資料',unavailable:'資料暫不可用',outdated:'資料過期',empty:'暫無符合條件的近期觀測',airLabel:'空氣質素健康指數',parkingLabel:'近期有空位上報',rainLabel:'近一小時地區最大雨量',uvLabel:'紫外線指數',uvMissing:'暫無有效紫外線讀數',airSites:'個監測站',parks:'筆私家車泊車上報',recordsUnit:'筆',spaces:'空位',districts:'個地區',allDistricts:'所有地區',map:'地圖顯示',parkingHint:'僅計 60 分鐘內的數值上報',rainHint:'地區觀測最高值',forecastHint:'天文台預報 · 非實測',Low:'低',Moderate:'中',High:'高','Very High':'甚高',Serious:'嚴重',photo:'背景照片：Wilfredor / Wikimedia Commons · CC0',minute:'分鐘前',detailsCity:'車速為道路探測器觀測，非公交擠迫度；ETA 為預計到達。船隻動畫與連線為示意，非即時定位。泊車僅包括參與上報、最近 60 分鐘內有實際數值的私家車位。',detailsClimate:'雨量採用天文台近一小時地區範圍，紫外線缺失不以零代替。AQHI 每小時發布，超過 90 分鐘隱藏；預報與實測分開展示。溫濕度需至少 12 對有效樣本才計算相關性。'},en:{airTitle:'Air quality · AQHI',parkingTitle:'Smart parking',forecastTitle:'Three-day forecast',notes:'Sources & observation notes',updated:'Updated',waiting:'Awaiting official data',unavailable:'Data unavailable',outdated:'Data outdated',empty:'No recent observations for this selection',airLabel:'Air Quality Health Index',parkingLabel:'Recent reports with vacancies',rainLabel:'Highest district rainfall · past hour',uvLabel:'UV index',uvMissing:'No valid UV reading available',airSites:'monitoring stations',parks:'private-car parking reports',recordsUnit:'reports',spaces:'spaces',districts:'districts',allDistricts:'All districts',map:'Show on map',parkingHint:'Numeric reports within the last 60 minutes',rainHint:'Highest reported district value',forecastHint:'HKO forecast · Not observations',Low:'Low',Moderate:'Moderate',High:'High','Very High':'Very high',Serious:'Serious',photo:'Photo: Wilfredor / Wikimedia Commons · CC0',minute:'min ago',detailsCity:'Road speeds are detector observations, not bus crowding. ETA means estimated arrival. Animated vessels and routes are illustrative, not live positions. Parking includes participating sites with numeric private-car vacancy reports within 60 minutes.',detailsClimate:'Rainfall is the HKO district range for the past hour. Missing UV is not treated as zero. Hourly AQHI older than 90 minutes is hidden. Forecasts are separate from observations. Correlation requires at least 12 valid paired observations.'}};
 const text=k=>words[lang()][k]||k;
 const names={'Central/Western':'中西區','Southern':'南區','Eastern':'東區','Kwun Tong':'觀塘','Sham Shui Po':'深水埗','Kwai Chung':'葵涌','Tsuen Wan':'荃灣','Tseung Kwan O':'將軍澳','Yuen Long':'元朗','Tuen Mun':'屯門','Tung Chung':'東涌','Tai Po':'大埔','Sha Tin':'沙田','North':'北區','Tap Mun':'塔門','Causeway Bay':'銅鑼灣','Central':'中環','Mong Kok':'旺角'};
 const escape=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const clock=s=>new Date(s).toLocaleTimeString(lang()==='en'?'en-GB':'zh-HK',{timeZone:'Asia/Hong_Kong',hour12:false,hour:'2-digit',minute:'2-digit'});
 const fresh=(stamp,limit)=>Number.isFinite(Date.parse(stamp))&&Date.now()-Date.parse(stamp)<=limit&&Date.parse(stamp)<=Date.now()+300000;
 const limits={air:5400000,parking:3600000,forecast:86400000};
 let data=null,currentWeather=null,failed=false,inFlight=false,parkingLayer=null,parkingVisible=false;
 const src=key=>data?.sources[key];
 const available=s=>!failed&&s&&!s.error&&fresh(s.sourceTime,limits[s.kind]);
 function airs(){const s=src('air');return available(s)?s.records.filter(r=>fresh(r.observedAt,limits.air)):[];}
 function parks(){const s=src('parking');if(!available(s))return [];const meta=new Map(data.parkingMeta.parks.map(p=>[p.id,p]));return s.records.filter(r=>fresh(r.observedAt,limits.parking)&&meta.has(r.id)).map(r=>({...r,...meta.get(r.id)})).filter(r=>Number.isFinite(r.lat)&&Number.isFinite(r.lng));}
 function selectedParks(){const district=$('parking-district')?.value||'';return parks().filter(p=>!district||p.district===district).sort((a,b)=>b.vacancy-a.vacancy);}
 function airRange(){const rows=airs();if(!rows.length)return '—';const sorted=rows.map(r=>String(r.aqhi)).sort((a,b)=>parseFloat(a)-parseFloat(b)||a.length-b.length);return sorted[0]===sorted.at(-1)?sorted[0]:sorted[0]+'–'+sorted.at(-1);}
 function stamp(s){if(available(s))return text('updated')+' '+clock(s.sourceTime);if(failed||s?.error)return text('unavailable');return s?.sourceTime?text('outdated')+' · '+clock(s.sourceTime):text('waiting');}
 function renderMini(){
  if($('mini-air')){$('mini-air').textContent=airRange();$('mini-air-note').textContent=airs().length?airs().length+' '+text('airSites')+' · '+clock(src('air').sourceTime):stamp(src('air'));}
  if($('mini-parking')){const p=parks();$('mini-parking').textContent=p.length?p.filter(r=>r.vacancy>0).length.toLocaleString():'—';$('mini-parking-note').textContent=p.length?p.length+' '+text('parks'):text('waiting');}
  if($('mini-rain')){const r=currentWeather?.rainfall;const ok=r&&fresh(r.endTime,5400000)&&r.records.length;$('mini-rain').textContent=ok?Math.max(...r.records.map(x=>x.max)):'—';$('mini-rain-note').textContent=ok?r.records.length+' '+text('districts')+' · '+clock(r.endTime):text('waiting');}
  if($('mini-uv')){const u=currentWeather?.uv;const ok=u&&fresh(u.recordTime,5400000)&&u.records.length;$('mini-uv').textContent=ok?u.records[0].value:'—';$('mini-uv-note').textContent=ok?(lang()==='en'?'Report updated ':'報告更新 ')+clock(u.recordTime):text('uvMissing');}
 }
 function renderAir(){const host=$('air-grid');if(!host)return;const rows=airs();$('air-time').textContent=stamp(src('air'));host.innerHTML=rows.length?rows.map(r=>'<div class="air-tile" data-risk="'+escape(r.risk)+'"><div class="air-name">'+escape(lang()==='en'?r.station:(names[r.station]||r.station))+'</div><div class="air-reading"><strong>'+escape(r.aqhi)+'</strong><span>'+escape(text(r.risk))+'</span></div></div>').join(''):'<div class="smart-empty">'+escape(text('waiting'))+'</div>';}
 function renderParking(){
  if(!$('parking-list'))return;
  const select=$('parking-district'),previous=select.value;
  const districts=[...new Set(parks().map(p=>p.district))].sort();
  select.replaceChildren(...['',...districts].map(d=>{const o=document.createElement('option');o.value=d;const park=parks().find(p=>p.district===d);o.textContent=d?(lang()==='en'?park?.districtEn||d:d):text('allDistricts');return o}));
  select.value=districts.includes(previous)?previous:'';
  $('parking-time').textContent=stamp(src('parking'));
  const list=$('parking-list');list.replaceChildren();
  const rows=selectedParks();
  for(const p of rows){const button=document.createElement('button');button.className='parking-row';button.innerHTML='<span class="parking-title">'+escape(lang()==='en'?p.nameEn||p.name:p.name)+'<small>'+escape(lang()==='en'?p.districtEn||p.district:p.district)+' · '+clock(p.observedAt)+'</small></span><span class="parking-number">'+p.vacancy+'<small>'+escape(text('spaces'))+'</small></span>';button.onclick=()=>{showParking(true);map.flyTo([p.lat,p.lng],16,{duration:1});L.popup().setLatLng([p.lat,p.lng]).setContent('<strong>'+escape(lang()==='en'?p.nameEn||p.name:p.name)+'</strong><br>'+p.vacancy+' '+escape(text('spaces'))+' · '+clock(p.observedAt)).openOn(map)};list.append(button);}
  if(!rows.length)list.innerHTML='<div class="smart-empty">'+escape(text('empty'))+'</div>';
  paintParking();
 }
 function paintParking(){if(climate||typeof map==='undefined'||!map||!window.L)return;if(!parkingLayer)parkingLayer=L.layerGroup();parkingLayer.clearLayers();for(const p of selectedParks())L.circleMarker([p.lat,p.lng],{renderer:roadRenderer,radius:5,color:'#fff',weight:1.5,fillColor:'#b66b51',fillOpacity:.85}).addTo(parkingLayer).bindTooltip(escape(lang()==='en'?p.nameEn||p.name:p.name)+' · '+p.vacancy).bindPopup('<strong>'+escape(lang()==='en'?p.nameEn||p.name:p.name)+'</strong><br>'+p.vacancy+' '+escape(text('spaces'))+'<br>'+clock(p.observedAt));if(parkingVisible)parkingLayer.addTo(map);else if(map.hasLayer(parkingLayer))map.removeLayer(parkingLayer);}
 function showParking(value){parkingVisible=value;$('layer-parking')?.setAttribute('aria-pressed',String(value));paintParking();}
 function renderForecast(){const host=$('forecast-days');if(!host)return;const s=src('forecast:'+(lang()==='en'?'en':'tc'));$('forecast-time').textContent=stamp(s);host.innerHTML=available(s)?s.records.map(r=>{const date=r.date.slice(0,4)+'-'+r.date.slice(4,6)+'-'+r.date.slice(6,8)+'T12:00:00+08:00';return '<article class="forecast-day"><div class="forecast-date">'+new Date(date).toLocaleDateString(lang()==='en'?'en-GB':'zh-HK',{timeZone:'Asia/Hong_Kong',month:'short',day:'numeric',weekday:'short'})+'</div><div class="forecast-temp"><span>'+r.low+'°</span> / '+r.high+'°</div><div class="forecast-weather">'+escape(r.weather)+'</div><div class="forecast-wind">'+escape(r.wind)+'</div></article>'}).join(''):'<div class="smart-empty">'+escape(text('waiting'))+'</div>';}
 function renderAll(){document.querySelectorAll('[data-smart]').forEach(el=>el.textContent=text(el.dataset.smart));renderMini();renderAir();renderParking();renderForecast();}
 async function loadExtra(){if(inFlight)return;inFlight=true;try{const [a,b]=await Promise.allSettled([cityFetch('/smart-city/environment',{cache:'no-store',signal:AbortSignal.timeout(20000)}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()}),cityFetch('/smart-city/api',{cache:'no-store',signal:AbortSignal.timeout(20000)}).then(r=>{if(!r.ok)throw Error(r.status);return r.json()})]);failed=a.status!=='fulfilled';if(!failed)data=a.value;currentWeather=b.status==='fulfilled'?b.value:null;renderAll();}catch(e){failed=true;renderAll()}finally{inFlight=false}}
 $('language').addEventListener('change',()=>setTimeout(renderAll,0));$('refresh').addEventListener('click',loadExtra);
 $('parking-district')?.addEventListener('change',renderParking);
 $('layer-parking')?.addEventListener('click',()=>showParking(!parkingVisible));
 $('parking-show')?.addEventListener('click',()=>{showParking(!parkingVisible);const rows=selectedParks();if(parkingVisible&&rows.length)map.fitBounds(rows.map(p=>[p.lat,p.lng]),{padding:[60,60],maxZoom:14})});
 renderAll();loadExtra();setInterval(loadExtra,60000);
})();
