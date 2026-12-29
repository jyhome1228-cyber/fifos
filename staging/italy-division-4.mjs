// FORZA ELEVEN: private production plan. Do not add ITA4 to game/engine.js,
// app.js, the homepage, packs or competition membership until the league audit passes.
export const league={
 id:'ITA4',name:'Serie Quarta',nameKo:'세리에 콰르타',country:'Italy',fictional:true,
 teamCount:16,playersPerTeam:27,enabled:false,ready:false
};
const positions='GK CB CB LB CDM CM RW ST LW GK RB CB LB CM CAM RM ST LM GK CB RB LB CDM CM CAM ST RW'.split(' ');
// All club names, crests and grounds are original fictional football identities.
const clubs=[
 ['Aosta','아오스타','Cime della Dora','치메 델라 도라','CDD','33576F','EFE9D9','Parco delle Cime',4800,60,'알프스 봉우리·도라강'],
 ['Biella','비엘라','Telai della Serra','텔라이 델라 세라','TDS','833E53','E5D7BE','Stadio dei Telai',5100,61,'직조틀·산능선'],
 ['Verbania','베르바니아','Vele del Verbano','벨레 델 베르바노','VVB','238B91','F1E9DC','Arena delle Vele',5200,60,'범선·호수'],
 ['Sondrio','손드리오','Rocce di Valtellina','로체 디 발텔리나','RDV','414D52','E5A34D','Parco delle Rocce',4700,59,'암벽·계곡'],
 ['Trento','트렌토','Querce dell’Adige','쿠에르체 델라디제','QDA','284C37','E0B95C','Stadio delle Querce',6200,62,'참나무·아디제강'],
 ['Rovereto','로베레토','Campana del Leno','캄파나 델 레노','CDL4','A33C30','ECE8D9','Parco della Campana',4500,60,'종·레노강'],
 ['Belluno','벨루노','Lupi delle Dolomiti','루피 델레 돌로미티','LDD','26364F','D3D8D6','Arena dei Lupi',4900,60,'늑대·돌로미티'],
 ['Pordenone','포르데노네','Braci del Noncello','브라치 델 논첼로','BDN','9A3A27','222F3B','Stadio delle Braci',5500,61,'불씨·논첼로강'],
 ['Carrara','카라라','Scaglie delle Apuane','스칼리에 델레 아푸아네','SDA','47778F','F3F1EB','Arena delle Scaglie',6100,62,'대리석·아푸아네 산맥'],
 ['Grosseto','그로세토','Aironi della Maremma','아이로니 델라 마렘마','ADM','557C42','F4D6A1','Stadio degli Aironi',5400,61,'왜가리·습지'],
 ['Foligno','폴리뇨','Rose del Topino','로제 델 토피노','RDT','A54362','F1E4D1','Parco delle Rose',5300,60,'장미·강'],
 ['Macerata','마체라타','Voci dello Sferisterio','보치 델로 스페리스테리오','VDS','463D7D','D7B165','Arena delle Voci',5800,61,'극장 아치·음파'],
 ['Chieti','키에티','Sentinelle della Majella','센티넬레 델라 마이엘라','SDM','264C52','E3D5B8','Parco delle Sentinelle',5500,60,'산악 감시탑'],
 ['Campobasso','캄포바소','Forge del Sannio','포르제 델 산니오','FDS','742F43','D7A052','Stadio delle Forge',6300,62,'대장간·산니오'],
 ['Matera','마테라','Lanterna dei Sassi','란테르나 데이 사시','LDS','956B3D','F0E4C8','Arena della Lanterna',5900,61,'등불·석회암 동굴'],
 ['Cosenza','코센차','Ponti del Crati','폰티 델 크라티','PDC','304E80','AA3641','Parco dei Ponti',6600,62,'다리·크라티강']
];
const id=i=>'ITA4-'+String.fromCharCode(65+i);
export const teams=clubs.map(([city,cityKo,name,nameKo,shortName,primary,secondary,ground,capacity,targetRating,crestPlan],i)=>({
 id:id(i),code:id(i).slice(-1),country:league.country,city,cityKo,name,nameKo,shortName,
 primaryColor:'#'+primary,secondaryColor:'#'+secondary,stadium:{id:id(i)+'-STADIUM',name:ground,city,capacity,fictional:true},targetRating,crestPlan,
 rosterPath:'staging/ita4/'+id(i)+'.json',
 portraitPlan:[1,2,3].map(sheet=>({sheet,cols:3,rows:3})),
 slots:positions.map((position,n)=>({id:id(i)+'-'+String(n+1).padStart(2,'0'),position,sheet:1+Math.floor(n/9),column:n%3,row:Math.floor(n%9/3)}))
}));
export const rivalries=['북서부 산악','호수와 계곡','트렌티노','북동부 산악','토스카나 해안','중부 아펜니노','아브루초·몰리세','남부 아펜니노'].map((region,i)=>({
 id:'ITA4-RIV-'+(i+1),teamIds:[id(2*i),id(2*i+1)],nameKo:region+' 더비',type:'REGIONAL_DERBY'
}));
export const releaseChecklist={
 assets:{players:432,portraitSheets:48,clubEmblems:16,leagueLogo:1,trophy:1},
 sleeveAndChest:'가슴팍까지, 선수별 자연스러운 다양한 동작, 유니폼에 스폰서·제조사 로고·구단 엠블럼 금지',
 identity:'가상 선수, 얼굴과 이름 고유성 전수검사, 3D 피부색·헤어 메타데이터 매칭',
 competition:'4부-3부 연동 및 국내 컵 68팀 검증 후 별도 릴리스',
 release:false
};
export function calendar(core){return core.schedule(teams.map(t=>t.id))}
