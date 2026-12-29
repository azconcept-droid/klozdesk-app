(() => {
  const overlay = document.getElementById('klozdesk-loader');
  const message = overlay.querySelector('[role="status"]');
  const reload = overlay.querySelector('button');
  const destinations = {
    today:'Today', deals:'Deals', review:'Review', capture:'Capture',
    knowledge:'Knowledge', settings:'Settings', integrations:'Integrations'
  };
  const route = location.pathname.split('/').filter(Boolean)[0];
  const destination = Object.hasOwn(destinations, route) ? destinations[route] : 'your workspace';
  let timer, slow, previousFocus;
  const locked = new Map();
  function lock() {
    for (const element of document.body.children) {
      if (element === overlay || ['SCRIPT','STYLE'].includes(element.tagName)) continue;
      if (!locked.has(element)) locked.set(element, element.inert);
      element.inert = true;
    }
  }
  function show(label = 'Opening ' + destination + '\u2026') {
    clearTimeout(timer);
    clearTimeout(slow);
    if (!overlay.contains(document.activeElement)) previousFocus = document.activeElement;
    overlay.hidden = false;
    overlay.classList.remove('is-leaving');
    reload.hidden = true;
    message.textContent = label;
    lock();
    slow = setTimeout(() => {
      message.textContent = navigator.onLine
        ? 'This is taking longer than usual. You can wait or reload.'
        : 'You\u2019re offline. Reconnect, then reload.';
      reload.hidden = false;
    }, 12000);
  }
  function hide() {
    observer.disconnect();
    clearTimeout(slow);
    clearTimeout(timer);
    for (const [element,inert] of locked) element.inert = inert;
    locked.clear();
    overlay.classList.add('is-leaving');
    if (previousFocus?.isConnected && previousFocus !== document.body) previousFocus.focus();
    timer = setTimeout(() => { overlay.hidden = true; },
      matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 160);
  }
  const observer = new MutationObserver(() => {
    if (document.querySelector('.sc-host button')) hide();
    else lock();
  });
  reload.addEventListener('click', () => location.reload());
  window.KlozdeskLoader = {show,hide};
  show();
  observer.observe(document.body,{childList:true,subtree:true});
})();
