"""Generate the fictional GER3/GER4 scouting dossiers from the immutable rosters.
Run from the repository root with Python 3. No source roster is modified.
"""
import json, random, hashlib, re
from pathlib import Path

ROOT=Path(__file__).resolve().parents[1]
DATA=ROOT/'data'
LEAGUES=[json.loads((DATA/f'germany-division-{n}.json').read_text()) for n in (3,4)]
TEAMS=[t for l in LEAGUES for t in l['teams']]
COUNTRIES=dict(zip(
"Italy|Senegal|Croatia|Ghana|Serbia|Tunisia|Nigeria|Romania|Ivory Coast|Belgium|Slovenia|Morocco|Bulgaria|Argentina|Portugal|Cameroon|Denmark|Mali|Bosnia and Herzegovina|Switzerland|Albania|France|Poland|Montenegro|Austria|Czechia|Czech Republic|Netherlands|Venezuela|Colombia|Ukraine|Germany|Greece|Slovakia|Sweden|Brazil|Spain|Gambia|Uruguay|Algeria|Guinea|Chile|Egypt|South Africa|Burkina Faso|DR Congo|Hungary|Ireland|Iceland|Norway|Scotland".split('|'),
"이탈리아|세네갈|크로아티아|가나|세르비아|튀니지|나이지리아|루마니아|코트디부아르|벨기에|슬로베니아|모로코|불가리아|아르헨티나|포르투갈|카메룬|덴마크|말리|보스니아 헤르체고비나|스위스|알바니아|프랑스|폴란드|몬테네그로|오스트리아|체코|체코|네덜란드|베네수엘라|콜롬비아|우크라이나|독일|그리스|슬로바키아|스웨덴|브라질|스페인|감비아|우루과이|알제리|기니|칠레|이집트|남아프리카공화국|부르키나파소|콩고민주공화국|헝가리|아일랜드|아이슬란드|노르웨이|스코틀랜드".split('|')))
COUNTRIES.update({'Finland':'핀란드','Jamaica':'자메이카','Turkey':'튀르키예','Türkiye':'튀르키예'})
# trait -> (source attribute, specific technique, detail)
T={
 'finisher':('shooting','문전 마무리','한 번의 터치로 슈팅 각을 만드는 훈련'),
 'distance-shot':('shooting','중거리 슈팅','박스 바깥에서 디딤발과 발목을 고정하는 슈팅 연습'),
 'curl-shot':('shooting','감아차기','수비 바깥으로 공을 휘어 보내는 슈팅 훈련'),
 'volley':('shooting','발리 슈팅','떠오르는 공의 낙하지점과 발을 맞추는 연습'),
 'aerial':('physical','공중 경합','상대보다 먼저 낙하지점으로 움직이는 헤더 훈련'),
 'off-ball':('pace','뒷공간 침투','동료의 패스 순간에 맞춰 수비 뒤로 출발하는 훈련'),
 'dribbler':('dribbling','좁은 공간 드리블','짧은 터치로 압박 방향을 흘리는 연습'),
 'trickster':('dribbling','방향 전환','페인트 뒤 반대 방향 첫 터치를 만드는 훈련'),
 'first-step':('pace','첫걸음 가속','정지 상태에서 세 걸음 안에 상대를 앞서는 연습'),
 'composure':('shooting','골문 앞 침착함','골키퍼의 움직임을 살핀 뒤 슈팅하는 반복 훈련'),
 'vision':('passing','전진 패스 시야','공을 받기 전에 동료의 위치를 확인하는 연습'),
 'creative-pass':('passing','창의적인 침투 패스','수비 간격이 열리는 순간을 읽고 패스하는 훈련'),
 'lob-pass':('passing','로빙 패스','수비 라인 뒤로 떨어지는 공의 높이와 거리를 맞추는 연습'),
 'crossing':('passing','측면 크로스','수비수와 골키퍼 사이 공간을 겨냥한 크로스 연습'),
 'link-play':('passing','원터치 연계','두세 명의 짧은 패스로 압박을 풀어내는 훈련'),
 'space':('dribbling','공간 활용','상대 미드필더 사이에서 몸 방향을 열어 공을 받는 연습'),
 'tempo':('passing','템포 조절','전진과 소유 유지 중 알맞은 선택을 하는 훈련'),
 'hold-ball':('dribbling','볼 키핑','등진 상태에서 몸을 사용해 공을 보호하는 연습'),
 'anticipation':('defending','차단 위치 선정','상대 패스 길을 미리 읽고 이동하는 훈련'),
 'tackle':('defending','태클 타이밍','상대의 다음 터치에 맞춰 안전하게 공을 빼앗는 연습'),
 'marking':('defending','대인 방어','공과 상대를 동시에 보며 거리를 유지하는 훈련'),
 'shot-stopper':('diving','위기 선방','각도를 좁힌 뒤 몸을 던져 슈팅을 막는 연습'),
 'reflex':('reflexes','근거리 반사신경','굴절된 공과 세컨드볼에 즉시 반응하는 연습'),
 'strength':('physical','몸싸움','접촉 전 중심을 낮추고 경합에서 버티는 훈련'),
 'endurance':('physical','활동량 유지','무리하지 않고 반복 스프린트 사이 회복하는 훈련'),
 'sprinter':('pace','직선 스프린트','긴 거리를 달릴 때 주행 자세를 유지하는 연습'),
 'balance':('dribbling','중심 유지','접촉하거나 방향을 바꾼 직후 균형을 되찾는 훈련'),
}
POOLS={
 'GK':'shot-stopper reflex anticipation balance lob-pass',
 'CB':'anticipation tackle marking aerial strength balance vision lob-pass',
 'LB':'tackle marking anticipation crossing first-step endurance sprinter link-play',
 'RB':'tackle marking anticipation crossing first-step endurance sprinter link-play',
 'CDM':'anticipation tackle marking vision tempo link-play hold-ball strength endurance lob-pass',
 'CM':'vision creative-pass tempo link-play space lob-pass hold-ball endurance',
 'CAM':'vision creative-pass link-play space dribbler distance-shot curl-shot first-step',
 'RW':'crossing dribbler trickster first-step off-ball sprinter curl-shot link-play',
 'LW':'crossing dribbler trickster first-step off-ball sprinter curl-shot link-play',
 'RM':'crossing link-play creative-pass dribbler first-step endurance sprinter',
 'LM':'crossing link-play creative-pass dribbler first-step endurance sprinter',
 'ST':'finisher composure off-ball aerial volley distance-shot curl-shot hold-ball first-step strength'
}
PERSONAL={
 'adaptable':('여러 역할에 빠르게 적응한다','서로 다른 감독의 전술을 정리해 포지션별 움직임을 익혔다'),
 'durable':('회복 루틴을 잘 지킨다','경기 뒤 수면과 회복 일정을 스스로 기록하기 시작했다'),
 'consistent':('경기마다 기본 수행을 일정하게 유지한다','경기 전 준비 동작과 직전 경기 복습을 같은 순서로 반복했다'),
 'leader':('동료에게 역할을 확인시키고 먼저 소통한다','유소년팀 주장 완장을 맡아 훈련 중 동료들의 역할을 조율했다'),
 'big-game':('승격 경쟁과 컵대회처럼 부담이 큰 상황에 집중한다','유소년 토너먼트에서 긴장한 동료들을 도우며 자신의 루틴을 찾았다'),
 'hard-worker':('추가 훈련에 꾸준히 참여한다','정규 훈련 후 코치에게 부족한 동작을 묻고 반복 연습했다'),
 'late-bloomer':('경험을 통해 늦게 성장할 여지가 있다','초기 선발 경쟁에서 뒤처졌지만 경기 영상을 복습하며 장점을 찾았다'),
 'gifted':('새로운 기술을 익히는 속도가 빠르다','낯선 훈련 과제를 일찍 익혀 다른 포지션의 동작도 배웠다'),
 'loyal':('구단과 팀 동료를 소중히 여긴다','유소년 시절 먼저 도움을 준 코치와 팀원에게 꾸준히 연락했다'),
 'football-iq':('공이 없는 순간에도 경기 상황을 읽는다','영상 리뷰에서 공이 오기 전의 위치와 판단을 먼저 설명하는 법을 익혔다'),
 'competitive':('경합과 선발 경쟁에서 쉽게 포기하지 않는다','신체가 큰 상대와의 훈련에서도 다음 경합에 다시 도전했다'),
 'team-player':('동료를 지원하는 움직임과 연계를 우선한다','패스 후 지원 위치를 잡아 동료에게 선택지를 만드는 습관을 들였다')
}
# risk -> (specific management weakness, training recommendation)
RISKS={
 'injury-prone':('이전 근육 부상 뒤 강도를 갑자기 높이면 컨디션이 떨어지는 경향이 있다','훈련 강도와 연속 출전 간격을 세밀하게 관리'),
 'low-stamina':('경기 후반 반복적인 움직임이 줄어드는 편이다','후반 활동량과 회복 루틴 개선'),
 'volatile':('경기마다 첫 판단과 플레이의 일관성에 편차가 있다','경기 시작 전 준비 루틴과 기본 판단 안정화'),
 'fragile-mentality':('실수 뒤 다음 장면까지 자신감 저하가 이어질 때가 있다','실수 후 재집중과 작은 성공 경험 축적'),
 'hothead':('치열한 경합 뒤 감정이 앞서 불필요한 반응을 보이기도 한다','경합 뒤 감정 조절과 파울 관리'),
 'individualist':('직접 해결하려다 더 좋은 위치의 동료를 놓칠 때가 있다','공 소유 시간과 패스 선택의 균형 개선'),
 'lazy-training':('반복 과제보다 경기 자체를 선호해 훈련 집중력이 흔들릴 때가 있다','짧고 구체적인 훈련 목표와 출석 루틴'),
 'transfer-ambition':('상위 리그 도전을 중시해 출전 기회가 부족하면 불만이 커질 수 있다','출전 계획 공유와 주기적인 감독 면담'),
 'early-decline':('강도 높은 연속 일정에서는 회복 속도 관리가 특히 중요하다','연속 경기 출전량과 체력 회복 관리'),
 'low-defence':('공을 잃은 뒤 복귀 타이밍과 수비 지원이 늦는 장면이 있다','수비 전환 첫 움직임과 복귀 위치 개선')
}
CONFLICTS={
 'injury-prone':{'durable'},'low-stamina':{'endurance','durable'},
 'volatile':{'consistent'},'fragile-mentality':{'big-game','composure'},
 'hothead':{'leader','consistent','composure'},'individualist':{'team-player','link-play'},
 'lazy-training':{'hard-worker','gifted'},'transfer-ambition':{'loyal'},
 'early-decline':{'durable','late-bloomer'},'low-defence':{'marking','tackle','anticipation'}
}
FAMILY=[
 '가족과 주말에 지역 경기장을 찾았고 경기 뒤에는 그날 인상 깊었던 장면을 이야기했다.',
 '학교가 끝난 뒤 친구들과 작은 운동장에서 짧은 패스를 주고받으며 축구에 빠졌다.',
 '가족이 훈련장까지 다니는 일정을 함께 맞췄고, 학업과 축구를 병행하는 습관을 익혔다.',
 '형제자매와 공을 차다가 또래보다 한 살 많은 팀에서 첫 경쟁을 경험했다.',
 '지역 친선 경기의 자원봉사 코치에게 기본 동작을 배우며 정식 유소년팀에 도전했다.',
 '동네 친구들이 꾸린 풋살 모임에서 공을 빠르게 주고받는 재미를 발견했다.',
 '가족과 직접 경기 장면을 기록하며 매주 한 가지씩 개선할 목표를 정했다.',
 '처음에는 다른 운동과 축구를 병행하다가 학교 대항전에서 축구에 집중하기로 했다.',
 '지역의 방과 후 축구 교실에 다니면서 출전 순서를 기다리고 팀 규칙을 배우기 시작했다.',
 '친구와 함께 주말 훈련을 다녔고, 이른 아침에도 혼자 기본 동작을 연습할 정도로 흥미가 컸다.',
 '학교 운동장에서 공을 차던 모습을 지역 지도자가 보고 유소년 공개 테스트를 권했다.',
 '부모는 승패보다 규칙적인 생활과 동료를 존중하는 태도를 강조했고, 선수도 이를 기억한다.',
 '동네 팀에서 다양한 위치를 맡아 보다가 자신이 가장 편안하게 공을 다루는 역할을 발견했다.',
 '지역 축구 행사에서 교대 선수로 뛰어 본 뒤 정식 리그 출전에 대한 꿈을 갖게 됐다.',
 '가족은 운동을 계속할 수 있도록 학업 시간을 조정해 주었고, 그는 자신의 훈련 일지를 만들었다.',
 '작은 경기에서 승패가 갈리는 순간마다 동료와 함께 해결하는 즐거움을 느끼며 선수의 꿈을 키웠다.'
]
YOUTH=[
 '첫 테스트에서는 긴장해 평소 실력을 보여 주지 못했지만 두 번째 기회에서 자신만의 장점을 보여 줬다.',
 '상위 연령 팀과의 연습 경기에서 체격 차이를 경험하고 위치 선정의 중요성을 배웠다.',
 '낯선 원정 경기장에서 실수한 뒤 훈련 전에 경기장을 둘러보는 습관을 만들었다.',
 '주전에서 빠진 기간에 코치의 짧은 피드백을 노트에 적고 주간 목표를 정했다.',
 '유소년 대회에서 맡은 역할을 바꿔 보며 기존 포지션의 장점과 한계를 이해했다.',
 '팀 동료와 서로의 플레이를 설명하는 영상 미팅에 적극적으로 참여했다.',
 '작은 공간에서 빠르게 판단해야 하는 훈련에서 부족한 부분을 발견했다.',
 '같은 포지션의 선배와 짝을 이뤄 공이 오기 전 몸의 방향을 바꾸는 훈련을 했다.',
 '먼 거리 원정을 다녀오면서 경기 당일 컨디션과 준비 절차가 얼마나 중요한지 배웠다.',
 '연령별 대표 선수 선발 테스트에서 아쉽게 탈락한 뒤 자신의 기본기부터 점검하기로 했다.',
 '대회 중 상대 팀 전술이 바뀌자 코치의 지시를 곧바로 이해하는 데 어려움을 겪었고, 이후 경기 복습에 시간을 썼다.',
 '유소년 마지막 시즌에 훈련을 계획적으로 이어가면서 성인 선수와의 연습 경기에 참가했다.'
]
TRANSFER=[
 ('출전 기회','정기적으로 경기 경험을 쌓을 수 있는 환경을 선택했다'),
 ('전술 적합','자신의 기술을 더 잘 살릴 수 있는 전술을 제안받았다'),
 ('계약 종료','계약 기간 만료 뒤 새로운 경쟁을 택했다'),
 ('육성 제안','개별 훈련 계획과 장기적인 육성 제안에 마음이 움직였다'),
 ('승격 도전','구단의 승격 경쟁 계획에서 구체적인 역할을 제안받았다'),
 ('임대 복귀 후 선택','이전 임대 경험을 정리한 뒤 꾸준한 출전이 가능한 팀을 찾았다'),
 ('가까운 연고지','생활과 훈련의 안정성을 고려할 수 있는 환경을 찾았다'),
 ('스카우트 추천','지역 대회에서 강점을 확인한 스카우트의 영입 제안을 받았다'),
 ('포지션 경쟁','기존 선수단의 포지션 경쟁 속에서 새로운 역할을 찾기로 했다')
]
BIRTH='축구 입문'
GOALS={
 'GK':['세컨드볼까지 안정적으로 처리하는 골키퍼가 되는 것','수비 라인과 소통해 실점을 줄이는 것','전방으로 연결되는 킥의 정확도를 높이는 것'],
 'CB':['수비 라인의 간격을 유지해 접전에서 실점을 줄이는 것','주전 수비수로 자리 잡고 공중 경합을 안정시키는 것','안전한 전진 빌드업으로 팀 공격의 시작을 만드는 것'],
 'LB':['수비 복귀와 측면 지원 사이의 균형을 유지하는 것','측면 수비를 안정시키고 정확한 크로스를 연결하는 것','정기적으로 선발 출전하며 측면 경쟁에서 신뢰를 얻는 것'],
 'RB':['수비 복귀와 측면 지원 사이의 균형을 유지하는 것','측면 수비를 안정시키고 정확한 크로스를 연결하는 것','정기적으로 선발 출전하며 측면 경쟁에서 신뢰를 얻는 것'],
 'CDM':['수비 앞 공간을 보호하고 공을 안전하게 전진시키는 것','볼 탈취 직후 판단을 개선해 전환 공격을 돕는 것','중앙에서 동료가 안정적으로 움직일 수 있는 기준점이 되는 것'],
 'CM':['중원에서 경기 흐름에 맞는 패스 선택을 하는 것','활동량과 볼 배급으로 동료의 공격을 지원하는 것','전진 패스 성공률과 수비 지원을 함께 개선하는 것'],
 'CAM':['수비 라인을 흔드는 패스로 득점 기회를 만드는 것','좁은 공간에서 공을 받아 빠르게 팀 공격을 연결하는 것','득점과 도움을 모두 만드는 공격형 미드필더가 되는 것'],
 'RW':['측면에서 결정적인 돌파와 크로스를 만드는 것','공을 잃은 뒤 복귀까지 책임지는 측면 공격수가 되는 것','오프 더 볼 움직임을 활용해 공격수에게 공간을 열어 주는 것'],
 'LW':['측면에서 결정적인 돌파와 크로스를 만드는 것','공을 잃은 뒤 복귀까지 책임지는 측면 공격수가 되는 것','오프 더 볼 움직임을 활용해 공격수에게 공간을 열어 주는 것'],
 'RM':['측면 전환 패스를 통해 팀의 전진을 돕는 것','수비 지원을 유지하며 공격 찬스를 만드는 것','빠른 패스 연계와 크로스를 꾸준히 수행하는 것'],
 'LM':['측면 전환 패스를 통해 팀의 전진을 돕는 것','수비 지원을 유지하며 공격 찬스를 만드는 것','빠른 패스 연계와 크로스를 꾸준히 수행하는 것'],
 'ST':['문전에서 한 번의 기회를 놓치지 않는 공격수가 되는 것','동료와의 움직임을 맞춰 꾸준히 득점 기회를 얻는 것','등진 상태의 볼 연결과 마무리로 공격의 기준점이 되는 것']
}
def conjunction(noun):
    return "과" if 0xAC00 <= ord(noun[-1]) <= 0xD7A3 and (ord(noun[-1])-0xAC00)%28 else "와"
