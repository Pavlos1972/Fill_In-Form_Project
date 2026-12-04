'use strict';
/* The INVENTED model client of the Client Overview Studio specification (docs/OVERVIEW-STUDIO-SPEC.md section 16): Daniel Marsh. No real client: every name, number and amount is made up.
   build(OV) makes his overview through the page's own functions (the Fact Find is read, then each document is applied as the reading would apply it), so the unit tests and the browser tests use the SAME client.
   build() uses only the modules it is given: in the browser it is passed window.OV (the function is sent to the page as text). */
const FF = {
  app: 'wr-fact-find', schema: '6.0',
  f: {
    fname: { v: 'Daniel' }, sname: { v: 'Marsh' }, dob: { v: '14/03/1979' }, net: { v: 'R 92 000.00' }, gross: { v: 'R 130 000.00' }, ip_age: { v: '65' }, date: { v: '20/11/2026' },
    has_risk: { v: 'Yes' }, has_group: { v: 'Yes' }, has_ra: { v: 'Yes' }, has_pp: { v: 'Yes' }, has_inv: { v: 'Yes' },
    ma: { v: 'Medical aid' }, ma_prov: { v: 'Discovery Health' }, ma_plan: { v: 'Classic Comprehensive' }, ma_broker: { v: 'Other broker' }, gap: { v: 'No' }, will: { v: 'Yes' }, will_where: { v: 'Capital Legacy' }, sti: { v: 'Yes' }, sti_broker: { v: 'Cameron Maritz' },
    bizowner: { v: 'Yes' }, biz_name: { v: 'Marsh Agri (Pty) Ltd' }, biz_struct: { v: '(Pty) Ltd' }, biz_pct: { v: '100' }, biz_partners: { v: 'No' }, biz_assur: { v: 'Yes' }, pr_biz: { v: 'Recommend' }
  },
  l: {
    kids: [],
    debts: [{ d: { type: 'Home loan', prov: 'Nedbank', desc: 'House - Oakview', inst: 'R 11 500.00', bal: 'R 1 100 000.00', term: '230' } }],
    risk: [{ d: { prov: 'BrightRock', spend: 'R 4 850.00', broker: 'Paul K' } }],
    grp: [{ d: { prov: 'Northwind Ltd', spend: '', broker: 'Other broker' } }],
    ret_pp: [{ d: { type: 'Provident fund', prov: 'Northwind Provident Fund', val: 'R 210 000.00', contrib: '', broker: 'Other broker' } }],
    ret_ra: [{ d: { prov: 'Allan Gray', status: 'Active', val: 'R 410 000.00', contrib: 'R 2 500.00', broker: 'Other broker' } }],
    inv: [{ d: { type: 'Tax-free savings', prov: 'Coronation', val: 'R 96 000.00', prem: 'R 3 000.00', broker: 'Other broker' } }, { d: { type: 'Unit trust', prov: 'Satrix', val: 'R 38 000.00', prem: 'R 500.00', broker: 'Other broker' } }],
    bizpol: [{ d: { type: 'Keyman', prov: 'Discovery', cover: 'R 8 000 000.00', prem: '', paid: 'Business', broker: 'Other broker' } }]
  }
};
/* The lines of his BrightRock policy 700000001 (spec 16; Studio 3.2 item 10: they balance, R50,000 p.m. under life cover, lump sum disability and income protector): household (lump sum disability R9,000,000 + R38,500 p.m., income protector R50,000 p.m.), the debt House - Oakview (Nedbank, accelerated, 230 months), death-related R3,000,000, additional expense R500,000. ABI 5 / 0 / 3 / 3. */
const POLICY_LINES = [
  { type: 'household', term: '65', life: { lump: null, monthly: null }, lsd: { lump: 9000000, monthly: 38500 }, ip: { monthly: 50000 }, waiting: '3 months', abi: 5 },
  { type: 'debt', debt: 'House - Oakview', bank: 'Nedbank', accelerated: true, term: '230', life: { lump: 1100000, monthly: 11500 }, lsd: { lump: 1100000, monthly: 11500 }, abi: 0 },
  { type: 'death', life: { lump: 3000000, monthly: 38500 }, abi: 3 },
  { type: 'dread', sev: { lump: 500000 }, abi: 3 }
];
/* The servicing quote CP 120000002 (05/11/2026, R6,120.00): it removes the debt House - Oakview and adds House - Riverside R3,900,000 (240 months), so it is a "Servicing change" (the file name says Serv Increase). Its printed totals
   are what BrightRock prints. */
const CHANGE_LINES = [
  { type: 'household', term: '65', life: { lump: null, monthly: null }, lsd: { lump: 9000000, monthly: 50000 }, ip: { monthly: 50000 }, waiting: '3 months', abi: 5 },
  { type: 'debt', debt: 'House - Riverside', bank: 'Nedbank', accelerated: true, term: '240', life: { lump: 3900000, monthly: 32000 }, lsd: { lump: 3900000, monthly: 32000 }, abi: 0 },
  { type: 'death', life: { lump: 3000000, monthly: 0 }, abi: 3 },
  { type: 'dread', sev: { lump: 500000 }, abi: 3 }
];
const CHANGE_PRINTED = { life: { lump: 6900000, monthly: 32000 }, sev: { lump: 500000 }, lsd: { lump: 12900000, monthly: 82000 }, ip: { monthly: 50000 } };
/* His last FNA (10/12/2025, R10,400.00): no FNA was done in 2026. It balances (Studio 3.2 item 10): R60,000 p.m. under life cover, lump sum disability and income protector. */
const FNA_LINES = [
  { type: 'household', term: '65', life: { lump: 0, monthly: 0 }, lsd: { lump: 12000000, monthly: 48500 }, ip: { monthly: 60000 }, waiting: '3 months', abi: 5 },
  { type: 'debt', debt: 'House - Oakview', bank: 'Nedbank', term: '230', life: { lump: 1150000, monthly: 11500 }, lsd: { lump: 1150000, monthly: 11500 }, abi: 0 },
  { type: 'death', life: { lump: 9000000, monthly: 48500 }, abi: 3 },
  { type: 'dread', sev: { lump: 1500000 }, abi: 3 }
];

