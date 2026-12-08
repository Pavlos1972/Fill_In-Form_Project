'use strict';
/* Studio 3.10.1: the INVENTED client Lena Voss with two business policies: an Astute-only Liberty keyman policy (answered "Business - keyman")
   and a scheduled Old Mutual buy and sell policy. Invented names, numbers and amounts only. */
const LV = require('./lena-voss.js');
const clone = o => JSON.parse(JSON.stringify(o));
function build(OV) {
  const s = LV.build(OV); s.blocks.policies.items[0].owner = 'Mrs Lena Voss';
  const base = s.blocks.policies.items[0];
  const km = clone(base); km.id = 'pkeyman'; delete km.ffKey; delete km.owner; km.insurer = 'Liberty'; km.product = 'Business Protector'; km.policyNo = '660011'; km.quoteNo = ''; km.premium = 900; km.policyType = 'keyman';
  km.src = { kind: 'astute', date: '01/11/2026', file: 'Astute 01.11.26.pdf', page: 3 }; km.lines = [OV.store.newLine('other', { label: 'Whole life', life: { lump: 1500000 } })]; delete km.cmp; delete km.cmpFile; delete km.terms;
  s.blocks.policies.items.push(km);
  const bs = clone(base); bs.id = 'pbuysell'; delete bs.ffKey; delete bs.owner; bs.lines = []; bs.insurer = 'Old Mutual'; bs.product = 'Business Assurance'; bs.policyNo = '770022'; bs.quoteNo = ''; delete bs.cmp; delete bs.cmpFile; delete bs.terms;
  s.blocks.policies.items.push(bs);
  OV.docs.applyPolicy(s, bs, { insurer: 'Old Mutual', product: 'Business Assurance', policyNo: '770022', premium: 1250, purpose: 'buy and sell', owner: 'Voss Engineering (Pty) Ltd',
    lines: [{ type: 'other', label: 'Buy and sell life cover', life: { lump: 2000000 }, lsd: { lump: 1000000 } }] }, 'Old Mutual Schedule 770022.pdf');
  OV.check.settleAll(s);
  return s;
}
module.exports = { build };
