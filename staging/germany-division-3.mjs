// FORZA ELEVEN: production-only plan. GER3 must remain absent from the public
// registry, career selection, player packs, transfer market and Meister Cup
// until every asset and competition acceptance test has passed.
export const league={
 id:'GER3',name:'Meisterliga 3',nameKo:'마이스터리가 3',country:'Germany',fictional:true,
 teamCount:16,playersPerTeam:27,enabled:false,ready:false
};
const positions='GK CB CB LB CDM CM RW ST LW GK RB CB LB CM CAM RM ST LM GK CB RB LB CDM CM CAM ST RW'.split(' ');
// Fictional clubs and grounds, real regional settings. Crest ideas are original.
const clubs=[
 ['Flensburg','플렌스부르크','Fördenkrone Flensburg','푀르덴크로네 플렌스부르크','FKF','153E5C','F0C86D','Fördenpark',6400,71,'피오르드 물결과 왕관, 세로 방패','짙은 청색 몸판, 금색 목단'],
 ['Neumünster','노이뮌스터','Weberschlag Neumünster','베버슐라크 노이뮌스터','WSN','8A3842','F2E9D6','Weberfeld',5800,70,'직조 셔틀과 실, 원형','버건디·미색 사선'],
 ['Lüneburg','뤼네부르크','Salzhain Lüneburg','잘츠하인 뤼네부르크','SHL','2D6454','ECE7D8','Salzpark',7100,72,'소금 결정과 숲, 육각','녹색·미색 가슴 띠'],
 ['Celle','첼레','Fachwerktor Celle','파흐베르크토어 첼레','FTC','A44832','E8D6B5','Torwiesen',5700,70,'목조 건물 격자, 아치','적갈색·미색 소매'],
 ['Oldenburg','올덴부르크','Huntefeder Oldenburg','훈테페더 올덴부르크','HFO','243D75','E1D9CB','Huntebogen',7600,73,'강과 깃털, 타원','청색 바탕, 흰 가는 세로띠'],
 ['Wilhelmshaven','빌헬름스하펜','Jadefeuer Wilhelmshaven','야데포이어 빌헬름스하펜','JFW','9E502C','222E3A','Jadeufer',6500,71,'등대 불빛, 팔각','주황·차콜 가슴 배색'],
 ['Potsdam','포츠담','Havelspiegel Potsdam','하펠슈피겔 포츠담','HSP','386980','DBBD70','Havelterrassen',8000,73,'강 반영과 기하 아치, 원형','청록·금색 얇은 가로띠'],
 ['Cottbus','콧부스','Spreekiefer Cottbus','슈프레키퍼 콧부스','SKC','824B38','EDE6D5','Kiefernwiese',6800,72,'소나무와 굽은 강, 방패','적갈·미색 어깨 패널'],
 ['Jena','예나','Linsenwerk Jena','린젠베르크 예나','LWJ','454579','D6D8EA','Lichtbogen',7200,72,'광학 렌즈와 광선, 원형','인디고·연은색 V자'],
 ['Gera','게라','Elsterfunke Gera','엘스터풍케 게라','EFG','912F45','D9C58D','Elsterpark',5600,70,'강과 작은 불꽃, 다이아몬드','진홍·금색 목단'],
 ['Kassel','카셀','Fuldagiebel Kassel','풀다기벨 카셀','FGK','244E45','D2BC87','Giebelwiesen',7900,73,'박공과 강변, 방패','짙은 녹색·베이지 가로띠'],
 ['Fulda','풀다','Rhönfalter Fulda','뢴팔터 풀다','RFF','436D90','E3E8E9','Rhönarena',6100,71,'나비와 고지대, 원형','하늘색 몸판·흰 어깨'],
 ['Koblenz','코블렌츠','Doppelstrom Koblenz','도펠슈트롬 코블렌츠','DSK','263746','C9A65A','Stromspitze',7400,72,'두 강의 합류, 삼각 방패','차콜·금색 대각선'],
 ['Worms','보름스','Nibelwelle Worms','니벨벨레 보름스','NWW','7F385D','EFE5D3','Wellenfeld',6200,71,'전설의 물결, 원형','자주색·미색 세로띠'],
 ['Ulm','울름','Donauturm Ulm','도나우투름 울름','DTU','324E68','CDD9DD','Turmwiesen',8200,73,'추상 첨탑과 강, 세로 방패','스틸블루·은색 가슴 띠'],
 ['Kempten','켐프텐','Illergrat Kempten','일러그라트 켐프텐','IGK','557343','E6DCBE','Gratpark',6300,70,'산등성이와 강, 육각','올리브·베이지 어깨']
];
const id=i=>'GER3-'+String.fromCharCode(65+i);
export const teams=clubs.map(([city,cityKo,name,nameKo,shortName,primary,secondary,ground,capacity,targetRating,crestPlan,kitPlan],i)=>({
 id:id(i),code:id(i).slice(-1),country:league.country,city,cityKo,name,nameKo,shortName,
 primaryColor:'#'+primary,secondaryColor:'#'+secondary,stadium:{id:id(i)+'-STADIUM',name:ground,city,capacity,fictional:true},targetRating,crestPlan,kitPlan,
 rosterPath:'staging/ger3/'+id(i)+'.json',
 portraitPlan:[1,2,3].map(sheet=>({sheet,cols:3,rows:3})),
 slots:positions.map((position,n)=>({id:id(i)+'-'+String(n+1).padStart(2,'0'),position,sheet:1+Math.floor(n/9),column:n%3,row:Math.floor(n%9/3)}))
}));
export const rivalries=['슐레스비히','뤼네부르크 하이데','니더작센 북서부','브란덴부르크','튀링겐','헤센','라인란트','슈바벤·알고이'].map((region,i)=>({
 id:'GER3-RIV-'+(i+1),teamIds:[id(2*i),id(2*i+1)],nameKo:region+' 더비',type:'REGIONAL_DERBY'
}));
export const competitionPlan={
 rounds:30,fixtures:240,homeAway:true,automaticPromotion:2,promotionPlayoffPlaces:[3,4],
 upperLeague:'GER2',upperAutomaticRelegation:2,upperSurvivalPlayoffPlacesFromBottom:[3,4],
 relegation:0,domesticCup:'GER-CUP',domesticCupEntrantsAfterRelease:52,
 activation:'only after GER3 asset audit and both PC/mobile promotion, cup and persistence QA; GER2 rules stay unchanged until release'
};
export const releaseChecklist={
 assets:{players:432,portraitSheets:48,clubEmblems:16,leagueLogo:1,trophy:1},
 portraits:'가슴팍까지, 자연스러운 운동선수 체형·다양한 포즈 및 표정, 유니폼에 스폰서·제조사 로고·엠블럼 없음',
 goalkeeper:'등록 나이와 실제 외관 일치, 과도한 노화·백발 표현 금지, 골키퍼 장갑과 별도 색상',
 identity:'27명 전원 고유 인물, 겹친 얼굴·잘린 머리·이웃 칸 침범 전수검사, 피부색과 헤어의 3D 매칭',
 competition:'독일 1·2·3부 연결, 국가 컵 52팀, 정규 30라운드·승강제·개막전·커리어 저장 검증',
 release:false
};
export function calendar(core){return core.schedule(teams.map(t=>t.id))}
