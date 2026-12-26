"use strict";
// The competition wordmarks share Illustrator artboards. Extract only the
// original cup paths, preserving their contours, negative space and proportions.
// [first shape, last shape, centre x, baseline, height] in source coordinates.
const fs=require("node:fs"),path=require("node:path");
const root=path.join(__dirname,"../public/assets/brand"),out=path.join(root,"trophies");
const art={
 "ENG-CUP":[6,10,-3511.2,140.9,81.84],
 "GER-CUP":[35,41,-3293.9,140.91,73.76],
 "FRA-CUP":[11,13,-3511.3,242.75,84.6],
 "ITA-CUP":[0,5,-3294.6,242.69,83.25],
 CEC:[14,19,-2872.9,251.56,114.38],
 CONF:[20,21,-2591.7,251.52,114.28]
};
const gradient=(id,colors,attrs="")=>'<linearGradient id="'+id+'" '+attrs+'>'+colors.map(([x,c,a=1])=>'<stop offset="'+x+'%" stop-color="#'+c+'" stop-opacity="'+a+'"/>').join("")+'</linearGradient>';
const gold=gradient("gold",[[0,"955520"],[6,"f9c671"],[12,"fff6c3"],[17,"fffdf2"],[21,"f9c064"],[26,"99602c"],[31,"bd8837"],[39,"ffdf81"],[49,"fffce5"],[57,"f9cb70"],[66,"b56b23"],[72,"83401c"],[79,"dc9140"],[86,"ffefab"],[91,"ffffe7"],[96,"de9d49"],[100,"875123"]]);
const glass=gradient("glass",[[0,"061121"],[6,"405373"],[13,"19263b"],[35,"0a1019"],[58,"263348"],[82,"070e18"],[94,"273650"],[100,"040811"]]);
const sheen=gradient("sheen",[[2,"ffffff",.4],[18,"ffdd88",0],[34,"692900",.34],[35,"ffe79e",.2],[45,"ffffff",.64],[48,"ffdc99",.18],[62,"481500",.34],[79,"b87a2d",0],[98,"fffece",.32]],'x1="0" x2=".16" y1="0" y2="1"');
function trophy(id){
 const [first,last,cx,y,h]=art[id],file=fs.readFileSync(path.join(root,"cups",id+".svg"),"utf8");
 const shapes=file.match(/<(?:path|polygon|rect|polyline|circle|ellipse)\b[^>]+>/g).slice(first,last+1);
 if(shapes.length!==last-first+1)throw Error(id+" cup art missing");
 const shape=shapes.join("").replace(/ class="st\d+"/g,"");
 const svg=`<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" viewBox="0 0 240 264">
<!-- Generated from brand/cups/${id}.svg by tools/build-trophies.cjs -->
<defs>
${gold}
${glass}
${sheen}
<g id="form" transform="translate(120 213) scale(${(204/h).toFixed(6)}) translate(${-cx} ${-y})">${shape}</g>
<path id="star" d="M0 -5 1.3 -1.6 5 -1.4 2 1 3 4.5 0 2.4 -3 4.5 -2 1 -5 -1.4 -1.3 -1.6Z"/>
</defs>
<g stroke-linejoin="round">
<use xlink:href="#form" y="2.7" fill="#52290d" stroke="#69360d" stroke-width="1.4"/>
<use xlink:href="#form" y="1.4" fill="#b37329" stroke="#f9ca71" stroke-width=".8"/>
<use xlink:href="#form" fill="url(#gold)" stroke="#fff4bd" stroke-width=".75"/>
<use xlink:href="#form" fill="url(#sheen)"/>
<path fill="url(#gold)" d="M60 215H180L186 222H54Z"/>
<path fill="url(#glass)" d="M56 222H184L194 252H46Z" stroke="#815228"/>
<path fill="url(#gold)" d="M47 249H193L199 256H41ZM56 223H184V224H56Z"/>
<path fill="#120f0d" d="M41 256H199V259H41Z"/>
<g fill="#ffe6a3" transform="translate(120 236)"><use xlink:href="#star" x="-14"/><use xlink:href="#star" transform="scale(1.28)"/><use xlink:href="#star" x="14"/></g>
</g></svg>\n`;
 return svg;
}
if(require.main===module){
 fs.mkdirSync(out,{recursive:true});
 for(const id of Object.keys(art))fs.writeFileSync(path.join(out,id+".svg"),trophy(id));
}
module.exports={art,trophy};
