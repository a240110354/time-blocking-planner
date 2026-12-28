import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';

// A fresh database per scenario; never connect to a Worker or remote D1.
export function localDB(){
  const db=new DatabaseSync(':memory:');
  for(const name of readdirSync('migrations').filter(x=>x.endsWith('.sql')).sort()) db.exec(readFileSync('migrations/'+name,'utf8'));
  db.exec(`CREATE TABLE IF NOT EXISTS shipsite_sessions(id TEXT PRIMARY KEY,token_hash TEXT,user_sub TEXT,user_email TEXT,expires_at INTEGER)`);
  function session(id){
    const token=randomUUID(), email=id+'@example.invalid';
    db.prepare('INSERT OR IGNORE INTO users(id,email,google_sub,created_at) VALUES(?,?,?,?)').run(id,email,id,Date.now());
    db.prepare('INSERT INTO shipsite_sessions(id,token_hash,user_sub,user_email,expires_at) VALUES(?,?,?,?,?)').run(randomUUID(),createHash('sha256').update(token).digest('hex'),id,email,Date.now()+600000);
    return 'shipsite_session='+token;
  }
  const DB={
    prepare(sql,args=[]){
      const stmt=db.prepare(sql);
      return {bind:(...values)=>DB.prepare(sql,values),first:()=>stmt.get(...args)??null,all:()=>({results:stmt.all(...args)}),run:()=>({meta:stmt.run(...args),success:true})};
    },
    batch(statements){
      db.exec('BEGIN');
      try {const results=statements.map(s=>s.run());db.exec('COMMIT');return results;}
      catch(err){db.exec('ROLLBACK');throw err;}
    }
  };
  return {db,DB,session};
}
