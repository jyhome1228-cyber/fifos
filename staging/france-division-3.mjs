// Planning data only. No registration in the live career or pack catalogs.
export const league={id:'FRA3',name:'Ligue Royale 3',nameKo:'리그 루아얄 3',country:'France',fictional:true,teamCount:16,playersPerTeam:27,enabled:false};
const positions='GK CB CB LB CDM CM RW ST LW GK RB CB LB CM CAM RM ST LM GK CB RB LB CDM CM CAM ST RW'.split(' ');
const clubs=[
 ['Dunkerque','Écume de Dunkerque','에큄 드 됭케르크','DKE','123E65','8CE1F2','Stade des Dunes Bleues',14400,71,'방파제와 흰 포말'],
 ['Calais','Dentelle de Calais','당텔 드 칼레','DCL','9F203D','FFF4DE','Parc des Tisserands',11800,68,'레이스 문양과 등대'],
 ['Orléans','Oriflamme d’Orléans','오리플람 도를레앙','ORF','582D78','FFC946','Stade des Étendards',15200,72,'황금 깃발과 성벽'],
 ['Tours','Trois Arches de Tours','트루아 아르슈 드 투르','TAT','177C74','F5FBF8','Parc des Arches',12600,70,'세 개의 아치와 물결'],
 ['Colmar','Cigognes de Colmar','시고뉴 드 콜마르','CGC','B6242D','FFFFFF','Stade des Pignons',9400,67,'황새와 박공지붕'],
 ['Mulhouse','Rouages de Mulhouse','루아주 드 뮐루즈','RML','222C37','FF802B','Parc des Forges',13100,69,'톱니바퀴와 불꽃'],
 ['Chambéry','Cimes de Chambéry','심 드 샹베리','CCH','124E92','F4DE83','Stade des Quatre Cimes',10900,68,'네 봉우리와 별'],
 ['Annecy','Cristal d’Annecy','크리스탈 다네시','CAN','00A5C1','072940','Parc du Cristal',13700,71,'호수에 비친 설산'],
 ['Nîmes','Portique de Nîmes','포르티크 드 님','PDN','802334','E9B865','Stade du Portique',17800,72,'석조 기둥과 월계수'],
 ['Béziers','Écluses de Béziers','에클뤼즈 드 베지에','EDB','294CAA','F58270','Stade des Neuf Écluses',10300,66,'아홉 수문과 태양'],
 ['Bayonne','Marée de Bayonne','마레 드 바욘','MDB','0D6956','F7E9D1','Parc des Deux Rives',12800,70,'두 강이 합쳐지는 물결'],
 ['Biarritz','Récifs de Biarritz','레시프 드 비아리츠','RBI','162745','F26986','Stade du Grand Large',8900,67,'암초와 대서양 파도'],
 ['Poitiers','Flèches de Poitiers','플레슈 드 푸아티에','FPO','5B2783','E7C9FF','Parc des Flèches',11600,69,'첨탑과 날개'],
 ['Niort','Dragons de Niort','드라공 드 니오르','DNI','264535','C4DB61','Stade du Dragon Vert',9700,68,'녹색 용과 탑'],
 ['Limoges','Émail de Limoges','에마유 드 리모주','EML','155EA6','F9F3DA','Stade de la Porcelaine',14600,71,'도자기 테두리와 불꽃'],
 ['Brive-la-Gaillarde','Remparts de Brive','랑파르 드 브리브','RBR','312E30','D8A45B','Parc des Remparts',10100,67,'방패와 성곽']
];
const id=i=>'FRA3-'+String.fromCharCode(65+i);
export const teams=clubs.map(([city,name,nameKo,shortName,primary,secondary,ground,capacity,targetRating,crestPlan],i)=>({
 ...(i===0?{rosterPath:"staging/fra3/FRA3-A.json"}:{}),
 ...(i===1?{rosterPath:"staging/fra3/FRA3-B.json"}:{}),
 ...(i===2?{rosterPath:"staging/fra3/FRA3-C.json"}:{}),
 ...(i===3?{rosterPath:"staging/fra3/FRA3-D.json"}:{}),
 ...(i===4?{rosterPath:"staging/fra3/FRA3-E.json"}:{}),
 ...(i===5?{rosterPath:"staging/fra3/FRA3-F.json"}:{}),
 ...(i===6?{rosterPath:"staging/fra3/FRA3-G.json"}:{}),
 ...(i===7?{rosterPath:"staging/fra3/FRA3-H.json"}:{}),
 ...(i===8?{rosterPath:"staging/fra3/FRA3-I.json"}:{}),
 ...(i===9?{rosterPath:"staging/fra3/FRA3-J.json"}:{}),
 ...(i===10?{rosterPath:"staging/fra3/FRA3-K.json"}:{}),
 ...(i===11?{rosterPath:"staging/fra3/FRA3-L.json"}:{}),
 ...(i===12?{rosterPath:"staging/fra3/FRA3-M.json"}:{}),
 ...(i===13?{rosterPath:"staging/fra3/FRA3-N.json"}:{}),
 ...(i===14?{rosterPath:"staging/fra3/FRA3-O.json"}:{}),
 id:id(i),code:id(i).slice(-1),country:league.country,city,name,nameKo,shortName,primaryColor:'#'+primary,secondaryColor:'#'+secondary,
 stadium:{id:id(i)+'-STADIUM',name:ground,city,capacity,fictional:true},targetRating,crestPlan,
 portraitPlan:[1,2,3].map(n=>({sheet:n,cols:3,rows:3})),
 slots:positions.map((position,n)=>({id:id(i)+'-'+String(n+1).padStart(2,'0'),position,sheet:1+Math.floor(n/9),column:n%3,row:Math.floor(n/3)%3}))
}));
export const rivalries=['오팔 해안','루아르강','알자스','사부아','랑그도크','바스크 해안','푸아투','리무쟁'].map((region,i)=>({
 id:'FRA3-RIV-'+(i+1),teamIds:[id(i*2),id(i*2+1)],nameKo:region+' 더비',type:'REGIONAL_DERBY'
}));
export function calendar(core){return core.schedule(teams.map(t=>t.id))}
