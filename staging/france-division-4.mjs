// Planning data only. No registration in the live career or pack catalogs.
export const league={id:'FRA4',name:'Ligue Royale 4',nameKo:'리그 루아얄 4',country:'France',fictional:true,teamCount:16,playersPerTeam:27,enabled:false};
const positions='GK CB CB LB CDM CM RW ST LW GK RB CB LB CM CAM RM ST LM GK CB RB LB CDM CM CAM ST RW'.split(' ');
const clubs=[
 ['Quimper','Faïence de Quimper','파이앙스 드 캥페르','FDQ','144B99','FFF5E1','Parc des Faïenciers',8100,65,'도자기와 물결'],
 ['Vannes','Hermines de Vannes','에르민 드 반','HDV','162A33','E6F3F9','Stade des Remparts Bleus',7600,64,'흰담비'],
 ['Cherbourg','Vigie de Cherbourg','비지 드 셰르부르','VDC','073D55','FFAA31','Parc des Veilleurs',8700,65,'망루와 파도'],
 ['Saint-Lô','Étriers de Saint-Lô','에트리에 드 생로','ESL','80223D','FFEAA7','Stade des Cavaliers',4900,61,'등자와 말'],
 ['Arras','Beffroi d’Arras','베프루아 다라스','BFA','981E21','FFE5A5','Parc des Places',9000,65,'종탑'],
 ['Douai','Géants de Douai','제앙 드 두에','GDD','253066','F5F4EB','Stade des Géants',7700,63,'거인의 왕관'],
 ['Chartres','Verriers de Chartres','베리에 드 샤르트르','VCH','1753AA','E94756','Parc du Vitrail',7100,62,'장미창'],
 ['Blois','Salamandres de Blois','살라망드르 드 블루아','SDB','285346','E8C884','Stade des Terrasses',6600,64,'도롱뇽'],
 ['Belfort','Citadelle de Belfort','시타델 드 벨포르','CTB','AD3231','FFFFFF','Parc du Rocher',8200,65,'성채'],
 ['Besançon','Horlogers de Besançon','오를로제 드 브장송','HDB','182635','DBAB6D','Stade du Cadran',9500,64,'시계 바늘'],
 ['Roanne','Navettes de Roanne','나베트 드 로안','NDR','5460BC','FCF8EA','Parc des Navettes',5700,61,'직조용 북'],
 ['Vichy','Sources de Vichy','수르스 드 비시','SDV','00777F','ACF2EB','Stade des Thermes',6900,63,'샘물'],
 ['Albi','Briques d’Albi','브리크 달비','BQA','AB4330','FFE0A2','Parc des Briques',8300,65,'벽돌 아치'],
 ['Castres','Tisserands de Castres','티스랑 드 카스트르','TDC','2C3176','DEDAFF','Stade des Métiers',6700,62,'직물과 강'],
 ['Arles','Roseaux d’Arles','로조 다를','RDA','285747','E4CC57','Parc des Roseaux',8100,64,'갈대와 새'],
 ['Martigues','Canaux de Martigues','카노 드 마르티그','CDM','1076AA','FFF5F1','Stade des Canaux',7200,63,'운하와 다리']
];
const id=i=>'FRA4-'+String.fromCharCode(65+i);
export const teams=clubs.map(([city,name,nameKo,shortName,primary,secondary,ground,capacity,targetRating,crestPlan],i)=>({
 ...(i<16?{rosterPath:"staging/fra4/"+id(i)+".json"}:{}),
 id:id(i),code:id(i).slice(-1),country:league.country,city,name,nameKo,shortName,primaryColor:'#'+primary,secondaryColor:'#'+secondary,
 stadium:{id:id(i)+'-STADIUM',name:ground,city,capacity,fictional:true},targetRating,crestPlan,
 portraitPlan:[1,2,3].map(n=>({sheet:n,cols:3,rows:3})),
 slots:positions.map((position,n)=>({id:id(i)+'-'+String(n+1).padStart(2,'0'),position,sheet:1+Math.floor(n/9),column:n%3,row:Math.floor(n/3)%3}))
}));
export const rivalries=['브르타뉴 남부','망슈','아르투아','상트르','프랑슈콩테','루아르와 알리에','타른','프로방스'].map((region,i)=>({
 id:'FRA4-RIV-'+(i+1),teamIds:[id(i*2),id(i*2+1)],nameKo:region+' 더비',type:'REGIONAL_DERBY'
}));
export function calendar(core){return core.schedule(teams.map(t=>t.id))}

