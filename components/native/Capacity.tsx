"use client";

import { useState } from "react";

const initial = [["6", "5"], ["4", "4"], ["3", "4"], ["5", "3"]];
const round = (n: number) => Math.round(n * 100) / 100;
const balance = (n: number) => n < 0 ? `${-n} short` : n ? `${n} free` : "Fits";

export default function Capacity() {
  const [rows, setRows] = useState(initial);
  const [status, setStatus] = useState("");
  const valid = rows.every(row => row.every(s => /^(?:\d+\.?\d{0,2}|\.\d{1,2})$/.test(s) && Number.isSafeInteger(Math.round(Number(s)*100)*4)));
  const totals = [0,1].map(i => round(rows.reduce((sum,row) => sum + Number(row[i]),0)));
  const gaps = rows.map(([a,b]) => round(Number(a)-Number(b)));
  const short = gaps.flatMap((n,i) => n < 0 ? [`Week ${i+1}: ${-n} h short`] : []);
  const text = [["Week","Available (h)","Needed (h)","Balance (h)"], ...rows.map((row,i) => [i+1,...row,gaps[i]]),["Total",...totals,round(totals[0]-totals[1])]].map(row => row.join("\t")).join("\n");
  async function copy() {
    try { await navigator.clipboard.writeText(text); setStatus("Table copied. Paste it into your spreadsheet."); }
    catch { setStatus("Select and copy the table below."); }
  }
  function change(next: string[][]) { setRows(next); setStatus(""); }
  const canMove = valid && Number(rows[2][1]) >= 1 && gaps[0] >= 1 && gaps[2] < 0;
  return <div className="ss-flow">
    <div className="ss-scroll"><table aria-label={rows === initial ? "Report example in hours" : "Project hours"}>
      <thead><tr><th>Week</th><th>Open</th><th>Need</th><th>Balance</th></tr></thead>
      <tbody>{rows.map((row,i) => <tr key={i}><th scope="row">{i+1}</th>{row.map((value,j) => <td key={j}>
        <input size={4} inputMode="decimal" style={{fontSize:"1rem",padding:".4em",border:"1px solid currentColor",borderRadius:".4em",background:"white"}} aria-label={`Week ${i+1} hours ${j ? "needed" : "available"}`} value={value} onChange={e => change(rows.map((r,k) => k !== i ? r : r.map((v,l) => l === j ? e.target.value : v)))} />
      </td>)}<td>{valid ? gaps[i] < 0 ? <strong style={{color:"var(--accent)"}}>{balance(gaps[i])}</strong> : balance(gaps[i]) : "—"}</td></tr>)}</tbody>
      {valid && <tfoot><tr><th>Total</th><td>{totals[0]}</td><td>{totals[1]}</td><td>{balance(round(totals[0]-totals[1]))}</td></tr></tfoot>}
    </table></div>
    <p role="status"><strong>{!valid ? "Enter zero or positive hours with up to two decimal places in every field." : short.length ? short.join(" · ") : "All four weeks fit."}</strong>{valid && ` Week one: ${round(Number(rows[0][1])*60)} minutes needed.`}</p>
    <div className="ss-actions">
      {canMove && <button className="ss-primary" onClick={() => change(rows.map(([a,b],i) => [a,String(round(Number(b)+(i===0?1:i===2?-1:0)))]))}>Move 1 h from week 3 to week 1</button>}
      <button disabled={!valid} className="ss-secondary" onClick={copy}>Copy table</button>
      {rows !== initial && <button className="ss-secondary" onClick={() => change(initial)}>Reset example</button>}
    </div>
    {status && <p role="status">{status}</p>}
    {status.startsWith("Select") && <textarea readOnly aria-label="Table to copy" rows={6} value={text} onFocus={e => e.target.select()} />}
  </div>;
}
