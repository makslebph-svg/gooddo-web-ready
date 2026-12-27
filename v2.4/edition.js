const toggleMenu = document.querySelector('.menu-switch');
const bar = toggleMenu.closest('.route-hud');
function setMenu(open) {
  bar.classList.toggle('expanded',open);
  toggleMenu.setAttribute('aria-expanded',String(open));
  toggleMenu.textContent=open?'Закрыть':'Меню';
}
toggleMenu.onclick=()=>setMenu(!bar.classList.contains('expanded'));
document.addEventListener('click',e=>{
  if(!toggleMenu.contains(e.target) && bar.classList.contains('expanded')) {
    const restoreFocus = e.target.closest('.route-nav') && !e.detail;
    setMenu(false);
    if (restoreFocus) toggleMenu.focus({preventScroll:true});
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape' && bar.classList.contains('expanded')){
    setMenu(false);
    toggleMenu.focus();
  }
});
bar.addEventListener('focusout',e=>{if(e.relatedTarget && !bar.contains(e.relatedTarget))setMenu(false)});
matchMedia('(max-width:960px)').addEventListener('change',()=>setMenu(false));
const pdfLink = bar.querySelector('.presentation-link').cloneNode(true);
pdfLink.className='mobile-pdf';
bar.querySelector('.route-nav').append(pdfLink);
for (const id of ['prev','next']) document.getElementById(id).setAttribute('aria-label',id==='prev'?'Предыдущий проект':'Следующий проект');
