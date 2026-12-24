(() => {
  const filter = document.querySelector('.library-controls');
  const search = document.querySelector('#library-search');
  const category = document.querySelector('#library-category');
  const status = document.querySelector('#library-status');
  const showMore = document.querySelector('#show-more');
  const buttons = Array.from(filter.querySelectorAll('[data-type-filter]'));
  const pageSize = 12;
  const normalize = value => value.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replaceAll('đ', 'd');
  const entries = Array.from(document.querySelectorAll('[data-entry]'), element => ({
    element,
    index: normalize(element.dataset.search),
  }));
  let type = '';
  let limit = pageSize;

  function update() {
    const words = normalize(search.value.trim()).split(/\s+/).filter(Boolean);
    let count = 0;
    for (const { element, index } of entries) {
      const matches = (!type || element.dataset.type === type)
        && (!category.value || element.dataset.category === category.value)
        && words.every(word => index.includes(word));
      if (matches) count += 1;
      element.hidden = !matches || count > limit;
    }
    status.textContent = count ? `Hiển thị ${Math.min(count, limit)} / ${count} bài` : 'Không tìm thấy bài phù hợp.';
    showMore.hidden = count <= limit;
  }

  function reset() {
    limit = pageSize;
    update();
  }

  search.addEventListener('input', reset);
  category.addEventListener('change', reset);
  for (const button of buttons) {
    button.addEventListener('click', () => {
      type = button.dataset.typeFilter;
      for (const option of buttons) option.setAttribute('aria-pressed', String(option === button));
      reset();
    });
  }
  showMore.addEventListener('click', () => {
    limit += pageSize;
    update();
  });

  filter.hidden = false;
  status.hidden = false;
  update();
})();
