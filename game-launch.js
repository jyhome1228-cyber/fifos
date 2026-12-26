/* Open the game in one named top-level window without reloading a running career. */
(function(root){
  "use strict";
  const NAME="forzaeleven-game";
  function launcher(win){
    let gameWindow=null;
    function focus(target){try{target.focus()}catch(_){}}
    function open(url){
      if(!(url instanceof URL))url=new URL(url,win.location.href);
      if(url.origin!==win.location.origin||!/(?:^|\/)game\/?$/.test(url.pathname))return false;
      try{
        if(gameWindow&&!gameWindow.closed){focus(gameWindow);return true;}
      }catch(_){gameWindow=null}
      const mobile=win.matchMedia("(max-width: 760px), (pointer: coarse)").matches;
      let features="";
      if(!mobile){
        const width=Math.min(1600,Math.max(320,Math.floor((win.screen.availWidth||win.innerWidth)*0.92)));
        const height=Math.min(1000,Math.max(300,Math.floor((win.screen.availHeight||win.innerHeight)*0.90)));
        const left=Math.round((win.screen.availLeft||0)+((win.screen.availWidth||width)-width)/2);
        const top=Math.round((win.screen.availTop||0)+((win.screen.availHeight||height)-height)/2);
        features="popup=yes,width="+width+",height="+height+",left="+left+",top="+top+",resizable=yes,scrollbars=yes";
      }
      try{
        gameWindow=win.open("",NAME,features);
        if(!gameWindow||gameWindow.closed){gameWindow=null;return false;}
        // A blank window is new. A previously named game window may contain an
        // active match or sign-in state: only focus it, never navigate it again.
        let blank=false;
        try{blank=gameWindow.location.href==="about:blank";}catch(_){}
        if(blank)gameWindow.location.replace(url.href);
        focus(gameWindow);
        return true;
      }catch(_){gameWindow=null;return false;}
    }
    return {open};
  }
  if(typeof module!=="undefined"&&module.exports){module.exports={launcher,NAME};return}
  if(!root.document)return;
  const doc=root.document,game=launcher(root);
  let dialog=null,lastTrigger=null;
  function showBlocked(url,anchor){
    lastTrigger=anchor;
    if(!dialog){
      dialog=doc.createElement("dialog");
      dialog.className="fe-launch-dialog";
      dialog.setAttribute("aria-labelledby","fe-launch-title");
      dialog.setAttribute("aria-describedby","fe-launch-description");
      dialog.innerHTML='<div class="fe-launch-dialog-head"><h2 id="fe-launch-title">게임 창을 열 수 없습니다</h2><button class="fe-launch-close" type="button" aria-label="닫기">×</button></div><p id="fe-launch-description">브라우저에서 팝업을 차단했습니다. 팝업을 허용한 뒤 다시 시도하거나 현재 탭에서 실행할 수 있습니다.</p><div class="fe-launch-dialog-actions"><button type="button" class="fe-launch-retry">다시 열기</button><a class="fe-launch-same" target="_self">현재 탭에서 실행</a></div>';
      doc.body.append(dialog);
      dialog.querySelector(".fe-launch-close").addEventListener("click",()=>dialog.close());
      dialog.addEventListener("close",()=>lastTrigger?.focus());
      dialog.querySelector(".fe-launch-retry").addEventListener("click",()=>{
        const link=dialog.querySelector(".fe-launch-same");
        if(game.open(new URL(link.href)))dialog.close();
      });
    }
    dialog.querySelector(".fe-launch-same").href=url.href;
    if(typeof dialog.showModal==="function"){if(!dialog.open)dialog.showModal();}
    else{dialog.setAttribute("open","");dialog.querySelector(".fe-launch-close").onclick=()=>dialog.removeAttribute("open");}
  }
  doc.addEventListener("click",event=>{
    const anchor=event.target.closest?.("a[data-game-launch]");
    if(!anchor||event.defaultPrevented||event.button!==0||event.ctrlKey||event.metaKey||event.shiftKey||event.altKey)return;
    const url=new URL(anchor.href,root.location.href);
    if(url.origin!==root.location.origin||!/(?:^|\/)game\/?$/.test(url.pathname))return;
    event.preventDefault();
    if(!game.open(url))showBlocked(url,anchor);
  });
})(typeof window!=="undefined"?window:globalThis);
