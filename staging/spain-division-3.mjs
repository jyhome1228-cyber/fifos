// FORZA ELEVEN · fictional Spain third division, production staging only.
// No public league registration, directory, pack pool or cup entry until explicit approval.
export const league={
 id:'ESP3',name:'Liga Real 3',nameKo:'리가 레알 3',country:'Spain',fictional:true,
 teamCount:16,playersPerTeam:27,enabled:false,ready:false
};
const positions='GK CB CB LB CDM CM RW ST LW GK RB CB LB CM CAM RM ST LM GK CB RB LB CDM CM CAM ST RW'.split(' ');
const clubs=[
 ['Ferrol','페롤','Astro do Estaleiro Ferrol','아스트로 두 에스탈레이루 페롤','AEF','183E62','E5C477','Peirao do Astro',7200,71,'조선소 크레인과 별, 세로 방패','네이비 몸판, 금색 어깨'],
 ['Lugo','루고','Silva da Muralla Lugo','실바 다 무랄랴 루고','SML','813A48','EEE2CA','Campo da Silva',6800,70,'성벽과 숲, 원형','버건디·미색 가로띠'],
 ['Avilés','아빌레스','Brasa de la Ría Avilés','브라사 데 라 리아 아빌레스','BRA','B44832','1D2F42','Campo de la Brasa',7600,72,'용광로의 불꽃과 물결, 육각','적갈색·네이비 사선'],
 ['Mieres','미에레스','Veta del Caudal Mieres','베타 델 카우달 미에레스','VCM','354C53','C7B37A','Veta del Valle',5600,69,'광맥과 골짜기, 마름모','청회색·황금 띠'],
 ['Ponferrada','폰페라다','Roble del Bierzo Ponferrada','로블레 델 비에르소 폰페라다','RBP','285742','E7DAB5','Campo del Roble',7900,72,'참나무와 산, 방패','녹색·미색 패널'],
 ['Zamora','사모라','Tajo de Piedra Zamora','타호 데 피에드라 사모라','TPZ','75403B','E6CDA6','Piedra del Río',6400,70,'석벽과 물길, 아치','적갈색·베이지 목단'],
 ['Huesca','우에스카','Cierzo de la Hoya Huesca','시에르소 데 라 오야 우에스카','CHH','386780','F1E6D6','Campo del Cierzo',7400,71,'바람과 피레네 능선, 삼각 방패','청록·미색 V자'],
 ['Teruel','테루엘','Llama Mudéjar Teruel','야마 무데하르 테루엘','LMT','9C5037','F2D5A8','Campo de la Llama',5500,69,'무데하르 탑과 불빛, 팔각','테라코타·미색 소매'],
 ['Lleida','예이다','Espiga del Segre Lleida','에스피가 델 세그레 예이다','ESL','735A92','E8D2A2','Camp de l’Espiga',8100,72,'밀 이삭과 강, 원형','보라·황금 가는 세로띠'],
 ['Manresa','만레사','Serralada del Cardener Manresa','세랄라다 델 카르데네르 만레사','SCM','244C63','D7DDCF','Camp de la Serra',6600,70,'능선과 강, 타원','짙은 청색·연회색 가슴 띠'],
 ['Albacete','알바세테','Filo de la Llanura Albacete','필로 데 라 야누라 알바세테','FLA','26384C','E9E4D9','Campo del Filo',8300,72,'장인 도구와 평원, 세로 방패','차콜 네이비·백색 세로띠'],
 ['Cuenca','쿠엥카','Vértice del Júcar Cuenca','베르티세 델 후카르 쿠엥카','VJC','55724D','EADBC0','Campo del Vértice',6100,70,'절벽과 강, 오각','올리브·미색 어깨'],
 ['Badajoz','바다호스','Bastión del Guadiana Badajoz','바스티온 델 과디아나 바다호스','BGB','923D43','E9D5A9','Campo del Bastión',7700,71,'요새와 수로, 방패','적색·모래색 가슴 V자'],
 ['Mérida','메리다','Laurel de Augusta Mérida','라우렐 데 아우구스타 메리다','LAM','927444','213B4B','Campo del Laurel',6800,70,'월계수와 아치, 원형','황토색·네이비 어깨'],
 ['Jaén','하엔','Rama del Olivar Jaén','라마 델 올리바르 하엔','ROJ','607442','F2E8D7','Campo de la Rama',8000,71,'올리브 가지와 구릉, 육각','올리브·흰색 세로띠'],
 ['Linares','리나레스','Plomo y Luz Linares','플로모 이 루스 리나레스','PLL','39516D','D5B57B','Campo de la Luz',6200,69,'광석과 빛, 마름모','청회색·금색 사선']
];
const id=i=>'ESP3-'+String.fromCharCode(65+i);
export const teams=clubs.map(([city,cityKo,name,nameKo,shortName,primary,secondary,ground,capacity,targetRating,crestPlan,kitPlan],i)=>({
 id:id(i),code:id(i).slice(-1),country:league.country,city,cityKo,name,nameKo,shortName,
 primaryColor:'#'+primary,secondaryColor:'#'+secondary,stadium:{id:id(i)+'-STADIUM',name:ground,city,capacity,fictional:true},targetRating,crestPlan,kitPlan,
 rosterPath:'staging/esp3/'+id(i)+'.json',
 portraitPlan:[1,2,3].map(sheet=>({sheet,cols:3,rows:3})),
 slots:positions.map((position,n)=>({id:id(i)+'-'+String(n+1).padStart(2,'0'),position,sheet:1+Math.floor(n/9),column:n%3,row:Math.floor(n%9/3)}))
}));
export const rivalries=['갈리시아 북부','아스투리아스','카스티야 레온 서부','아라곤','카탈루냐 내륙','카스티야 라만차','과디아나','하엔 광역'].map((region,i)=>({id:'ESP3-RIV-'+(i+1),teamIds:[id(2*i),id(2*i+1)],nameKo:region+' 더비',type:'REGIONAL_DERBY'}));
export const competitionPlan={
 rounds:30,fixtures:240,homeAway:true,automaticPromotion:2,promotionPlayoffPlaces:[3,4],
 upperLeague:'ESP2',upperAutomaticRelegation:2,upperSurvivalPlayoffPlacesFromBottom:[3,4],
 relegation:0,domesticCup:'ESP-CUP',domesticCupEntrantsAfterRelease:54,
 activation:'Manual approval after visual, roster, competition, save, PC/mobile match and promotion QA. ESP2 rules and live 38-team cup stay unchanged until release.'
};
export const releaseChecklist={
 assets:{players:432,portraitSheets:48,clubEmblems:16,leagueLogo:1,trophy:1},
 portraits:'가슴팍까지, 자연스러운 체형, 다양한 시선과 포즈, 유니폼에 스폰서·제조사 로고·엠블럼 금지',
 goalkeeper:'등록 나이와 외관 일치, 과도한 노화 금지, 골키퍼 장갑 및 별도 색상',
 identity:'27명 모두 고유한 얼굴, 머리 잘림과 인접 타일 잔상 검사, 3D 피부색·헤어 대응',
 competition:'스페인 1·2·3부 연결, 향후 코파 레알 54팀, 정규 30라운드·승격·저장 검증',
 release:false
};
export function calendar(core){return core.schedule(teams.map(t=>t.id))}
