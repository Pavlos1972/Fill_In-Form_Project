/* Invented client "Tess Tablet" (no real client data): the fixture of the Studio 3.10.12 golden proposal of the BrightRock standard table
   (docs/golden-proposal-3.10.12/render.js) and of tests/browser/t-overview-studio31012c.js.
   Golden audit A (WR Skills Fixes 2): the FNA must balance, so in every set of lines life cover, lump sum disability and the income
   protector protect the same income per month (29,500): household 9,400 + child 5,000 + debt 12,000 + death 3,100 = 29,500 (life);
   12,500 + 5,000 + 12,000 = 29,500 (LSD); 17,500 + 12,000 = 29,500 (IP). */
const FF = { app: 'wr-fact-find', schema: '5.4', f: { fname: { v: 'Tess' }, sname: { v: 'Tablet' }, net: { v: 'R 40 000.00' }, ip_age: { v: '65' }, fna_req: { v: 'Request a quote' }, bf_sf_req: { v: 'Request a quote' }, date: { v: '05/12/2026' } },
  l: { kids: [{ d: { name: 'Anna Marie', sname: 'Tablet', cost: 'R 5 000.00' } }], debts: [{ d: { type: 'Home loan', prov: 'Test Bank', desc: 'Home loan', inst: 'R 12 000.00', bal: 'R 1 200 000.00', term: '180' } }],
    risk: [{ d: { prov: 'BrightRock', spend: 'R 1 900.00', broker: 'Paul K' } }], grp: [], ret_ra: [], ret_pp: [], inv: [] } };
const lines = (k) => [
  { type: 'household', life: { lump: 1250000 * k, monthly: 9400 }, lsd: { lump: 900000 * k, monthly: 12500 }, ip: { monthly: 17500 }, waiting: '3 months', abi: 5 },
  { type: 'child', name: 'Anna', sname: 'Tablet', life: { lump: 500000 * k, monthly: 5000 }, lsd: { lump: 450000 * k, monthly: 5000 }, abi: 5 },
  { type: 'debt', debt: 'Home loan', bank: 'Test Bank', life: { lump: 1200000, monthly: 12000 }, lsd: { lump: 1200000, monthly: 12000 }, ip: { monthly: 12000 }, waiting: '1 month', abi: 0 },
  { type: 'death', life: { lump: 600000, monthly: 3100 }, abi: 3 }, { type: 'dread', sev: { lump: 500000 }, abi: 3 }];
/* runs in the page: builds the state and shows it */
function build([ff, A, B, C, D2]) {
  const S = OV.store, D = OV.docs, st = S.blank(); S.fillFromFactFind(st, JSON.stringify(ff), 'ff.json'); st.header.overviewDate = '05/12/2026'; st.header.meetingDate = '05/12/2026';
  D.applyPolicy(st, st.blocks.policies.items[0], { insurer: 'BrightRock', product: 'Change Life Cover', policyNo: '400000001', date: '01/03/2026', premium: 1900, aci: 10, abi: 5, lines: A }, 'BR PS - 400000001.pdf');
  D.applyQuote(st, 'fna', { insurer: 'BrightRock', number: '100000011', date: '05/12/2026', aci: 10, premium: 2900, lines: B }, 'BR FNA - 100000011 - R2900.00 - 05.12.26 - (T Tablet).pdf');
  D.applyQuote(st, 'svShortfall', { insurer: 'BrightRock', number: '100000012', policyNo: '400000001', date: '05/12/2026', aci: 10, premium: 2400, lines: C }, 'BR Serv Shortfall - 100000012 - R2400.00 - 05.12.26 - (T Tablet).pdf');
  D.applyQuote(st, 'shortfallQuote', { insurer: 'BrightRock', number: '100000013', date: '05/12/2026', aci: 10, premium: 1100, lines: D2 }, 'BR Shortfall - 100000013 - R1100.00 - 05.12.26 - (T Tablet).pdf');
  const pol = st.blocks.policies.items[0], sq = st.blocks.svShortfall.quotes[0]; sq.onPolicy = { id: pol.id, insurer: 'BrightRock', number: '400000001' }; sq.reason = 'Cover raised to the FNA';
  OV.app.setState(st);
}
const args = () => [FF, lines(1), lines(1.2), lines(0.3), lines(0.4)];
module.exports = { FF, lines, build, args };