def stable_rng(pid):
    return random.Random(int.from_bytes(hashlib.sha256(('forza-ita-lower-story-v1|'+pid).encode()).digest()[:8],'big'))
def stat_key(p, trait):
    key=T[trait][0]
    if p['position']=='GK':
        return {'anticipation':'positioning','balance':'handling','lob-pass':'kicking'}.get(trait,key)
    return key
def roll_weighted(rng, names, weights):
    return rng.choices(names,weights=weights,k=1)[0]
def make(t,p):
    rng=stable_rng(p['id']); age=p['age']; birth=int(p['birthDate'][:4]); pos=p['position']; overall=p['overall']; stats=p['stats']; club=t['nameKo']; city=t['cityKo']; national=COUNTRIES[p['nationality']]; n=int(t['id'][3]); born_local=p['nationality']=='Germany'
    # Technique badges reflect relative, positional attributes; they do not change the supplied OVR.
    pool=POOLS[pos].split()
    scores={k:stats[stat_key(p,k)] for k in pool}
    midpoint=sum(scores.values())/len(scores)
    a=roll_weighted(rng,pool,[max(1,5+(scores[k]-midpoint)*.35) for k in pool])
    other=[k for k in pool if k!=a and stat_key(p,k)!=stat_key(p,a)] or [k for k in pool if k!=a]
    b=roll_weighted(rng,other,[max(1,5+(scores[k]-midpoint)*.35) for k in other])
    def grade(k):
        diff=scores[k]-midpoint
        # Lower-league distribution: rare gold, mostly bronze/silver. No future potential boost.
        return 'gold' if diff>=8 and rng.random()<.12 else 'silver' if diff>=1 or (diff>=-2 and rng.random()<.3) else 'bronze'
    pers=list(PERSONAL)
    if age>23: pers.remove('gifted')
    if age<24 or age>29: pers.remove('late-bloomer')
    if age<21: pers.remove('leader')
    weights=[1.7 if k in ('hard-worker','team-player','consistent','football-iq') else .65 if k in ('leader','gifted','late-bloomer') else 1.0 for k in pers]
    trait=roll_weighted(rng,pers,weights)
    chosen={a,b,trait}
    positive=[{'id':a,'grade':grade(a)},{'id':b,'grade':grade(b)},{'id':trait,'grade':'silver' if rng.random()<.36 else 'bronze'}]
    risk_pool=[k for k in RISKS if not (CONFLICTS[k]&chosen)]
    if age<29: risk_pool.remove('early-decline') if 'early-decline' in risk_pool else None
    if pos=='GK':
        risk_pool=[k for k in risk_pool if k not in ('low-stamina','low-defence','individualist','injury-prone')]
    if pos in ('CB','LB','RB','CDM'): risk_pool=[k for k in risk_pool if k!='low-defence']
    if stats.get('physical',60)>=overall+8: risk_pool=[k for k in risk_pool if k!='low-stamina']
    weights=[1.6 if k=='volatile' else 1.4 if k in ('transfer-ambition','fragile-mentality') else .75 if k in ('injury-prone','early-decline','hothead') else 1 for k in risk_pool]
    risk=roll_weighted(rng,risk_pool,weights)
    negative=[{'id':risk,'risk':'high' if rng.random()<.15 else 'moderate'}]
    # Fictional life histories maintain chronological logic. Foreign origins are generic regional clubs, not real teams.
    route='local' if born_local and rng.random()<.45 else 'domestic' if born_local else 'international'
    if route=='domestic':
        others=[q for q in TEAMS if q['id']!=t['id']]
        # Prefer the same competition and geographically nearby team codes. This is a fictional former affiliation only.
        near=sorted(others,key=lambda q:(q['id'][:4]!=t['id'][:4],abs(ord(q['id'][-1])-ord(t['id'][-1]))))[:7]
        old=rng.choice(near); home=old['cityKo']; academy=old['nameKo']+' 지역 유소년팀'; first=old['nameKo']; from_name=first
    elif route=='local':
        home=city; academy=city+' 지역 유소년팀'; first=club; from_name=club
    else:
        home=national; academy=national+' 지역 유소년팀'; first=national+' 지역 성인팀'; from_name=first
    begin=rng.randint(7,10); entry=rng.randint(12,15); debut=rng.randint(17,min(20,age-1))
    if route!='local': join=rng.randint(debut+1,age)
    else: join=debut
    by=lambda x:birth+x
    name=p['nameKo']
    background=f"{name}의 어린 시절은 {home} 지역 축구와 이어져 있다. {begin}세 무렵 {rng.choice(FAMILY)}"
    positional,detail=T[a][1:]; secondary=T[b][1]
    personal,personal_youth=PERSONAL[trait]
    youth=f"{entry}세에 {academy}에 들어갔다. {rng.choice(YOUTH)} {detail}을 통해 {positional}의 기반을 다졌고, {secondary}도 익혔다. {personal_youth}."
    timeline=[{'year':by(begin),'label':BIRTH,'detail':f'{begin}세 · {home} 지역 축구'},
      {'year':by(entry),'label':'유소년 육성','detail':f'{academy} · {positional} 중심의 기본기'},
      {'year':by(debut),'label':'성인 무대 데뷔','detail':f'{first} · {pos} 역할'}]
    if trait=='leader':
        timeline.append({'year':by(min(debut-1,entry+2)),'label':'유소년 주장','detail':f'{academy}에서 훈련 중 동료 역할을 조율'})
    if route=='local':
        career=f"{debut}세에 {club} 성인 선수단으로 올라왔다. 지역 유소년 무대에서 얻은 경험을 실전으로 이어가며 성장했다."
        timeline.append({'year':by(debut),'label':'현재 구단 합류','detail':f'{club} · 지역 유소년 성장 후 성인팀 승격'})
    else:
        reason,why=rng.choice(TRANSFER)
        if not born_local and reason=='가까운 연고지':
            reason,why='해외 도전','독일 무대에서 새로운 경기 환경을 경험할 기회를 택했다'
        career=f"{debut}세에 {first}에서 성인 무대에 데뷔했다. {why}. {join}세에 {club}에 합류했다."
        timeline.append({'year':by(join),'label':'현재 구단 합류','detail':f'{from_name} → {club} · {reason}'})
    # Meaningful risk is reflected in the backstory only; one fictional injury event, never a current injury flag.
    if risk=='injury-prone':
        injured=rng.randint(debut,age)
        timeline.append({'year':by(injured),'label':'부상 이력','detail':'훈련 또는 경기 중 근육 부상에서 회복. 이후 부하 관리 습관 형성'})
        career+=' 성인 무대에서 근육 부상으로 한동안 출전하지 못한 뒤 회복 훈련을 마쳤다.'
    timeline.sort(key=lambda x:x['year'])
    career+=f" 현재 스카우팅 기준 {positional}{conjunction(positional)} {secondary}에 강점을 보이며 {personal}. 다만 {RISKS[risk][0]}."
    # Age-aware scouting range; never changes the authoritative growth potential or base OVR.
    if age<=20: lo,hi,curve=4,10,'성장 가능성 관찰형'
    elif age<=23: lo,hi,curve=3,8,'균형 성장형'
    elif age<=26: lo,hi,curve=1,5,'실전 축적형'
    elif age<=29: lo,hi,curve=0,3,'전성기 유지형'
    else: lo,hi,curve=0,1,'경험 유지형'
    if trait=='gifted':lo+=1;hi+=3;curve='빠른 학습형'
    if trait=='late-bloomer':hi+=2;curve='대기만성형'
    if risk=='early-decline':lo=0;hi=min(hi,1);curve='체력 관리형'
    low=overall+rng.randint(max(0,lo-1),lo)
    high=overall+rng.randint(max(low-overall,hi-2),hi)
    high=min(99,high)
    # Differentiated role objectives for first-team / reserve and lower-tier promotion.
    objective=rng.choice(GOALS[pos])
    if p['id'] not in t['startingXI']:
        aim=rng.choice(['우선 교체 출전에서 안정적인 모습을 보여 선발 경쟁에 참여하고 싶어 한다.','출전 기회를 얻을 때마다 맡은 역할을 수행해 감독의 신뢰를 쌓고자 한다.','개인 훈련 목표를 달성하고 시즌 후반 꾸준히 출전하는 것이 과제다.'])
    elif age>=29:
        aim=rng.choice(['경험을 동료에게 전하고 시즌 내내 경기력을 유지하고 싶어 한다.','체력과 경기 집중력을 관리해 접전에서 팀을 돕고자 한다.','어린 선수들이 안정적으로 적응할 수 있도록 훈련에서 도움을 주고 싶어 한다.'])
    else:
        aim=rng.choice(['승격권에 도전하는 팀에서 꾸준한 주전으로 자리 잡고자 한다.','컵대회에서 상위 부 리그 구단과 경쟁하며 자신의 가능성을 확인하고 싶어 한다.','시즌 중 맡은 역할을 발전시켜 팀의 장기 계획에 기여하고자 한다.'])
    goal=f"{club}에서의 목표는 {objective}이다. {aim}"
    focus=f"{positional}({scores[a]}) · {secondary}({scores[b]}) 장점 활용 및 {RISKS[risk][1]}."
    return {'id':p['id'],'originClubId':t['id'],'originClub':club,'baseAge':age,'baseOverall':overall,'potential':{'low':low,'high':high,'curve':curve},'background':background,'youth':youth,'career':career,'goal':goal,'timeline':timeline,'positive':positive,'negative':negative,'developmentFocus':focus}

