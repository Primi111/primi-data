(()=>{'use strict';const el=document.getElementById('geo-results');const norm=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').trim().toUpperCase();let db=null;function p(msg){el.replaceChildren();const node=document.createElement('p');node.className='tiny muted';node.textContent=msg;el.append(node)}function draw(){if(!db){p('Distribución provincial: aún no se ha cargado un fichero territorial oficial. Puedes consultar el INE desde los enlaces inferiores.');return}const name=norm(document.getElementById('term').value),sex=document.getElementById('sex').value;if(document.getElementById('kind').value!=='nombre'){p('Distribución provincial de apellidos: todavía no disponible.');return}const rows=db.registros.filter(x=>norm(x.nombre)===name&&x.sexo===sex).sort((a,b)=>b.personas-a.personas);if(!rows.length){p('No hay datos provinciales cargados para esta búsqueda. No equivale a cero.');return}el.replaceChildren();const h=document.createElement('h3');h.textContent='Distribución por provincias';el.append(h);const sub=document.createElement('p');sub.className='tiny muted';sub.textContent='Fuente: INE · '+db.fecha_referencia+' · Solo provincias publicadas (≥5 personas). No sumar para obtener el total nacional.';el.append(sub);const table=document.createElement('table');const head=document.createElement('thead');const hr=document.createElement('tr');['Provincia','Personas','Distribución de filas publicadas'].forEach(t=>{const th=document.createElement('th');th.textContent=t;hr.append(th)});head.append(hr);table.append(head);const body=document.createElement('tbody');const max=rows[0].personas;rows.forEach(x=>{const tr=document.createElement('tr');const td=document.createElement('td');td.textContent=x.provincia;const n=document.createElement('td');n.textContent=x.personas.toLocaleString('es-ES');const bar=document.createElement('td');const outer=document.createElement('div');outer.className='bar';const inner=document.createElement('span');inner.style.width=(x.personas/max*100)+'%';outer.append(inner);bar.append(outer);tr.append(td,n,bar);body.append(tr)});table.append(body);const wrap=document.createElement('div');wrap.className='tablewrap';wrap.append(table);el.append(wrap)}document.getElementById('search').addEventListener('submit',draw);fetch('./ine-provincias.json',{cache:'no-store'}).then(r=>{if(!r.ok)throw Error('Sin datos provinciales');return r.json()}).then(d=>{if(!Array.isArray(d.registros)||!/^https:\/\/(www\.)?ine\.es\//.test(d.fuente))throw Error('Origen no validado');if(d.registros.some(x=>!Number.isInteger(x.personas)||x.personas<5||!x.provincia||!x.nombre||!['H','M'].includes(x.sexo)))throw Error('Registros no válidos');db=d;draw()}).catch(()=>draw())})();
/* PRIMI DATA · comparador municipal. Fuentes y años en el HTML. */
(() => {
  const panel = document.getElementById('vista-municipios');
  if (!panel) return;
  const data = JSON.parse(document.getElementById('pd-municipal-data').textContent);
  const old = document.getElementById('vista-nombres');
  const quiz = document.getElementById('vista-listillo');
  const health = document.getElementById('vista-salud');
  const nav = ['pd-nav-names','pd-nav-towns','pd-nav-quiz','pd-nav-health'].map(id=>document.getElementById(id));
  const selects = ['pd-a','pd-b'].map(id=>document.getElementById(id));
  const links = Array.from(panel.querySelectorAll('button[data-pair]'));
  const byId = id=>document.getElementById(id);
  const initial = ['DPOP8554','DPOP8095'];
  const fmt = new Intl.NumberFormat('es-ES',{useGrouping:'always'});
  const euros = new Intl.NumberFormat('es-ES',{style:'currency',currency:'EUR',maximumFractionDigits:0});
  const percent = new Intl.NumberFormat('es-ES',{style:'percent',maximumFractionDigits:1,signDisplay:'exceptZero'});
  const collator = new Intl.Collator('es',{sensitivity:'base'});
  let pair = [...initial];
  let year = 2026;
  let imageBlob=null, imageURL=null, rendering=0;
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
  const hashFor = p=>'#municipios/'+p.join('/')+(year===2026?'':'/'+year);
  const range=byId('pd-year');
  range.addEventListener('input',()=>{year=Number(range.value);history.replaceState(null,'',hashFor(pair));draw(false);});
  byId('pd-card-details').addEventListener('toggle',()=>{if(byId('pd-card-details').open&&!imageBlob)drawCard(pair.map(id=>data[id]));});
  byId('pd-share-card').addEventListener('click',async()=>{if(!imageBlob)return;try{await navigator.share({files:[cardFile(imageBlob)],title:'PRIMI DATA · El listillo de la clase'});}catch(e){if(e.name!=='AbortError')byId('pd-card-status').textContent='No se ha podido compartir. Puedes descargar el PNG.';}});
  function choose(p) {
    pair=p;
    history.replaceState(null,'',hashFor(p));
    draw();
  }
  function show() {
    const [page,a,b,y]=location.hash.slice(1).split('/');
    const on=page==='municipios', atQuiz=page==='listillo', atHealth=page==='salud';
    panel.hidden=!on;old.hidden=on||atQuiz||atHealth;quiz.hidden=!atQuiz;if(health)health.hidden=!atHealth;
    nav.forEach((link,i)=>{if(!link)return;if((atHealth?3:atQuiz?2:Number(on))===i)link.setAttribute('aria-current','page');else link.removeAttribute('aria-current')});
    if(atQuiz)startQuiz();
    if(on) {
      if(Object.hasOwn(data,a)&&Object.hasOwn(data,b))pair=[a,b];
      else pair=[...initial];
      year=/^20(?:1[6-9]|2[0-6])$/.test(y||'')?Number(y):2026;
      draw();
    }
  }
  function draw(refresh=true) {
    const rows=pair.map(id=>data[id]);
    const idx=year-2016;
    range.value=year;byId('pd-year-label').value=year;
    selects.forEach((s,i)=>s.value=pair[i]);
    links.forEach(button=>button.setAttribute('aria-pressed',String(button.dataset.pair===pair.join(','))));
    byId('pd-share').href=hashFor(pair);
    const readout=byId('pd-readout');readout.replaceChildren();
    rows.forEach(([name,province,pop,rent],i)=>{
      const card=node('section',null,'card pd-stat '+(i?'pd-b':'pd-a'));
      card.append(node('h3',name),node('p',province,'tiny muted'));
      const dl=node('dl');
      const change=pop[0]&&pop[idx]!==null?pop[idx]/pop[0]-1:null;
      for(const [label,value] of [
        ['Habitantes · '+year,pop[idx]===null?'Sin dato':fmt.format(pop[idx])],
        ['Cambio desde 2016',change===null?'No calculable':percent.format(change)],
        ['Renta neta media por persona · 2024',rent===null?'No publicada':euros.format(rent)]
      ]) dl.append(node('dt',label),node('dd',value));
      card.append(dl);readout.append(card);
    });
    const takeaway=byId('pd-takeaway');
    const changes=rows.map(r=>r[2][0]&&r[2][idx]!==null?r[2][idx]/r[2][0]-1:null);
    takeaway.textContent='';
    if(pair[0]===pair[1]) takeaway.textContent='Has elegido el mismo municipio. Cambia uno para ver el contraste.';
    else if(changes.every(x=>x!==null)) {
      const phrase=(row,change)=>row[0]+(change>0?' ganó un '+percent.format(Math.abs(change)).replace(/^\+/,'')+' de población':change<0?' perdió un '+percent.format(Math.abs(change)).replace(/^\+/,'')+' de población':' mantuvo el mismo número de habitantes');
      takeaway.textContent=(year===2026?'En diez años, ':'Entre 2016 y '+year+', ')+phrase(rows[0],changes[0])+(changes[0]*changes[1]<0?', mientras que ':' y ')+phrase(rows[1],changes[1])+'.';
    }
    const leg=byId('pd-legend');leg.replaceChildren();
    rows.forEach((r,i)=>{const label=node('span',null,i?'pd-b':'pd-a');label.append(node('i'),node('span',r[0]));leg.append(label)});
    const jumps=rows.map(r=>{
      const best=r[2].slice(0,idx+1).reduce((max,n,i,a)=>i&&n!==null&&a[i-1]!==null&&n-a[i-1]>max.delta?{delta:n-a[i-1],year:2016+i}:max,{delta:0,year:0});
      return r[0]+(best.year?': mayor subida anual hasta '+year+' en '+best.year+' (+'+fmt.format(best.delta)+')':': sin subidas anuales publicadas hasta '+year);
    });
    byId('pd-jumps').textContent=jumps.join(' · ')+'.';
    const diff=Math.abs(rows[0][3]-rows[1][3]);
    byId('pd-side').textContent=rows.every(r=>r[3]!==null)&&pair[0]!==pair[1]
      ? 'En 2024, la renta neta media de '+rows[0][0]+' y la de '+rows[1][0]+' distaban '+euros.format(diff)+' por persona. Saber eso no nos dice si se parecen sus alquileres, sus salarios o el coste de vivir allí.'
      : 'Que un municipio gane población no dice por qué. El padrón no separa aquí el efecto de nacimientos, defunciones y mudanzas.';
    drawChart(rows);
    if(refresh){drawTable(rows);drawNeighbors();}
    invalidateCard();
    if(byId('pd-card-details').open)drawCard(rows);

  }
  function metrics(r) {
    return r[2][0]&&r[3]!==null ? [r[2][10], r[2][10]/r[2][0]-1, r[3]] : null;
  }
  function drawNeighbors() {
    const out=byId('pd-neighbors');out.replaceChildren();
    const anchor=data[pair[0]], base=metrics(anchor);
    if(!base){out.append(node('p','Para este municipio falta algún dato comparable de 2016 o de renta. Elige otro como Municipio A.','muted'));return}
    const title=node('p','Si tomamos '+anchor[0]+' como referencia, estos son los tres más parecidos.');
    out.append(title,node('p',fmt.format(base[0])+' habitantes · '+percent.format(base[1])+' desde 2016 · '+euros.format(base[2])+' por persona (2024).','tiny muted'));
    const matches=items.flatMap(([id,row])=>{
      const m=metrics(row);
      return id===pair[0]||!m?[]:[{id,row,m,d:Math.hypot(Math.log2(m[0]/base[0]),(m[1]-base[1])/.20,(m[2]-base[2])/3000)}];
    }).sort((a,b)=>a.d-b.d||collator.compare(a.row[0],b.row[0])).slice(0,3);
    for(const {id,row,m} of matches){
      const line=node('div',null,'pd-neighbor');
      const info=node('div');
      info.append(node('strong',row[0]+' · '+row[1]),node('p',fmt.format(m[0])+' habitantes · '+percent.format(m[1])+' desde 2016 · '+euros.format(m[2])+' por persona (2024).','tiny muted'));
      const compare=node('button','Comparar');compare.type='button';compare.setAttribute('aria-label','Comparar '+anchor[0]+' con '+row[0]);
      compare.addEventListener('click',()=>{choose([pair[0],id]);selects[1].focus();});
      line.append(info,compare);out.append(line);
    }
  }

  function cardFile(blob){return new File([blob],'PRIMI-DATA-comparacion.png',{type:'image/png'});}
  function invalidateCard(){
    rendering++;imageBlob=null;
    if(imageURL){URL.revokeObjectURL(imageURL);imageURL=null}
    const link=byId('pd-download');link.hidden=true;link.removeAttribute('href');
    byId('pd-share-card').hidden=true;byId('pd-card-status').textContent='';
  }
  function drawCard(rows){
    const token=++rendering;
    const canvas=byId('pd-canvas'), ctx=canvas.getContext('2d');
    if(!ctx){byId('pd-card-status').textContent='No se pudo crear la imagen en este navegador.';return}
    const idx=year-2016;
    canvas.setAttribute('aria-label','Tarjeta de '+rows.map(r=>r[0]).join(' y ')+'. Población '+year+' y renta 2024.');
    const fill=(color,x,y,w,h)=>{ctx.fillStyle=color;ctx.fillRect(x,y,w,h)};
    const type=(text,x,y,size,color='#d9f4e8',bold=500,max=950)=>{
      ctx.fillStyle=color;ctx.font=bold+' '+size+'px system-ui, sans-serif';ctx.fillText(String(text),x,y,max);
    };
    fill('#103d37',0,0,1080,1080);fill('#ffdd91',68,58,80,9);
    type('PRIMI DATA',68,133,61,'#ffffff',800);
    type('El listillo de la clase',70,184,39,'#ffdd91',700);
    type('Se lo sabe, pero te enseña de dónde lo ha sacado.',70,239,28);
    type('DOS MUNICIPIOS EN CIFRAS',70,312,27,'#ffdd91',750);
    rows.forEach(([name,province,p,r],i)=>{
      const y=347+250*i;
      fill(i?'#fff1d1':'#e0f3e7',68,y,944,224);
      type(name,94,y+58,47,'#103d37',790,865);
      type(province,96,y+95,25,'#36534e',600);
      const n=p[idx], c=p[0]&&n!==null?'  ·  '+percent.format(n/p[0]-1)+' desde 2016':'';
      type('Población '+year+': '+(n===null?'sin dato':fmt.format(n))+c,96,y+150,32,'#103d37',700,865);
      type('Renta media por persona en 2024: '+(r===null?'sin dato':euros.format(r)),96,y+193,28,'#36534e',550,865);
    });
    type('Fuente: INE · Padrón municipal y Atlas de renta.',70,930,28);
    type('primi111.github.io/primi-data',70,982,24,'#ffdd91');
    canvas.toBlob(blob=>{
      if(token!==rendering)return;
      if(!blob){byId('pd-card-status').textContent='No se pudo generar el PNG.';return}
      if(imageURL)URL.revokeObjectURL(imageURL);
      imageBlob=blob;imageURL=URL.createObjectURL(blob);
      const link=byId('pd-download');link.href=imageURL;link.hidden=false;
      if(typeof navigator.share==='function'&&typeof navigator.canShare==='function'&&typeof File==='function'){
        byId('pd-share-card').hidden=!navigator.canShare({files:[cardFile(blob)]});
      }
    },'image/png');
  }

  let quizStarted=false;
  async function startQuiz(){
    if(quizStarted)return;quizStarted=true;
    const popLink='https://www.ine.es/jaxiT3/Tabla.htm?t=2871';
    const rentLink='https://www.ine.es/jaxiT3/Tabla.htm?t=31106';
    const a=data.DPOP8554,b=data.DPOP8095,m=data.DPOP13669,c=data.DPOP13597;
    const growth=r=>r[2][10]/r[2][0]-1;
    const qs=[
      {q:'¿Qué municipio perdió habitantes entre 2016 y 2026?',choices:[a[0],b[0]],win:1,details:b[0]+' pasó de '+fmt.format(b[2][0])+' a '+fmt.format(b[2][10])+' habitantes. '+a[0]+' creció un '+percent.format(growth(a)).replace(/^\+/,'')+'.',url:popLink},
      {q:'¿Cuál tenía más renta neta media por persona en 2024?',choices:[m[0],c[0]],win:m[3]>c[3]?0:1,details:m[0]+': '+euros.format(m[3])+'. '+c[0]+': '+euros.format(c[3])+'. Es renta media, no salario.',url:rentLink}
    ];
    try{
      const response=await fetch('./ine-municipios.json');
      if(response.ok){
        const {registros}=await response.json();
        const madrid=registros.find(row=>row.municipio==='Madrid'),malagon=registros.find(row=>row.municipio==='Malagón');
        if(madrid&&malagon)qs.unshift({q:'¿Dónde era más típico llamarse Primitivo por cada 1.000 habitantes?',choices:['Madrid','Malagón'],win:madrid.por_mil>malagon.por_mil?0:1,details:'En Madrid vivían '+madrid.personas+' Primitivos y en Malagón '+malagon.personas+'. Por habitante, en Malagón era unas '+Math.round(malagon.por_mil/madrid.por_mil)+' veces más frecuente.',url:'https://www.ine.es/tnombres/formGeneral.do?L=0&vista=5'});
      }
    }catch{}
    let i=0,score=0;
    const question=byId('pd-question'),progress=byId('pd-quiz-progress'),answers=byId('pd-answers'),feedback=byId('pd-feedback'),source=byId('pd-quiz-source'),next=byId('pd-quiz-next');
    function prompt(focus=false){
      answers.replaceChildren();feedback.textContent='';source.hidden=true;next.hidden=true;
      if(i===qs.length){
        progress.textContent='RETO TERMINADO';question.textContent=score+' de '+qs.length+' aciertos';
        feedback.textContent=score===qs.length?'Hoy el listillo eres tú.':'Lo bueno es descubrir lo que no esperabas.';
        next.textContent='Volver a jugar';next.hidden=false;
      }else{
        const q=qs[i];
        progress.textContent='PREGUNTA '+(i+1)+' DE '+qs.length;question.textContent=q.q;
        for(const [j,label] of q.choices.entries()){
          const b=node('button',label);b.type='button';b.setAttribute('aria-pressed','false');
          b.addEventListener('click',()=>{
            if(j===q.win)score++;
            answers.querySelectorAll('button').forEach((el,k)=>{el.setAttribute('aria-pressed',String(j===k));el.disabled=true;});
            feedback.textContent=(j===q.win?'¡Correcto! ':'Era '+q.choices[q.win]+'. ')+q.details;
            source.href=q.url;source.hidden=false;
            next.textContent=i===qs.length-1?'Ver resultado':'Siguiente pregunta';next.hidden=false;
          });
          answers.append(b);
        }
      }
      if(focus)question.focus();
    }
    next.addEventListener('click',()=>{if(i===qs.length){i=0;score=0;}else i++;prompt(true);});
    prompt();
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
    const selected=year-2016;
    if(selected!==0&&selected!==10)svg.append(svgNode('line',{x1:x(selected),x2:x(selected),y1:27,y2:172,stroke:'#6f8995','stroke-dasharray':'3 3'}));
    [0,5,10].forEach(i=>svg.append(svgNode('text',{x:x(i),y:192,'text-anchor':'middle',fill:'#40586b','font-size':11},2016+i)));
    series.forEach((points,k)=>{
      let pen=false,d='';
      points.forEach((v,i)=>{if(v===null){pen=false;return}d+=(pen?'L':'M')+x(i)+' '+y(v)+' ';pen=true});
      if(!d)return;
      const stroke=k?'#a24a00':'#007968';
      svg.append(svgNode('path',{d,fill:'none',stroke,'stroke-width':3,'stroke-linecap':'round','stroke-linejoin':'round','stroke-dasharray':k?'6 5':''}),...(points[selected]===null?[]:[svgNode('circle',{cx:x(selected),cy:y(points[selected]),r:4.5,fill:stroke,stroke:'#fff','stroke-width':1})]));
    });
    el.append(svg);
  }
  window.addEventListener('hashchange',show);
  show();
})();

/* Radar respiratorio. Las dos series vienen del mismo informe andaluz. */
(() => {
  const by = id => document.getElementById('pd-health-'+id);
  if (!by('scope')) return; // Compatible con el HTML anterior si el navegador conserva la caché.
  const snapshot = JSON.parse(by('data').textContent);
  const viruses = ['Gripe','COVID-19','VRS'];
  const colors = ['#9b410b','#1b65a3','#10705c'];
  const dashes = ['','7 4','2 4'];
  const decimal = new Intl.NumberFormat('es-ES',{minimumFractionDigits:1,maximumFractionDigits:1});
  const dates = new Intl.DateTimeFormat('es-ES',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
  const recent = snapshot.series.primaria.at(-1);
  const scope = by('scope'), week = by('week'), metric = by('metric');
  const label = row => 'Semana '+row[0]+' de '+snapshot.year;
  const lastDay = row => dates.format(new Date(row[2]+'T00:00:00Z'));
  const day = iso => dates.format(new Date(iso+'T00:00:00Z'));
  function node(tag,text){const n=document.createElement(tag);if(text!=null)n.textContent=text;return n;}
  function svgNode(tag,attrs,text){
    const n=document.createElementNS('http://www.w3.org/2000/svg',tag);
    for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);
    if(text!=null)n.textContent=text;return n;
  }
  for(const row of snapshot.series.primaria.slice().reverse()){
    const option=node('option',label(row));option.value=row[0];week.append(option);
  }
  by('stamp').textContent='Última semana incorporada: '+recent[0]+'/'+snapshot.year+' · hasta el '+lastDay(recent)+'.';
  function draw(){
    const series=snapshot.series[scope.value], position=series.findIndex(r=>r[0]===Number(week.value)), row=series[position];
    const isRate=metric.value==='tasa';
    const idx=isRate?6:5;
    const unit=isRate?'Casos estimados por 100.000 habitantes':'Porcentaje de muestras analizadas que dieron positivo';
    by('period').textContent='Del '+day(row[1])+' al '+lastDay(row)+' · '+row[3]+' muestras analizadas'+(scope.value==='primaria'&&row===series.at(-1)?' · datos sujetos a revisión.':'.');
    by('units').textContent=unit+'.';
    by('legend').textContent='Gripe: línea continua · COVID-19: trazos largos · VRS: puntos. La línea vertical señala la semana elegida.';
    by('source').href=snapshot.report+'#page='+(scope.value==='primaria'?12:16);
    by('values').replaceChildren(...viruses.map((v,k)=>{
      const card=node('section');card.style.setProperty('--metric',colors[k]);
      const prev=series[position-1];
      const delta=prev?Math.round((row[idx][k]-prev[idx][k])*10)/10:null;
      const change=delta===null?'Sin semana previa en esta vista':delta===0?'Sin cambio frente a la semana previa':(delta>0?'+':'−')+decimal.format(Math.abs(delta))+(isRate?' por 100.000 hab.':' puntos porcentuales')+' frente a la semana previa';
      card.append(node('h4',v),node('strong',decimal.format(row[idx][k])+(isRate?'':' %')),node('p',row[4][k]+' de '+row[3]+' muestras positivas'),node('small',change));
      return card;
    }));
    by('table-caption').textContent=scope.selectedOptions[0].textContent+' · '+unit;
    by('table').replaceChildren(...series.map(r=>{
      const tr=node('tr'), th=node('th',String(r[0]));th.scope='row';
      tr.append(th,node('td',r[3]),...r[idx].map(v=>node('td',decimal.format(v))));
      return tr;
    }));
    const max=Math.max(...series.flatMap(r=>r[idx]));
    const mag=Math.pow(10,Math.floor(Math.log10(max||1)));
    const step=([1,2,2.5,5,10].find(s=>s*mag/4>=max/4)||10)*mag/4;
    const high=4*step, x=i=>48+i*39, y=v=>158-132*v/high;
    const svg=svgNode('svg',{viewBox:'0 0 344 183',role:'img','aria-label':'Evolución semanal de gripe, COVID-19 y VRS. Valores exactos en la tabla.'});
    for(let i=0;i<=4;i++){
      const v=i*step, cy=y(v);
      svg.append(svgNode('line',{x1:48,x2:321,y1:cy,y2:cy,stroke:'#d7e4ea'}),svgNode('text',{x:40,y:cy+4,'text-anchor':'end',fill:'#40586b','font-size':10},new Intl.NumberFormat('es-ES',{maximumFractionDigits:3}).format(v)));
    }
    series.forEach((r,i)=>svg.append(svgNode('text',{x:x(i),y:176,'text-anchor':'middle',fill:'#40586b','font-size':10},r[0])));
    svg.append(svgNode('line',{x1:x(position),x2:x(position),y1:24,y2:162,stroke:'#607889','stroke-dasharray':'3 3'}));
    viruses.forEach((_,k)=>{
      const d=series.map((r,i)=>(i?'L':'M')+x(i)+' '+y(r[idx][k])).join(' ');
      svg.append(svgNode('path',{d,fill:'none',stroke:colors[k],'stroke-width':2.5,'stroke-linecap':'round','stroke-dasharray':dashes[k]}),svgNode('circle',{cx:x(position),cy:y(row[idx][k]),r:3.5,fill:colors[k],stroke:'#fff'}));
    });
    by('chart').replaceChildren(svg);
  }
  for(const select of [scope,week,metric])select.addEventListener('change',draw);
  by('csv').addEventListener('click',()=>{
    const fields=['Año','Semana','Inicio','Fin','Ámbito','Muestras','Gripe positivas','COVID-19 positivas','VRS positivas','Gripe positividad %','COVID-19 positividad %','VRS positividad %','Gripe tasa por 100.000','COVID-19 tasa por 100.000','VRS tasa por 100.000'];
    const rows=snapshot.series[scope.value].map(r=>[snapshot.year,...r.slice(0,3),scope.value,r[3],...r[4],...r[5].map(v=>decimal.format(v)),...r[6].map(v=>decimal.format(v))]);
    const file=new Blob(['\ufeff'+[fields,...rows].map(r=>r.join(';')).join('\r\n')+'\r\n'],{type:'text/csv;charset=utf-8'});
    const url=URL.createObjectURL(file), a=node('a');
    a.href=url;a.download='primi-data-radar-'+scope.value+'-'+snapshot.year+'.csv';document.body.append(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(url),2000);
  });
  draw();
})();
