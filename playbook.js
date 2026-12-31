const playbook=document.querySelector('.fe-playbook');
if(playbook){
 const choices=playbook.querySelectorAll('.fe-switch button');
 for(const button of choices)button.addEventListener('click',()=>{
  for(const choice of choices){
   const active=choice===button;
   choice.setAttribute('aria-pressed',String(active));
   document.getElementById(choice.getAttribute('aria-controls')).hidden=!active;
  }
 });
}
