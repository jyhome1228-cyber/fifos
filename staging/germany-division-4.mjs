// FORZA ELEVEN private world-building plan. No public activation.
export const league={id:'GER4',name:'Meisterliga 4',nameKo:'마이스터리가 4',country:'Germany',fictional:true,teamCount:16,playersPerTeam:27,enabled:false,ready:false};
const positions='GK CB CB LB CDM CM RW ST LW GK RB CB LB CM CAM RM ST LM GK CB RB LB CDM CM CAM ST RW'.split(' ');
const clubs=[
 ['Husum','후줌','Wattkrone Husum','바트크로네 후줌','WKH','2B5367','E6C779','Watthafen',4600,67,'조수와 북해 왕관, 원형','네이비 바탕 금색 가슴 띠'],
 ['Heide','하이데','Marschfahne Heide','마르슈파네 하이데','MFH','7C3F3C','E7E1D1','Marschfeld',4100,66,'들판 기치와 풍차, 방패','적갈색·미색 어깨'],
 ['Stade','슈타데','Schwingetor Stade','슈빙에토어 슈타데','STS','285A48','F1E6CF','Schwingewiesen',5000,68,'강과 성문, 아치','녹색 몸판 미색 V자'],
 ['Buxtehude','북스테후데','Esterbogen Buxtehude','에스터보겐 북스테후데','EBB','5D496D','D8C8A5','Estepark',4300,66,'교량과 강, 타원','자주색 몸판 금색 테두리'],
 ['Emden','엠덴','Dollartlicht Emden','돌라르트리히트 엠덴','DLE','213C59','CED7DF','Lichtkai',4800,67,'항로 등불, 육각','네이비·은회색 세로 띠'],
 ['Leer','레어','Ledaanker Leer','레다안커 레어','LAL','9B5631','283746','Ankerwiese',3900,65,'추상 닻과 강, 팔각','주황·차콜 어깨'],
 ['Brandenburg an der Havel','브란덴부르크안데어하펠','Domsporn Brandenburg','돔슈포른 브란덴부르크','DSB','4B6679','E2C783','Domwiesen',5200,68,'첨탑과 반사편, 방패','청회색·금색 가슴 띠'],
 ['Eberswalde','에베르스발데','Finowkamm Eberswalde','피노캄 에베르스발데','FKE','48684D','E8E2D1','Kammpark',4000,66,'숲 능선과 운하, 원형','숲색 바탕 미색 소매'],
 ['Weimar','바이마르','Ilmblatt Weimar','일름블라트 바이마르','IBW','765A37','DED2B7','Ilmanger',4700,67,'잎과 물결, 다이아몬드','갈색·크림 가슴 띠'],
 ['Eisenach','아이제나흐','Wartenschild Eisenach','바르텐쉴트 아이제나흐','WSE','783F48','E2CDB0','Wartenhöhe',5100,68,'성채와 산, 세로 방패','버건디·크림 사선'],
 ['Marburg','마르부르크','Lahnbogen Marburg','란보겐 마르부르크','LBM','3D5379','D5E1E3','Lahnsteg',4900,68,'강변 아치, 타원','인디고·연회색 V자'],
 ['Gießen','기센','Wieseckstern Gießen','비제크슈테른 기센','WSG','8A5140','E2D6BF','Sternwiesen',4500,67,'별과 강, 육각','적갈색·미색 가슴 띠'],
 ['Bad Kreuznach','바트크로이츠나흐','Nahequell Kreuznach','나헤크벨 크로이츠나흐','NQK','496D79','E1D2AA','Quellpark',4100,66,'샘과 포도잎, 원형','청록·베이지 어깨'],
 ['Idar-Oberstein','이다어오버슈타인','Edelgrat Idar','에델그라트 이다어','EGI','4E455F','C9B9DA','Gratfeld',4000,65,'보석 결정과 산등성이, 팔각','짙은 보라·연보라 배색'],
 ['Ravensburg','라벤스부르크','Schussenturm Ravensburg','슈센투름 라벤스부르크','STR','293D51','D7BE83','Turmhöhe',4900,68,'시계탑과 강, 방패','남색·금색 얇은 줄'],
 ['Memmingen','메밍겐','Stadtbogen Memmingen','슈타트보겐 메밍겐','SBM','66724A','E6DFC8','Bogenpark',4200,66,'성문과 들판, 아치','올리브·미색 소매']
];
const id=i=>'GER4-'+String.fromCharCode(65+i);
export const teams=clubs.map(([city,cityKo,name,nameKo,shortName,primary,secondary,ground,capacity,targetRating,crestPlan,kitPlan],i)=>({id:id(i),code:id(i).slice(-1),country:league.country,city,cityKo,name,nameKo,shortName,primaryColor:'#'+primary,secondaryColor:'#'+secondary,stadium:{id:id(i)+'-STADIUM',name:ground,city,capacity,fictional:true},targetRating,crestPlan,kitPlan,rosterPath:'staging/ger4/'+id(i)+'.json',portraitPlan:[1,2,3].map(sheet=>({sheet,cols:3,rows:3})),slots:positions.map((position,n)=>({id:id(i)+'-'+String(n+1).padStart(2,'0'),position,sheet:1+Math.floor(n/9),column:n%3,row:Math.floor(n%9/3)}))}));
export const rivalries=['북해·디트마르셴','엘베·슈타데','동프리슬란트','브란덴부르크','튀링겐','헤센 란강','나헤강','오버슈바벤·알고이'].map((region,i)=>({id:'GER4-RIV-'+(i+1),teamIds:[id(2*i),id(2*i+1)],nameKo:region+' 더비',type:'REGIONAL_DERBY'}));
export const competitionPlan={rounds:30,fixtures:240,homeAway:true,automaticPromotion:2,promotionPlayoffPlaces:[3,4],upperLeague:'GER3',upperAutomaticRelegation:2,upperSurvivalPlayoffPlacesFromBottom:[3,4],relegation:0,domesticCup:'GER-CUP',domesticCupEntrantsAfterRelease:68,activation:'GER3 and GER4 asset and private QA required; never publish automatically'};
export const releaseChecklist={assets:{players:432,portraitSheets:48,clubEmblems:16,leagueLogo:1,trophy:1},portraits:'개별 선수 가슴팍, 유니폼 로고와 엠블럼 없음, 다양한 시선과 포즈. 머리 위 여백, 개별 셀 침범 금지. 골키퍼 나이 일치.',release:false};
export function calendar(core){return core.schedule(teams.map(t=>t.id))}
