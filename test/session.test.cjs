const test = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const axios = require('axios');
function compile(path, deps={}) {
  const js=ts.transpileModule(fs.readFileSync(path,'utf8'),{compilerOptions:{
    target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.CommonJS,esModuleInterop:true
  }}).outputText;
  const out={};
  new Function('exports','require',js)(out,key=>deps[key]||require(key));
  return out;
}

test('session endpoint checks origin and forwards only refresh cookie',async t=>{
  const {POST}=compile('src/app/api/session/route.ts');
  const req={nextUrl:new URL('https://tommalu.com/api/session?action=refresh'),
    headers:new Headers({'content-type':'application/json',origin:'https://other.example'}),
    cookies:{get:()=>({value:'example'})},text:async()=>'{}'};
  assert.equal((await POST(req)).status,403);
  req.headers.set('origin',req.nextUrl.origin);
  t.mock.method(global,'fetch',async (url,opts)=>{
    assert.equal(opts.headers.get('cookie'),'refreshToken=example');
    return new Response('{}',{headers:{'set-cookie':'refreshToken=fresh; Path=/; HttpOnly; Secure; SameSite=Lax'}});
  });
  const res=await POST(req);
  assert.match(res.headers.get('set-cookie'),/Path=\/api\/session; HttpOnly; Secure/);
  assert.match(res.headers.get('cache-control'),/no-store/);
});

test('parallel reads share refresh and mutations never replay', async t=>{
  let token,refreshes=0,calls=0;
  const cookieService={get:()=>true,isAuthenticated:()=>true,getCurrentToken:()=>token,setAuthData:v=>token=v};
  const {apiClient}=compile('src/lib/axios.ts',{'@/utills/cookies':{cookieService}});
  t.mock.method(axios,'post',async()=>{refreshes++;return {data:{token:'test'}};});
  apiClient.defaults.adapter=async config=>{
    calls++;
    assert.equal(config.headers.Authorization,'Bearer test');
    if(config.method==='post') throw {config,response:{status:401}};
    return {config,status:200,data:{}};
  };
  await Promise.all(['/orders','/subscriptions','/auth/me'].map(path=>apiClient.get(path)));
  assert.equal(refreshes,1);
  for(const path of ['/orders','/payments/create-order','/subscriptions']) {
    await assert.rejects(apiClient.post(path,{}));
  }
  assert.equal(calls,6);
  assert.equal(refreshes,1);
});