def main():
    for t in TEAMS:
        players={p['id']:make(t,p) for p in t['players']}
        out=DATA/'player-stories'/f"{t['id'].lower()}.json"
        out.parent.mkdir(exist_ok=True)
        out.write_text(json.dumps({'schemaVersion':1,'players':players},ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
    # Append the new club indexes; preserve all earlier profiles exactly.
    index_file=ROOT/'game/player-trait-index.js'
    old_text=index_file.read_text(encoding='utf-8')
    match=re.search(r'Object\.freeze\((\{.*\})\);',old_text,re.S)
    index=json.loads(match.group(1))
    ids=json.loads(re.search(r'IDS=(\[.*?\]);',(ROOT/'game/player-traits.js').read_text(),re.S).group(1))
    alphabet="ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"
    grades={"bronze":1,"silver":2,"gold":3,"moderate":2,"high":3}
    for t in TEAMS:
        profiles=json.loads((DATA/'player-stories'/f"{t['id'].lower()}.json").read_text())['players']
        index[t['id']]={r['id'][-2:]:''.join(alphabet[ids.index(x['id'])]+str(grades[x.get('grade',x.get('risk'))]) for x in r['positive']+r['negative']) for r in profiles.values()}
    payload=json.dumps(index,ensure_ascii=False,separators=(',',':'))
    index_file.write_text(old_text[:match.start(1)]+payload+old_text[match.end(1):],encoding='utf-8')
    index_file.write_text(index_file.read_text().replace("17 active league dossiers","19 active league dossiers"),encoding='utf-8')
    print(f"{len(TEAMS)} clubs / {sum(len(t['players']) for t in TEAMS)} fictional dossiers")
if __name__=='__main__':main()
