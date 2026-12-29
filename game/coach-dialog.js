"use strict";
(function(root){
 // Presentation only: the career guide remains inline. Never open a modal,
 // delay navigation, duplicate a next action or intercept the match button.
 function mount(app,c,portrait){
  const guide=app.querySelector(".coach-guide.om-welcome");
  if(!guide||!c||!portrait||guide.querySelector(".coach-compact-portrait"))return;
  guide.insertAdjacentHTML("afterbegin",'<span class="coach-compact-portrait" aria-hidden="true">'+portrait+'</span>');
 }
 // Retain callers of the old presentation API; there is no modal state.
 function reset(){}
 function closeForGuide(){}
 root.FIFOSCoachDialog={mount,reset,closeForGuide};
})(globalThis);
