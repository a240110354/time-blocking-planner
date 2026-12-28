import {randomUUID} from 'node:crypto';
import {handleApi} from '../backend/api.mjs';
import {localDB} from './local-db.mjs';

export function mockStore(project,plans,publicKey){
  const local=localDB();
  const id=randomUUID(), testerId=randomUUID(), verifiedOrigin='https://isolated.invalid';
  const tester=local.session(testerId), stranger=local.session(randomUUID());
  const calls=[], payments=new Map();
  const store={id,project,testerId,verifiedOrigin,mode:'test',publicKey,
    products:plans.map(p=>({project,store:id,id:randomUUID(),active:true,mode:'test',currency:'USD',tier:p.planId,interval:p.interval,cents:p.amountUsd*100})),
    async create(input){
      const session=randomUUID(), {product,reference,buyer}=input;
      calls.push({...input,session});
      payments.set(session,{...product,product:product.id,buyer,session,reference,status:'pending',refunded:false,discountCents:0,chargedCents:product.cents,orderId:randomUUID()});
      return {session,reference,url:'https://provider.invalid/'+session};
    },
    async lookup(session){return payments.get(session)}
  };
  const env={DB:local.DB,SHIPSITE_ENVIRONMENT:'preview',SHIPSITE_PROJECT_ID:project,WAFFO_STORE_ID:id,PREVIEW_WAFFO:store};
  const request=(path,cookie=tester,method='GET',body,headers={})=>handleApi(new Request(verifiedOrigin+'/api/pay/'+path,{method,body,headers:{cookie,origin:verifiedOrigin,...headers}}),env);
  return {...local,store,env,request,calls,payments,tester,stranger};
}
