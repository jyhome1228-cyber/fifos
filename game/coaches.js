"use strict";
(function(root){
 const profiles=[
 {
  "id": "COACH001",
  "name": "Marcus Whitfield",
  "nameKo": "마커스 휘트필드",
  "country": "잉글랜드",
  "age": 51,
  "sheet": 1,
  "position": 0
 },
 {
  "id": "COACH002",
  "name": "Eleanor Hartley",
  "nameKo": "엘리너 하틀리",
  "country": "잉글랜드",
  "age": 43,
  "sheet": 1,
  "position": 1
 },
 {
  "id": "COACH003",
  "name": "Rafael Montero",
  "nameKo": "라파엘 몬테로",
  "country": "스페인",
  "age": 62,
  "sheet": 1,
  "position": 2
 },
 {
  "id": "COACH004",
  "name": "Amara Bellamy",
  "nameKo": "아마라 벨라미",
  "country": "프랑스",
  "age": 39,
  "sheet": 1,
  "position": 3
 },
 {
  "id": "COACH005",
  "name": "Matthias Kern",
  "nameKo": "마티아스 케른",
  "country": "독일",
  "age": 47,
  "sheet": 1,
  "position": 4
 },
 {
  "id": "COACH006",
  "name": "Arjun Mehta",
  "nameKo": "아르준 메타",
  "country": "잉글랜드",
  "age": 45,
  "sheet": 1,
  "position": 5
 },
 {
  "id": "COACH007",
  "name": "Lucia Ferrante",
  "nameKo": "루치아 페란테",
  "country": "이탈리아",
  "age": 55,
  "sheet": 1,
  "position": 6
 },
 {
  "id": "COACH008",
  "name": "Dario Monteiro",
  "nameKo": "다리우 몬테이루",
  "country": "포르투갈",
  "age": 34,
  "sheet": 1,
  "position": 7
 },
 {
  "id": "COACH009",
  "name": "Nabil Haddad",
  "nameKo": "나빌 하다드",
  "country": "레바논",
  "age": 58,
  "sheet": 1,
  "position": 8
 },
 {
  "id": "COACH010",
  "name": "Théo Marchand",
  "nameKo": "테오 마르샹",
  "country": "프랑스",
  "age": 35,
  "sheet": 2,
  "position": 0
 },
 {
  "id": "COACH011",
  "name": "Aïssatou Diène",
  "nameKo": "아이사투 디엔",
  "country": "세네갈",
  "age": 46,
  "sheet": 2,
  "position": 1
 },
 {
  "id": "COACH012",
  "name": "Hendrik Vos",
  "nameKo": "헨드릭 포스",
  "country": "네덜란드",
  "age": 67,
  "sheet": 2,
  "position": 2
 },
 {
  "id": "COACH013",
  "name": "Mika Takahashi",
  "nameKo": "미카 다카하시",
  "country": "일본",
  "age": 41,
  "sheet": 2,
  "position": 3
 },
 {
  "id": "COACH014",
  "name": "Eduardo Nascimento",
  "nameKo": "에두아르두 나시멘투",
  "country": "브라질",
  "age": 48,
  "sheet": 2,
  "position": 4
 },
 {
  "id": "COACH015",
  "name": "Clara Valdés",
  "nameKo": "클라라 발데스",
  "country": "스페인",
  "age": 38,
  "sheet": 2,
  "position": 5
 },
 {
  "id": "COACH016",
  "name": "Desmond Clarke",
  "nameKo": "데즈먼드 클라크",
  "country": "잉글랜드",
  "age": 60,
  "sheet": 2,
  "position": 6
 },
 {
  "id": "COACH017",
  "name": "Karim Bennis",
  "nameKo": "카림 베니스",
  "country": "모로코",
  "age": 43,
  "sheet": 2,
  "position": 7
 },
 {
  "id": "COACH018",
  "name": "Ingrid Solberg",
  "nameKo": "잉그리드 솔베르그",
  "country": "노르웨이",
  "age": 51,
  "sheet": 2,
  "position": 8
 },
 {
  "id": "COACH019",
  "name": "Jordan Reed",
  "nameKo": "조던 리드",
  "country": "미국",
  "age": 35,
  "sheet": 3,
  "position": 0
 },
 {
  "id": "COACH020",
  "name": "Callum Fraser",
  "nameKo": "캘럼 프레이저",
  "country": "스코틀랜드",
  "age": 54,
  "sheet": 3,
  "position": 1
 },
 {
  "id": "COACH021",
  "name": "Mariana Sosa",
  "nameKo": "마리아나 소사",
  "country": "아르헨티나",
  "age": 44,
  "sheet": 3,
  "position": 2
 },
 {
  "id": "COACH022",
  "name": "Kwame Addo",
  "nameKo": "콰메 아도",
  "country": "가나",
  "age": 45,
  "sheet": 3,
  "position": 3
 },
 {
  "id": "COACH023",
  "name": "Anjali Rao",
  "nameKo": "안잘리 라오",
  "country": "인도",
  "age": 56,
  "sheet": 3,
  "position": 4
 },
 {
  "id": "COACH024",
  "name": "Lukas Brandt",
  "nameKo": "루카스 브란트",
  "country": "독일",
  "age": 39,
  "sheet": 3,
  "position": 5
 },
 {
  "id": "COACH025",
  "name": "Tane Fa'alogo",
  "nameKo": "타네 파알로고",
  "country": "뉴질랜드",
  "age": 49,
  "sheet": 3,
  "position": 6
 },
 {
  "id": "COACH026",
  "name": "Giorgio Rinaldi",
  "nameKo": "조르조 리날디",
  "country": "이탈리아",
  "age": 66,
  "sheet": 3,
  "position": 7
 },
 {
  "id": "COACH027",
  "name": "Nadine Mbala",
  "nameKo": "나딘 음발라",
  "country": "벨기에",
  "age": 52,
  "sheet": 3,
  "position": 8
 }
];
 const byId=id=>profiles.find(p=>p.id===id);
 root.FORZACoaches=Object.freeze({profiles:Object.freeze(profiles.map(Object.freeze)),byId});
})(globalThis);
