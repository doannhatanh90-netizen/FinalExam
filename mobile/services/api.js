export const BASE_URL='https://YOUR-SERVICE.onrender.com/api';
export async function api(path,token,method='GET',body){const r=await fetch(BASE_URL+'/'+path,{method,headers:{'Content-Type':'application/json',Authorization:'Bearer '+(token||'')},...(body?{body:JSON.stringify(body)}:{})});const d=await r.json();if(!r.ok)throw Error(d.message||'Yêu cầu thất bại');return d}
