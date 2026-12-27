// Existing users are never rewritten. Only the known synthetic QA namespace is
// classified automatically; email alone cannot prove a real human identity.
export function memberKind(data={}){
 const email=String(data.email||'').trim().toLowerCase();
 if(data.isAnonymous===true||data.providerId==='anonymous')return 'legacy-local';
 if(/^(?:fe-qa|forza-qa|qa)-[a-z0-9-]+@example\.com$/.test(email))return 'test';
 return 'member';
}
export const countValue=value=>Number.isSafeInteger(value)&&value>=0?value:0;
export function summarize(users,locals){
 const result={member:0,test:0,legacy:0,local:locals.length,sessions:0,matches:0};
 for(const data of users){const kind=memberKind(data);result[kind==='legacy-local'?'legacy':kind]++;}
 for(const data of locals){result.sessions+=countValue(data.sessions);result.matches+=countValue(data.matches);}
 return result;
}
