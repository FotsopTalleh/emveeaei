// Cameroon mobile networks by number prefix (ART allocations). A few numbers have moved network
// (portability), so Fapshi is left to detect the network itself when charging; this is for messages.
const RANGES = [
  ['mtn', /^(65[0-4]|67\d|68[0-3])/],
  ['orange', /^(64\d|65[5-9]|68[6-9]|69\d)/],
  ['nexttel', /^(66\d|68[45])/],
  ['camtel', /^62\d/]
];
export const NETWORK = { mtn: 'MTN MoMo', orange: 'Orange Money', nexttel: 'Nexttel', camtel: 'Camtel' };
export const networkOf = local9 => RANGES.find(([, re]) => re.test(local9))?.[0] || null;
