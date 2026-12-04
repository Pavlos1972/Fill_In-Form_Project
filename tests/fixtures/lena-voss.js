'use strict';
/* Studio 3.8 (Paul, 04/12/2026, spec 20.16): an INVENTED client shaped like the real client's FULL folder (no real name, employer, number or amount).
   Lena Voss works for Corvane Logistics now; she used to work for Brennan Mills. Her folder holds:
   - an OLD employer's COMBINED statement (group risk + a fund) filed inside her BrightRock policy folder's Policy Schedules/2023;
   - the current employer's Group Risk Benefits analysis (2026), its pension fund booklet and the administrator's fund statement;
   - three servicing quotes on her BrightRock policy, each with its change moment pay-out guide;
   - two classic overviews: 2025 (its only quote block is for ANOTHER CP number) and 2026, prepared for this review, holding the death-related income portion for the SAME CP numbers;
   - a Fact Find whose debt is named differently from the quote ("House - Elmwood (Primary)" against the quote's "House - Ridgeway") with the same balance and term.
   Every figure here is invented. */
const POLICY = '700700001';
const CP = { shortfall: '130000001', reduced: '130000002', increase: '130000003', fna: '130000009', other: '130000777' };
const FF = {
  app: 'wr-fact-find', schema: '6.2.1',
  f: {
    fname: { v: 'Lena' }, sname: { v: 'Voss' }, dob: { v: '14/05/1986' }, net: { v: 'R 52 000.00' }, gross: { v: 'R 74 000.00' }, date: { v: '01/12/2026' }, ip_age: { v: '65' },
    employer: { v: 'Brennan Mills' },          // the Fact Find still names the OLD employer: the newest Group Risk Benefits analysis decides who the current employer is
    has_risk: { v: 'Yes' }, has_group: { v: 'Yes' }, has_pp: { v: 'Yes' }, has_debts: { v: 'Yes' }
  },
  l: {
    risk: [{ d: { prov: 'BrightRock', spend: 'R 2 300.00', broker: 'Paul K' } }],
    grp: [{ d: { prov: 'Brennan Mills', spend: '', broker: '' } }],
    ret_pp: [{ d: { type: 'Pension fund', prov: 'Corvane Pension Fund', val: 'R 210 000.00', contrib: 'R 3 100.00', broker: '' } }],
    debts: [{ d: { type: 'Home loan', prov: 'Absa', desc: 'House - Elmwood (Primary)', bal: 'R 1 250 000.00', inst: 'R 12 400.00', term: '240 months', payer: 'Client' } }],
    kids: []
  }
};
const FILE = 'Fact Find (Audio to Text) - 01.12.26 - (Lena Voss).json';
const DIR = { pol: 'Voss, Lena \\ BR Personal Covers - ' + POLICY, sched23: 'Voss, Lena \\ BR Personal Covers - ' + POLICY + ' \\ Policy Schedules \\ 2023', sched: 'Voss, Lena \\ 6. Policy Schedules', quotes: 'Voss, Lena \\ BR Personal Covers - ' + POLICY + ' \\ Comparative Quotes \\ 2026 - Review', ov: 'Voss, Lena \\ 1. Overview' };
const FILES = [
  { name: 'Brennan Mills Benefit Statement - 31.03.23.pdf', dir: DIR.sched23 },
  { name: 'Group Risk Benefits Corvane Logistics - 15.10.26.pdf', dir: DIR.sched },
  { name: 'Corvane Pension Fund - member booklet 2026.pdf', dir: DIR.sched },
  { name: 'Alex Forbes Statement - 30.09.26 (L Voss).pdf', dir: DIR.sched },
  { name: 'BR Serv Shortfall - ' + CP.shortfall + ' - R2900.00 - 20.11.26 - (L Voss).pdf', dir: DIR.quotes },
  { name: 'BR CMPO - ' + CP.shortfall + ' - (L Voss).pdf', dir: DIR.quotes },
  { name: 'BR Serv Reduced - ' + CP.reduced + ' - R2100.00 - 20.11.26 - (L Voss).pdf', dir: DIR.quotes },
  { name: 'BR CMPO - ' + CP.reduced + ' - (L Voss).pdf', dir: DIR.quotes },
  { name: 'BR Serv Increase - ' + CP.increase + ' - R2600.00 - 20.11.26 - (L Voss).pdf', dir: DIR.quotes },
  { name: 'BR CMPO - ' + CP.increase + ' - (L Voss).pdf', dir: DIR.quotes },
  { name: 'WR Overview - 20.11.25 - (Voss, Lena).pdf', dir: DIR.ov + ' \\ 2025' },
  { name: 'WR Overview - 04.12.26 - (Voss, Lena).pdf', dir: DIR.ov + ' \\ 2026' }
];
/* What the readings return (as the page's reading would). */
const OLD_COMBINED = { provider: 'Brennan Mills Retirement Fund', employerName: 'Brennan Mills', statementDate: '31/03/2023', life: { amount: 900000, endAge: '65' }, lsd: { amount: 450000, endAge: '65' }, ip: { amount: 18000, endAge: '65' }, value: 95000, contribWords: 'EE 5.00% ER 7.00%' };
const ANALYSIS = { provider: 'Alexander Forbes', employerName: 'Corvane Logistics', statementDate: '15/10/2026', life: { amount: 2100000, endAge: '65' }, sev: { amount: 0 }, lsd: { amount: 1400000, endAge: '65' }, ip: { amount: 38000, endAge: '65' }, ipWaiting: '3 months', funeral: { amount: 30000, endAge: '65' } };
const BOOKLET = { provider: 'Corvane Pension Fund', employerName: 'Corvane Logistics', statementDate: '30/09/2026', value: 214000, life: { amount: 1200000, multiple: 3 }, contribWords: 'EE 7.50% ER 9.00%' };
const COMBINED_NOW = { provider: 'Corvane Pension Fund', fundName: 'Corvane Pension Fund', employerName: 'Corvane Logistics', statementDate: '30/09/2026', life: { amount: 2100000, endAge: '65' }, lsd: { amount: 1400000, endAge: '65' }, ip: { amount: 38000, endAge: '65' }, value: 214000, contribWords: 'EE 7.50% ER 9.00%' };
const OVERVIEW_2025 = { date: '20/11/2025', blocks: [{ kind: 'policy', number: POLICY, debts: [] }, { kind: 'quote', number: CP.other, policyNo: POLICY, deathIncomePortion: 21016, debts: [{ name: 'House - Ridgeway', instalment: 9900, bank: 'Nedbank' }] }] };
const OVERVIEW_2026 = { date: '04/12/2026', blocks: [{ kind: 'policy', number: POLICY, debts: [] }, { kind: 'quote', number: CP.shortfall, policyNo: POLICY, deathIncomePortion: 30000, debts: [] }, { kind: 'quote', number: CP.reduced, policyNo: POLICY, deathIncomePortion: 26000, debts: [] }, { kind: 'quote', number: CP.increase, policyNo: POLICY, deathIncomePortion: 30000, debts: [] }] };
const line = (type, o) => Object.assign({ type: type, label: '', term: '', life: { lump: null, monthly: null }, sev: { lump: null }, lsd: { lump: null, monthly: null }, ip: { monthly: null }, waiting: '', abi: 3 }, o);
function quoteLines() {
  return [
    line('household', { label: 'Household needs', term: 'To age 65', life: { lump: 900000, monthly: 6500 }, lsd: { lump: 900000, monthly: 6500 }, ip: { monthly: 30000 }, waiting: '3 months' }),
    line('debt', { label: 'Debt', debt: 'House - Ridgeway', term: '240 months', life: { lump: 1250000, monthly: 12400 }, lsd: { lump: 1250000, monthly: 12400 }, ip: { monthly: 12400 }, abi: 0 }),
    line('death', { label: 'Death-related needs', term: 'Whole of life', life: { lump: 2500000, monthly: 0 }, lsd: 'N/A', ip: 'N/A' }),
    line('dread', { label: 'Additional expense needs (dread)', sev: { lump: 500000 }, life: 'N/A', lsd: 'N/A', ip: 'N/A', waiting: 'N/A' })
  ];
}
const clone = x => JSON.parse(JSON.stringify(x));
/* Lena's overview as the page holds it after the quotes are read (her BrightRock policy and three servicing quotes, each on the policy), with no old figure filled yet. */
function build(OV, ff) {
  const { store, docs } = OV, s = store.blank();
  s.header.overviewDate = '04/12/2026'; s.header.meetingDate = '01/12/2026';
  store.fillFromFactFind(s, JSON.stringify(ff || FF), FILE);
  s.header.overviewDate = '04/12/2026'; s.header.meetingDate = '01/12/2026';
  const pol = s.blocks.policies.items[0];
  docs.applyPolicy(s, pol, { insurer: 'BrightRock', product: 'Personal Cover', policyNo: POLICY, doc: '01/02/2021', premium: 2300, aci: 10, baseIncrease: 3, rates: 'Non-smoker rates', lines: clone(quoteLines()) }, 'BR Personal Covers - ' + POLICY + ' - Policy Schedule.pdf');
  [['svshortfall', CP.shortfall, 2900], ['svreduced', CP.reduced, 2100], ['svincrease', CP.increase, 2600]].forEach(function (x) {
    const q = store.addQuote(s, x[0]); q.insurer = 'BrightRock'; q.number = x[1]; q.premium = x[2]; q.date = '20/11/2026'; q.rates = 'Non-smoker rates'; q.onPolicy = { id: pol.id, insurer: 'BrightRock', number: POLICY }; q.lines = clone(quoteLines()).map(function (l) { return store.newLine(l.type, l); });
  });
  return s;
}
module.exports = { FF, FILE, FILES, POLICY, CP, OLD_COMBINED, ANALYSIS, BOOKLET, COMBINED_NOW, OVERVIEW_2025, OVERVIEW_2026, quoteLines, build };
