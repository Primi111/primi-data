(()=>{'use strict';const el=document.getElementById('geo-results');const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();let db=null;function p(msg){el.replaceChildren();const node=document.createElement('p');node.className='tiny muted';node.textContent=msg;el.append(node)}function draw(){if(!db){p('Distribución provincial: aún no se ha cargado un fichero territorial oficial. Puedes consultar el INE desde los enlaces inferiores.');return}const name=norm(document.getElementById('term').value),sex=document.getElementById('sex').value;if(document.getElementById('kind').value!=='nombre'){p('Distribución provincial de apellidos: todavía no disponible.');return}const rows=db.registros.filter(x=>norm(x.nombre)===name&&x.sexo===sex).sort((a,b)=>b.personas-a.personas);if(!rows.length){p('No hay datos provinciales cargados para esta búsqueda. No equivale a cero.');return}el.replaceChildren();const h=document.createElement('h3');h.textContent='Distribución por provincias';el.append(h);const sub=document.createElement('p');sub.className='tiny muted';sub.textContent='Fuente: INE · '+db.fecha_referencia+' · Solo provincias publicadas (≥5 personas). No sumar para obtener el total nacional.';el.append(sub);const table=document.createElement('table');const head=document.createElement('thead');const hr=document.createElement('tr');['Provincia','Personas','Distribución de filas publicadas'].forEach(t=>{const th=document.createElement('th');th.textContent=t;hr.append(th)});head.append(hr);table.append(head);const body=document.createElement('tbody');const max=rows[0].personas;rows.forEach(x=>{const tr=document.createElement('tr');const td=document.createElement('td');td.textContent=x.provincia;const n=document.createElement('td');n.textContent=x.personas.toLocaleString('es-ES');const bar=document.createElement('td');const outer=document.createElement('div');outer.className='bar';const inner=document.createElement('span');inner.style.width=(x.personas/max*100)+'%';outer.append(inner);bar.append(outer);tr.append(td,n,bar);body.append(tr)});table.append(body);const wrap=document.createElement('div');wrap.className='tablewrap';wrap.append(table);el.append(wrap)}document.getElementById('search').addEventListener('submit',draw);fetch('./ine-provincias.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Sin datos provinciales');return r.json()}).then(d=>{if(!Array.isArray(d.registros)||!/^https:\/\/(www\.)?ine\.es\//.test(d.fuente))throw Error('Origen no validado');if(d.registros.some(x=>!Number.isInteger(x.personas)||x.personas<5||!x.provincia||!x.nombre||!['H','M'].includes(x.sexo)))throw Error('Registros no válidos');db=d;draw()}).catch(()=>draw())})();
/* PRIMI DATA · comparador municipal. Fuentes y años en el HTML. */
(() => {
  const panel = document.getElementById('vista-municipios');
  if (!panel) return;
  const data = JSON.parse(document.getElementById('pd-municipal-data').textContent);
  const old = document.getElementById('vista-nombres');
  const nav = [document.getElementById('pd-nav-names'),document.getElementById('pd-nav-towns')];
  const selects = ['pd-a','pd-b'].map(id=>document.getElementById(id));
  const links = Array.from(panel.querySelectorAll('button[data-pair]'));
  const byId = id=>document.getElementById(id);
  const initial = ['DPOP8554','DPOP8095'];
  const fmt = new Intl.NumberFormat('es-ES',{useGrouping:'always'});
  const euros = new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0});
  const percent = new Intl.NumberFormat('es-ES',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
  const collator = new Intl.Collator('es',{sensitivity:'base'});
  let pair = [...initial];
  const node = (tag,text,cls) => {const e=document.createElement(tag);if(text!=null)e.textContent=text;if(cls)e.className=cls;return e};
  const items = Object.entries(data).sort((a,b)=>collator.compare(a[1][0],b[1][0]));
  for(const select of selects) {
    for(const province of ['Granada','Málaga']) {
      const group=node('optgroup');group.label=province;
      for(const [code,row] of items.filter(x=>x[1][1]===province)){
        const option=node('option',row[0]);option.value=code;group.append(option);
      }
      select.append(group);
    }
    select.addEventListener('change',()=>choose(selects.map(x=>x.value)));
  }
  for(const button of links) button.addEventListener('click',()=>choose(button.dataset.pair.split(',')));
  const hashFor = p=>'#municipios/'+p.join('/');
  function choose(p) {
    pair=p;
    history.replaceState(null,'',hashFor(p));
    draw();
  }
  function show() {
    const [page,a,b]=location.hash.slice(1).split('/');
    const on = page==='municipios';
    panel.hidden=!on;old.hidden=on;
    nav.forEach((link,i)=>{if(Number(on)===i)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current')});
    if(on) {
      if(Object.hasOwn(data,a)&&Object.hasOwn(data,b))pair=[a,b];
      else pair=[...initial];
      draw();
    }
  }
  function draw() {
    const rows=pair.map(id=>data[id]);
    selects.forEach((s,i)=>s.value=pair[i]);
    links.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.pair===pair.join(','))));
    byId('pd-share').href=hashFor(pair);
    const readout=byId('pd-readout');readout.replaceChildren();
    rows.forEach(([name,province,pop,rent],i)=>{
      const card=node('section',null,'card pd-stat '+(i?'pd-b':'pd-a'));
      card.append(node('h3',name),node('p',province,'tiny muted'));
      const dl=node('dl');
      const change=pop[0]?pop[10]/pop[0]-1:null;
      for(const [label,value] of [
        ['Habitantes · 2026',fmt.format(pop[10])],
        ['Cambio desde 2016',change===null?'Sin base en 2016':percent.format(change)],
        ['Renta neta media por persona · 2024',rent===null?'No publicada':euros.format(rent)]
      ]) dl.append(node('dt',label),node('dd',value));
      card.append(dl);readout.append(card);
    });
    const takeaway=byId('pd-takeaway');
    const changes=rows.map(r=>r[2][0]?r[2][10]/r[2][0]-1:null);
    takeaway.textContent='';
    if(pair[0]===pair[1]) takeaway.textContent='Has elegido el mismo municipio. Cambia uno para ver el contraste.';
    else if(changes.every(x=>x!==null)) {
      const phrase=(row,change)=>row[0]+(change>0?' ganó un '+percent.format(Math.abs(change)).replace(/^\+/,'')+' de población':change<0?' perdió un '+percent.format(Math.abs(change)).replace(/^\+/,'')+' de población':' mantuvo el mismo número de habitantes');
      takeaway.textContent='En diez años, '+phrase(rows[0],changes[0])+(changes[0]*changes[1]<0?', mientras que ':' y ')+phrase(rows[1],changes[1])+'.';
    }
    const leg=byId('pd-legend');leg.replaceChildren();
    rows.forEach((r,i)=>{const label=node('span',null,i?'pd-b':'pd-a');label.append(node('i'),node('span',r[0]));leg.append(label)});
    drawChart(rows);
    drawTable(rows);
  }
  function drawTable(rows) {
    const table=node('table');table.setAttribute('aria-label','Habitantes empadronados por año');
    const header=node('tr');
    for(const title of ['Año',...rows.map(r=>r[0])]){const th=node('th',title);th.scope='col';header.append(th)}
    const head=node('thead');head.append(header);const tbody=node('tbody');
    for(let i=10;i>=0;i--){
      const row=node('tr');const th=node('th',2016+i);th.scope='row';row.append(th);
      rows.forEach(r=>row.append(node('td',r[2][i]===null?'Sin dato':fmt.format(r[2][i]))));tbody.append(row);
    }
    table.append(head,tbody);byId('pd-table').replaceChildren(table);
  }
  function drawChart(rows) {
    const el=byId('pd-chart'), note=byId('pd-note');el.replaceChildren();note.textContent='';
    const series=rows.map(r=>r[2][0]?r[2].map(n=>n===null?null:100*n/r[2][0]):[]);
    if(!series.some(s=>s.length)){note.textContent='Ninguno de los dos municipios tiene un dato de 2016. Consulta las cifras disponibles en la tabla.';return}
    const missing=rows.filter(r=>!r[2][0]).map(r=>r[0]);
    if(missing.length)note.textContent='Sin serie relativa para '+missing.join(' y ')+': no hay dato de partida en 2016.';
    const vals=series.flat().filter(Number.isFinite);
    const lo=Math.min(95,5*Math.floor(Math.min(...vals)/5)),hi=Math.max(105,5*Math.ceil(Math.max(...vals)/5));
    const x=i=>48+27*i, y=v=>172-145*(v-lo)/(hi-lo);
    const svgNode=(name,attrs,text)=>{const n=document.createElementNS('http://www.w3.org/2000/svg',name);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);if(text!=null)n.textContent=text;return n};
    const svg=svgNode('svg',{viewBox:'0 0 350 200',role:'img','aria-label':'Evolución relativa de la población de '+rows.map(r=>r[0]).join(' y ')+', base 2016 igual a 100. Datos exactos en la tabla.'});
    for(const v of [...new Set([lo,100,hi])].sort((a,b)=>a-b)){
      const cy=y(v);
      svg.append(svgNode('line',{x1:48,x2:318,y1:cy,y2:cy,stroke:v===100?'#809bac':'#d7e4ea','stroke-dasharray':v===100?'4 4':''}),svgNode('text',{x:40,y:cy+4,'text-anchor':'end',fill:'#40586b','font-size':11},fmt.format(v)));
    }
    [0,5,10].forEach(i=>svg.append(svgNode('text',{x:x(i),y:192,'text-anchor':'middle',fill:'#40586b','font-size':11},2016+i)));
    series.forEach((points,k)=>{
      let pen=false,d='';
      points.forEach((v,i)=>{if(v===null){pen=false;return}d+=(pen?'L':'M')+x(i)+' '+y(v)+' ';pen=true});
      if(!d)return;
      const stroke=k?'#a24a00':'#007968';
      svg.append(svgNode('path',{d,fill:'none',stroke,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round','stroke-dasharray':k?'6 5':''}),svgNode('circle',{cx:x(10),cy:y(points[10]),r:3.5,fill:stroke}));
    });
    el.append(svg);
  }
  window.addEventListener('hashchange',show);
  show();
})();
