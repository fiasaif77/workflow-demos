const featuredLink = document.querySelector('[data-featured-demo]');
const controls = [...document.querySelectorAll('[data-featured-step]')]
  .sort((left, right) => Number(left.dataset.featuredStep) - Number(right.dataset.featuredStep));

featuredLink?.addEventListener('click', event => {
  if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  for (const control of controls) {
    if (control.hasAttribute('data-featured-uncheck') && !control.checked) continue;
    control.click();
  }
});
