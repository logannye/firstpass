import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { runCapRecovery } from '../lib/billing/cap-recovery.ts';
export function parseArguments(argv) {
  let apply=false,limit=20,seen=false;
  for(let i=0;i<argv.length;i++){
    if(argv[i]==='--apply'&&!apply){apply=true;continue;}
    if(argv[i]==='--limit'&&!seen&&/^\d+$/.test(argv[i+1]??'')){seen=true;limit=Number(argv[++i]);continue;}
    throw Error('invalid arguments');
  }
  if(limit<1||limit>100)throw Error('invalid limit');return{apply,limit};
}
async function createServices(env){
  const {billingConfig,billingStripe}=await import('../lib/billing/stripe.ts');
  const config=billingConfig(env.BILLING_ORIGIN??'',env),url=new URL(env.NEXT_PUBLIC_SUPABASE_URL??'');
  if(config.mode!=='test'||!['localhost','127.0.0.1','[::1]'].includes(url.hostname)||url.protocol!=='http:'||!env.SUPABASE_SERVICE_ROLE_KEY)throw Error('local sandbox required');
  const {createClient}=await import('@supabase/supabase-js');
  return{config,stripe:billingStripe(config),db:createClient(url.origin,env.SUPABASE_SERVICE_ROLE_KEY,{auth:{persistSession:false,autoRefreshToken:false}})};
}
export async function runCli(argv,dependencies={}){
  const write=dependencies.write??(line=>process.stdout.write(`${line}\n`));
  try{const options=parseArguments(argv);const {db,stripe,config}=await(dependencies.createServices??createServices)(dependencies.env??process.env);
    const report=await runCapRecovery(db,stripe,config,options);write(JSON.stringify(report));return report.passed?0:1;
  }catch{write(JSON.stringify({passed:false,error:'Cap recovery remains unresolved; inspect scoped status and approval requirements.'}));return 1;}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href)process.exitCode=await runCli(process.argv.slice(2));
