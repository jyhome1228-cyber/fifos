// FORZA ELEVEN: private production plan. Do not add ITA3 to game/engine.js,
// app.js, the homepage, packs or competition membership until the league audit passes.
export const league={
 id:'ITA3',name:'Serie Terza',nameKo:'세리에 테르차',country:'Italy',fictional:true,
 teamCount:16,playersPerTeam:27,enabled:false,ready:false
};
const positions='GK CB CB LB CDM CM RW ST LW GK RB CB LB CM CAM RM ST LM GK CB RB LB CDM CM CAM ST RW'.split(' ');
// All club names, crests and grounds are original fictional football identities.
const clubs=[
 ['Novara','노바라','Guglia del Sesia Novara','굴리아 델 세시아 노바라','GSN','244B89','F4E7CD','Parco della Guglia',8500,65,'세시아 강·성탑'],
 ['Alessandria','알레산드리아','Bastioni del Tanaro','바스티오니 델 타나로','BDT','53646E','D9B69C','Stadio dei Bastioni',7100,64,'요새 성벽·타나로 강'],
 ['Varese','바레세','Vetta delle Prealpi','베타 델레 프레알피','VDP','AD2934','F7F4E9','Arena delle Vette',7800,65,'알프스 산능선'],
 ['Lecco','레코','Falchi del Lario','팔키 델 라리오','FDL','176B82','F3C66F','Stadio delle Grigne',6900,63,'매·호수·산봉우리'],
 ['Mantova','만토바','Corte dei Tre Laghi','코르테 데이 트레 라기','CTL','6D293B','EEE3D0','Parco dei Tre Laghi',8000,65,'세 호수·궁정'],
 ['Piacenza','피아첸차','Merli del Farnese','메를리 델 파르네세','MDF','A62628','F8F2E5','Stadio dei Merli',7500,64,'성벽의 흉벽'],
 ['Ravenna','라벤나','Mosaico Adriatico Ravenna','모자이코 아드리아티코 라벤나','MAR','CC9A21','101E3C','Arena delle Tessere',8500,65,'모자이크·별'],
 ['Rimini','리미니','Arco Marino Rimini','아르코 마리노 리미니','AMR','14578B','E95149','Parco dell’Arco',7600,64,'로마식 아치·파도'],
 ['Lucca','루카','Cerchia Verde Lucca','체르키아 베르데 루카','CVL','265943','E9CF9B','Stadio della Cerchia',7900,64,'원형 성벽·참나무'],
 ['Pistoia','피스토이아','Scintilla Pistoiese','신틸라 피스토이에세','SCP','D86B28','28334A','Arena della Scintilla',6800,63,'불꽃·금속 세공'],
 ['Siena','시에나','Torri delle Contrade','토리 델레 콘트라데','TDC','342F31','EFE5D5','Parco delle Torri',9400,65,'중세 탑·방패'],
 ['Arezzo','아레초','Aurora dell’Arno Arezzo','아우로라 델라르노 아레초','AAA','81283D','C8A356','Stadio dell’Aurora',7300,64,'새벽·강·금세공'],
 ['Ancona','안코나','Conero del Levante','코네로 델 레반테','CDL','922C35','F5EFE4','Arena del Conero',9000,64,'해안 절벽·일출'],
 ['Ascoli Piceno','아스콜리 피체노','Travertino Piceno','트라베르티노 피체노','TRP','1E2933','E9E0D1','Stadio delle Pietre',7900,63,'석회암 아치·강'],
 ['Foggia','포자','Vento del Tavoliere','벤토 델 타볼리에레','VDT','6E2D31','E4B75E','Parco del Vento',8700,64,'평원·밀·바람'],
 ['Taranto','타란토','Faro dei Due Mari','파로 데이 두에 마리','FDM','183C77','C04435','Stadio dei Due Mari',9100,65,'두 바다·등대']
];
const id=i=>'ITA3-'+String.fromCharCode(65+i);
export const teams=clubs.map(([city,cityKo,name,nameKo,shortName,primary,secondary,ground,capacity,targetRating,crestPlan],i)=>({
 id:id(i),code:id(i).slice(-1),country:league.country,city,cityKo,name,nameKo,shortName,
 primaryColor:'#'+primary,secondaryColor:'#'+secondary,stadium:{id:id(i)+'-STADIUM',name:ground,city,capacity,fictional:true},targetRating,crestPlan,
 rosterPath:'staging/ita3/'+id(i)+'.json',
 portraitPlan:[1,2,3].map(sheet=>({sheet,cols:3,rows:3})),
 slots:positions.map((position,n)=>({id:id(i)+'-'+String(n+1).padStart(2,'0'),position,sheet:1+Math.floor(n/9),column:n%3,row:Math.floor(n%9/3)}))
}));
export const rivalries=['피에몬테 동부','프레알피','포 강','로마냐 해안','토스카나 북부','토스카나 중부','마르케','풀리아'].map((region,i)=>({
 id:'ITA3-RIV-'+(i+1),teamIds:[id(2*i),id(2*i+1)],nameKo:region+' 더비',type:'REGIONAL_DERBY'
}));
export const releaseChecklist={
 assets:{players:432,portraitSheets:48,clubEmblems:16,leagueLogo:1,trophy:1},
 sleeveAndChest:'가슴팍까지, 선수별 자연스러운 다양한 동작, 유니폼에 스폰서·제조사 로고·구단 엠블럼 금지',
 identity:'가상 선수, 얼굴과 이름 고유성 전수검사, 3D 피부색·헤어 메타데이터 매칭',
 competition:'3부-2부 연동 및 국내 컵 52팀 검증 후 별도 릴리스',
 release:false
};
export function calendar(core){return core.schedule(teams.map(t=>t.id))}
