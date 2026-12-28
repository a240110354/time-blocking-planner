import {generateKeyPairSync,sign} from 'node:crypto';
import {handleApi} from '../backend/api.mjs';
import assert from 'node:assert/strict';

const {privateKey, publicKey} = generateKeyPairSync('rsa',{modulusLength:2048});
export const verificationKey = publicKey.export({type:'spki',format:'pem'});
export async function deliverSigned(env, origin, event) {
  const payload = JSON.stringify(event);
  const t = Date.now();
  const signature = sign('sha256', Buffer.from(`${t}.${payload}`), privateKey).toString('base64');
  const response = await handleApi(new Request(origin+'/api/pay/webhook',{
    method:'POST',body:payload,headers:{'content-type':'application/json','x-waffo-signature':`t=${t},v1=${signature}`}
  }),env);
  assert.equal(response.status,200,await response.text());
}
