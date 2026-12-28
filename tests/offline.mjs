import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {verifyWaffo} from '../.shipsite/plan/offline-waffo.mjs';
import {mockStore} from "./mock-store.mjs";
import {verificationKey,deliverSigned} from './signed-delivery.mjs';
import {handleApi} from '../backend/api.mjs';

globalThis.fetch=()=>assert.fail('No network permitted');
const {plans,offlineOnly}=JSON.parse(readFileSync('.shipsite/plan/offline-checkout.json','utf8'));
assert.equal(offlineOnly,true);
for(const plan of plans){
  const projectId=randomUUID();
  const mock=mockStore(projectId,plans,verificationKey);
  const {request,db,store,tester,stranger,payments,calls,env}=mock;
  const query='?plan='+plan.planId+'&interval='+plan.interval;
  const status=await (await request('status'+query)).json();
  assert.equal(status.project,projectId);
  assert.equal(status.mode,'test');
  assert.equal(status.ready,true);
  assert.equal(status.products.length,1);
  for(const cookie of ['',stranger]) assert.equal((await request('checkout'+query,cookie,'POST')).status,403);
  assert.equal(calls.length,0);
  await verifyWaffo(fixture(mock,projectId,plan,status,query),plan);
  console.log('Verified offline',plan.planId);
  db.close();
}
