const allow = "https://juken-kakomon.online";
Deno.serve(async (req) => {
  const headers = {"Content-Type":"application/json; charset=utf-8","Access-Control-Allow-Origin":allow,"Access-Control-Allow-Headers":"content-type,apikey,authorization,x-client-info","Access-Control-Allow-Methods":"POST, OPTIONS","Cache-Control":"no-store","Vary":"Origin"};
  const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers});
  if(req.method!=="POST")return reply({status:"denied"},405);
  if(req.headers.get("origin") && req.headers.get("origin")!==allow)return reply({status:"denied"},403);
  try {
    const raw=await req.text();
    if(raw.length>2048)return reply({status:"denied"},400);
    const body=JSON.parse(raw);
    const password=typeof body.password==="string"&&body.password.length<=100?body.password:null;
    const token=typeof body.token==="string"&&/^[0-9a-f]{64}$/.test(body.token)?body.token:null;
    if(!password&&!token)return reply({status:"denied"},401);
    const key=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const url=Deno.env.get("SUPABASE_URL");
    if(!key||!url)return reply({status:"unavailable"},503);
    const res=await fetch(url+"/rest/v1/rpc/kakomon_password_access",{method:"POST",headers:{"Content-Type":"application/json","apikey":key,"Authorization":"Bearer "+key},body:JSON.stringify({p_password:password,p_token:token})});
    if(!res.ok)return reply({status:"unavailable"},503);
    const data=await res.json();
    if(data.status==="ok")return reply(data);
    return reply({status:data.status==="rate_limited"?"rate_limited":data.status==="unavailable"?"unavailable":"denied"},data.status==="rate_limited"?429:data.status==="unavailable"?503:401);
  } catch(_) {return reply({status:"unavailable"},503);}
});