function build(OV) {
  const store = OV.store, docs = OV.docs, s = store.blank();
  s.header.overviewDate = '25/11/2026'; s.header.meetingDate = '20/11/2026';
  store.fillFromFactFind(s, JSON.stringify(FF), 'Fact Find (Audio to Text) - 20.11.26 - (Daniel Marsh).json');
  s.header.overviewDate = '25/11/2026'; s.header.meetingDate = '20/11/2026';
  const B = s.blocks, pol = B.policies.items[0];
  docs.applyPolicy(s, pol, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: '700000001', doc: '01/05/2023', scheduleDate: '01/05/2026', premium: 4850, aci: 10, rates: 'Non-smoker rates', lines: JSON.parse(JSON.stringify(POLICY_LINES)) }, 'BR Personal Covers - 700000001 - Schedule - 01.05.26.pdf');
  /* the servicing change: read as the file name says (a straight increase); its lines decide the kind */
  docs.applyQuote(s, 'svIncrease', { insurer: 'BrightRock', number: '120000002', date: '05/11/2026', premium: 6120, rates: 'Non-smoker', disabilityAge: 65, aci: 10, servicing: true, printedTotals: CHANGE_PRINTED, lines: JSON.parse(JSON.stringify(CHANGE_LINES)) }, 'BR Serv Increase - 120000002 - R6120.00 - 05.11.26 - (D Marsh).pdf', { onPolicy: { id: pol.id, insurer: 'BrightRock', number: '700000001' } });
  /* the last FNA (2025) */
  docs.applyQuote(s, 'fna', { insurer: 'BrightRock', number: '110000001', date: '10/12/2025', premium: 10400, rates: 'Non-smoker', aci: 10, lines: JSON.parse(JSON.stringify(FNA_LINES)) }, 'BR FNA - 110000001 - R10400.00 - 10.12.25 - (D Marsh).pdf');
  /* History: a servicing quote of 2025 with its pay-out guide, and a tax-free lump-sum quote of 2025 */
  docs.applyQuote(s, 'svIncrease', { insurer: 'BrightRock', number: '110000009', date: '14/03/2025', premium: 4700, aci: 10, servicing: true, lines: JSON.parse(JSON.stringify(POLICY_LINES)) }, 'BR Serv Increase - 110000009 - R4700.00 - 14.03.25 - (D Marsh).pdf', { onPolicy: { id: pol.id, insurer: 'BrightRock', number: '700000001' } });
  const old = B.svIncrease.quotes.filter(q => q.number === '110000009')[0]; if (old) old.cmp = { number: '110000009', activationDate: '01/04/2025', reason: null, rows: [{ key: 'total', today: 10000, projected: 40000, payoutDate: null }] };
  const tf = store.newProposed(); Object.assign(tf, { type: 'Tax-free investment', provider: 'Coronation', quote: 'TF-2025-01', contribution: 'lump', lump: 36000, date: '02/02/2025', st: 'verify', by: 'page', src: { kind: 'proposal', file: 'Coronation Tax-Free Quote - 02.02.25.pdf' } }); B.proposed.items.push(tf);
  /* group: Northwind Ltd, the statement of 15/12/2025 */
  const grp = B.group.items.filter(g => g.kind === 'risk')[0];
  docs.applyGroup(s, grp, { provider: 'Northwind Ltd', statementDate: '15/12/2025', life: { amount: 5800000, endAge: '65' }, ip: { amount: 110000, endAge: '65' }, funeral: { amount: 20000, endAge: '65' }, ipWaiting: '3 months' }, 'Northwind Ltd - Benefit Statement - 15.12.25.pdf');
  /* the provident fund: statement 31/08/2025 (no payslip on file) */
  const pf = B.group.items.filter(g => g.kind === 'provident')[0];
  docs.applyGroup(s, pf, { provider: 'Northwind Provident Fund', statementDate: '31/08/2025', startDate: '01/07/2020', value: 210000, policyNo: '500004', contribWords: 'EE 0.00% ER 3.450%' }, 'Northwind Provident Fund - Statement - 31.08.25.pdf');
  /* investments and the RA */
  const by = p => B.investments.items.filter(i => i.provider === p)[0];
  docs.applyInvestment(s, by('Coronation'), { product: 'Tax-free savings', policyNo: '500002', startDate: '05/05/2023', valueDate: '22/10/2026', gross: 96000, monthly: 3000 }, 'Coronation TFSA - Statement - 22.10.26.pdf');
  docs.applyInvestment(s, by('Satrix'), { product: 'Unit trust', policyNo: '500003', startDate: '02/02/2021', valueDate: '30/09/2026', gross: 38000, monthly: 500, returnRate: 8.1, returnBasis: 'p.a. (IRR to 30/09/2026)' }, 'Satrix UT - Statement - 30.09.26.pdf');
  docs.applyInvestment(s, by('Allan Gray'), { product: 'Retirement annuity', policyNo: '500001', startDate: '01/06/2015', valueDate: '18/04/2024', gross: 300000, monthly: 2500 }, 'Allan Gray RA - Statement - 18.04.24.pdf');
  return s;
}

module.exports = { FF, POLICY_LINES, CHANGE_LINES, CHANGE_PRINTED, FNA_LINES, build };
