'use strict';
/* Studio 3.7 (Paul, 04/12/2026): an INVENTED client shaped like the review client of the audit (every name, number and amount is made up; the real client's details stay out of the repository).
   Mira Dekker works for Hartwell Engineering; the Fact Find still names her OLD employer (Northwind Ltd) for group risk and has ONE provident fund row (R175,000). Her folder holds a fund booklet of the Hartwell Pension Fund
   (its value R560,000 and a death benefit), a "Group Risk Benefits Hartwell - 02.12.26" analysis (the actual risk figures), an Alex Forbes fund statement, a servicing shortfall and a servicing reduced quote the Fact Find did not ask
   for, a debt the spouse pays and one paid jointly, a Capital Legacy will number in an older overview, and this review's own overview made by the office today. */
const FF = {
  app: 'wr-fact-find', schema: '6.2',
  f: {
    fname: { v: 'Mira' }, sname: { v: 'Dekker' }, dob: { v: '02/07/1984' }, net: { v: 'R 61 000.00' }, gross: { v: 'R 88 000.00' }, date: { v: '01/12/2026' },
    has_risk: { v: 'Yes' }, has_group: { v: 'Yes' }, has_pp: { v: 'Yes' }, has_debts: { v: 'Yes' },
    will: { v: 'Yes' }, will_where: { v: 'Capital Legacy' },
    bf_fna_req: { v: 'Request a quote' }, bf_fna_type: { v: 'New Business' }
  },
  l: {
    kids: [],
    debts: [
      { d: { type: 'Home loan', prov: 'Absa', desc: 'House - Kloof Road', payer: 'Spouse', inst: '', sinst: 'R 14 200.00', bal: 'R 1 400 000.00', term: '210' } },
      { d: { type: 'Vehicle finance', prov: 'Wesbank', desc: 'Car', payer: 'Joint', inst: 'R 3 100.00', sinst: 'R 3 100.00', bal: 'R 260 000.00', term: '48' } }
    ],
    risk: [{ d: { prov: 'BrightRock', spend: 'R 2 100.00', broker: 'Paul K' } }],
    grp: [{ d: { prov: 'Northwind Ltd', spend: '', broker: 'Other broker' } }],
    ret_pp: [{ d: { type: 'Provident fund', prov: 'Hartwell', val: 'R 175 000.00', contrib: '', broker: 'Other broker' } }]
  }
};
const FILE = 'Fact Find (Audio to Text) - 01.12.26 - (Mira Dekker).json';
/* her BrightRock policy 700900001 (the schedule prints each need's annual benefit increase: 0% for each debt, 3% for death-related and additional expense needs) */
const POLICY_LINES = [
  { type: 'household', term: '65', life: { lump: null, monthly: null }, lsd: { lump: 6000000, monthly: 30000 }, ip: { monthly: 40000 }, waiting: '1 month', abi: 3 },
  { type: 'debt', debt: 'House - Kloof Road', bank: 'Absa', accelerated: true, term: '210', life: { lump: 1400000, monthly: null }, lsd: { lump: 1400000, monthly: null }, abi: 0 },
  { type: 'debt', debt: 'Car', bank: 'Wesbank', accelerated: true, term: '48', life: { lump: 260000, monthly: null }, lsd: { lump: 260000, monthly: null }, abi: 0 },
  { type: 'death', life: { lump: 2000000, monthly: 30000 }, abi: 3 },
  { type: 'dread', sev: { lump: 500000 }, abi: 3 }
];
/* the documents of her folder, as the readings would give them */
const BOOKLET = { name: 'Hartwell Pension Fund - member booklet 2026.pdf', data: { provider: 'Hartwell Pension Fund', statementDate: '30/09/2026', value: 560000, life: { amount: 1800000, multiple: 3 }, contribWords: 'EE 7.50% ER 10.00%' } };
const ANALYSIS = { name: 'Group Risk Benefits Hartwell - 02.12.26.pdf', data: { provider: 'Hartwell Engineering', statementDate: '02/12/2026', life: { amount: 2400000, endAge: '65' }, sev: { amount: 0 }, ip: { amount: 41000, endAge: '65' }, ipWaiting: '3 months', funeral: { amount: 30000 } } };
const FORBES = { name: 'Alex Forbes Statement - 30.09.26 (M Dekker).pdf', investment: { provider: 'Alexander Forbes', product: 'Hartwell Pension Fund', valueDate: '30/09/2026', gross: 562500, policyNo: '880011' } };
module.exports = { FF, FILE, POLICY_LINES, BOOKLET, ANALYSIS, FORBES };
