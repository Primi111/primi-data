(() => {
  'use strict';
  const target = document.getElementById('municipal-results');
  if (!target) return;

  const form = document.getElementById('search');
  const term = document.getElementById('term');
  const sex = document.getElementById('sex');
  const kind = document.getElementById('kind');
  const source = 'https://www.ine.es/tnombres/formGeneral.do?L=0&vista=5';
  const collator = new Intl.Collator('es');
  const integers = new Intl.NumberFormat('es-ES');
  const rates = new Intl.NumberFormat('es-ES', { minimumFractionDigits: 3, maximumFractionDigits: 3 });
  const normalize = value => String(value || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toUpperCase().trim();
  const byCount = (a, b) => b.personas - a.personas || collator.compare(a.municipio, b.municipio);
  const byRate = (a, b) => b.por_mil - a.por_mil || byCount(a, b);
  let db = null;
  let loaded = false;
  let showingRanking = false;

  function node(tag, value, className) {
    const element = document.createElement(tag);
    if (value !== undefined) element.textContent = value;
    if (className) element.className = className;
    return element;
  }

  function draw() {
    const canRank = kind.value === 'nombre' && normalize(term.value) === 'PRIMITIVO' && sex.value === 'H';
    if (canRank && showingRanking) return;
    showingRanking = false;
    target.replaceChildren();
    if (!canRank) {
      target.append(node('p', 'Aún no hay desglose municipal verificado para esta búsqueda. Consulta el INE para obtenerlo.', 'muted'));
      return;
    }
    if (!db) {
      target.append(node('p', loaded ? 'Datos municipales no disponibles.' : 'Cargando datos municipales…', 'muted'));
      return;
    }
    showingRanking = true;
    const counts = [...db.registros].sort(byCount);
    const frequencies = [...db.registros].sort(byRate);
    target.append(
      node('h3', '¿Dónde es más típico?'),
      node('p', 'Compara dónde viven más personas con este nombre y dónde es más frecuente por cada 1.000 habitantes.'),
      node('p', integers.format(counts.length) + ' municipios publicados · ' + integers.format(db.total_personas_en_municipios_publicados) + ' personas en esas localidades. No es el total nacional.', 'tiny muted')
    );

    const highlights = node('div', undefined, 'statgrid');
    for (const [label, place, measure] of [
      ['Más personas', counts[0].municipio, integers.format(counts[0].personas) + ' personas'],
      ['Más frecuente', frequencies[0].municipio, rates.format(frequencies[0].por_mil) + ' por cada 1.000 habitantes']
    ]) {
      const card = node('div', undefined, 'stat');
      card.append(node('small', label + ' entre los municipios publicados'), node('strong', place), node('small', measure));
      highlights.append(card);
    }
    target.append(highlights);

    const modes = node('fieldset', undefined, 'municipal-order');
    modes.append(node('legend', 'Ordenar municipios por'));
    function option(value, text) {
      const label = node('label');
      const radio = node('input');
      radio.type = 'radio';
      radio.name = 'municipal-order';
      radio.value = value;
      label.append(radio, node('span', text));
      modes.append(label);
      return radio;
    }
    const people = option('personas', 'Más personas');
    const rate = option('por_mil', 'Más frecuente por cada 1.000');
    people.checked = true;
    target.append(modes);

    const input = node('input');
    input.type = 'search';
    input.placeholder = 'Filtrar municipio (por ejemplo, Burgos)';
    input.setAttribute('aria-label', 'Filtrar municipios');
    const info = node('p', '', 'tiny muted');
    info.setAttribute('role', 'status');
    target.append(input, info);

    const wrap = node('div', undefined, 'tablewrap');
    const table = node('table');
    table.setAttribute('aria-label', 'Ranking de municipios publicados por el INE');
    const thead = node('thead');
    const header = node('tr');
    const nameColumn = node('th', 'Municipio');
    const countColumn = node('th', 'Personas');
    const rateColumn = node('th', 'Por 1.000 habitantes');
    for (const column of [nameColumn, countColumn, rateColumn]) {
      column.scope = 'col';
      header.append(column);
    }
    thead.append(header);
    const tbody = node('tbody');
    table.append(thead, tbody);
    wrap.append(table);
    target.append(wrap);

    function render() {
      const list = rate.checked ? frequencies : counts;
      const activeColumn = rate.checked ? rateColumn : countColumn;
      const inactiveColumn = rate.checked ? countColumn : rateColumn;
      activeColumn.setAttribute('aria-sort', 'descending');
      inactiveColumn.removeAttribute('aria-sort');
      const query = normalize(input.value);
      const rows = list.filter(entry => normalize(entry.municipio).includes(query));
      info.textContent = !rows.length
        ? 'No aparece ningún municipio con ese filtro. El INE solo publica municipios con al menos 5 personas para esta consulta.'
        : (rows.length === 1 ? '1 municipio coincidente.' : integers.format(rows.length) + ' municipios coincidentes.');
      const fragment = document.createDocumentFragment();
      for (const record of rows) {
        const row = node('tr');
        for (const value of [record.municipio, integers.format(record.personas), rates.format(record.por_mil)]) row.append(node('td', value));
        fragment.append(row);
      }
      tbody.replaceChildren(fragment);
    }
    modes.addEventListener('change', render);
    input.addEventListener('input', render);
    render();
    target.append(node('p', 'Fuente: INE · Censo anual de población, 01/01/2025 · Primitivo (hombres). Los municipios no publicados no equivalen a cero.', 'tiny muted'));
  }

  form.addEventListener('submit', draw);
  draw();
  fetch('./ine-municipios.json', { cache: 'no-store' })
    .then(response => {
      if (!response.ok) throw Error('Sin fichero');
      return response.json();
    })
    .then(data => {
      if (data.fuente !== source || data.nombre !== 'PRIMITIVO' || data.sexo !== 'H'
        || !Number.isInteger(data.total_personas_en_municipios_publicados)
        || !Array.isArray(data.registros) || !data.registros.length
        || data.registros.some(record => typeof record.municipio !== 'string' || !record.municipio.trim()
          || !Number.isInteger(record.personas) || record.personas < 5
          || !Number.isFinite(record.por_mil) || record.por_mil < 0)) throw Error('Datos inválidos');
      db = data;
    })
    .catch(() => { db = null; })
    .finally(() => { loaded = true; draw(); });
})();
