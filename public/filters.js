// Filters the results table and keeps the filter state in the address.
// Without JavaScript the filter form stays hidden and every row stays visible.
(() => {
  const form = document.querySelector('[data-filters]');
  if (!form) return;
  const selects = [...form.querySelectorAll('select')];
  const groups = [...document.querySelectorAll('[data-group]')];
  const empty = document.querySelector('[data-empty]');

  // The address is untrusted: a value counts only if it is one of the offered options.
  const read = () => {
    const params = new URLSearchParams(location.search);
    for (const select of selects) {
      const wanted = params.get(select.name);
      select.value = [...select.options].some((option) => option.value === wanted) ? wanted : '';
    }
  };

  const apply = () => {
    const { language, ...shared } = Object.fromEntries(
      selects.map((select) => [select.name, select.value]),
    );
    for (const group of groups) {
      const wanted = Object.entries(shared).every(
        ([name, value]) => !value || group.dataset[name] === value,
      );
      let rows = 0;
      for (const row of group.querySelectorAll('tbody tr')) {
        row.hidden = Boolean(language) && row.dataset.language !== language;
        if (!row.hidden) rows += 1;
      }
      group.hidden = !wanted || rows === 0;
    }
    empty.hidden = groups.some((group) => !group.hidden);
  };

  const write = () => {
    const url = new URL(location.href);
    for (const { name, value } of selects) {
      if (value) url.searchParams.set(name, value);
      else url.searchParams.delete(name);
    }
    history.replaceState(null, '', url);
  };

  const update = () => {
    apply();
    write();
  };

  form.addEventListener('change', update);
  read();
  update();
  form.hidden = false;
})();
