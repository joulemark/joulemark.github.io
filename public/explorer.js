// Shows up to three results of one task, machine, and core count, and keeps the choice in the
// address. Without JavaScript the form stays hidden and every result stays visible.
(() => {
  const form = document.querySelector('[data-explorer]');
  const groups = [...document.querySelectorAll('[data-comparison]')];
  if (!form || groups.length === 0) return;
  const [group, ...series] = form.querySelectorAll('select');
  const verdict = document.querySelector('[data-verdict]');
  const selects = [group, ...series];

  const current = () => groups.find((item) => item.dataset.comparison === group.value);
  const entries = () => [...current().querySelectorAll('li[data-entry]')];

  // A value counts only if it is one of the offered options.
  const offered = (select, value) => [...select.options].some((option) => option.value === value);

  const fill = () => {
    for (const [index, select] of series.entries()) {
      const options = entries().map((row) => new Option(row.dataset.name, row.dataset.entry));
      select.replaceChildren(select.options[0], ...options);
      select.value = options[index]?.value ?? '';
    }
  };

  // The address is untrusted.
  const read = () => {
    const params = new URLSearchParams(location.search);
    const wanted = params.get(group.name);
    group.value = offered(group, wanted) ? wanted : group.options[0].value;
    fill();
    if (!series.some((select) => params.has(select.name))) return;
    for (const select of series) {
      const value = params.get(select.name);
      select.value = offered(select, value) ? value : '';
    }
  };

  const line = (template, a, b) => {
    const paragraph = document.createElement('p');
    paragraph.textContent = template.replace('{a}', () => a).replace('{b}', () => b);
    return paragraph;
  };

  // Two results differ clearly only if neither their runs nor their intervals overlap.
  const compare = (chosen) => {
    const { lower, same, few, unrated } = verdict.dataset;
    if (chosen.length < 2) return [line(few)];
    return chosen.flatMap((first, index) =>
      chosen.slice(index + 1).map((second) => {
        // No verdict for a pair with a result that is not current.
        if (!('current' in first.dataset && 'current' in second.dataset))
          return line(unrated, first.dataset.name, second.dataset.name);
        const [a, b] = [first, second].sort((x, y) => x.dataset.low - y.dataset.low);
        const clear = Number(a.dataset.high) < Number(b.dataset.low);
        return line(clear ? lower : same, a.dataset.name, b.dataset.name);
      }),
    );
  };

  const apply = () => {
    for (const item of groups) item.hidden = item !== current();
    const slots = new Map();
    for (const [index, select] of series.entries())
      if (select.value && !slots.has(select.value)) slots.set(select.value, index + 1);
    for (const row of current().querySelectorAll('[data-entry]')) {
      const slot = slots.get(row.dataset.entry);
      row.hidden = !slot;
      if (slot) row.dataset.series = slot;
      else delete row.dataset.series;
    }
    verdict.replaceChildren(...compare(entries().filter((row) => !row.hidden)));
  };

  const write = () => {
    const url = new URL(location.href);
    for (const { name, value } of selects) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    history.replaceState(null, '', url);
  };

  form.addEventListener('change', (event) => {
    if (event.target === group) fill();
    apply();
    write();
  });
  read();
  apply();
  // Clean up a shared address; a plain visit keeps its plain address.
  const params = new URLSearchParams(location.search);
  if (selects.some((select) => params.has(select.name))) write();
  form.hidden = false;
  verdict.hidden = false;
})();
