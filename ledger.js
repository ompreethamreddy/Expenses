/* SplitLedger — pure ledger logic. All money is integer paise. */
(function (root) {
  'use strict';
  const ME = 'me';

  // Split `total` paise into parts proportional to `weights` (largest remainder, exact sum).
  function apportion(total, weights) {
    const sum = weights.reduce((a, b) => a + b, 0);
    if (sum <= 0) return weights.map(() => 0);
    const raw = weights.map(w => (total * w) / sum);
    const out = raw.map(Math.floor);
    let rem = total - out.reduce((a, b) => a + b, 0);
    const order = raw.map((r, i) => [r - Math.floor(r), i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]);
    for (let k = 0; rem > 0 && k < order.length; k++, rem--) out[order[k][1]]++;
    return out;
  }

  // participants: [{who, value}] ; method: equal|exact|percent|shares ; returns [{who, amount}] or null if invalid
  function computeShares(total, method, participants) {
    if (!participants.length || total <= 0) return null;
    let amounts;
    if (method === 'equal') amounts = apportion(total, participants.map(() => 1));
    else if (method === 'exact') {
      amounts = participants.map(p => Math.round(Number(p.value || 0)));
      if (amounts.some(a => a < 0) || amounts.reduce((a, b) => a + b, 0) !== total) return null;
    } else if (method === 'percent') {
      const pct = participants.map(p => Number(p.value || 0));
      if (pct.some(v => v < 0) || Math.abs(pct.reduce((a, b) => a + b, 0) - 100) > 0.001) return null;
      amounts = apportion(total, pct);
    } else if (method === 'shares') {
      const sh = participants.map(p => Number(p.value || 0));
      if (sh.some(v => v < 0) || sh.reduce((a, b) => a + b, 0) <= 0) return null;
      amounts = apportion(total, sh);
    } else return null;
    return participants.map((p, i) => ({ who: p.who, amount: amounts[i] }));
  }

  // Pairwise debts from one expense. Returns [{from, to, amount}] (from owes to).
  function expenseDebts(payers, shares) {
    const net = new Map();
    for (const p of payers) net.set(p.who, (net.get(p.who) || 0) + p.amount);
    for (const s of shares) net.set(s.who, (net.get(s.who) || 0) - s.amount);
    const creditors = [], debtors = [];
    for (const [who, n] of net) { if (n > 0) creditors.push([who, n]); else if (n < 0) debtors.push([who, -n]); }
    const out = [];
    if (!creditors.length) return out;
    for (const [d, owe] of debtors) {
      const parts = apportion(owe, creditors.map(c => c[1]));
      parts.forEach((amt, i) => { if (amt > 0) out.push({ from: d, to: creditors[i][0], amount: amt }); });
    }
    return out;
  }

  function txnDebts(t) {
    if (t.type === 'expense') return expenseDebts(t.payers, t.shares);
    if (t.type === 'settle') {
      // dir 'in': friend gives me money (repayment or borrowing) -> I owe friend more / friend owes me less
      // 'applied' = part of a pay-back that settles a debt recorded in the app; the rest settles an older debt and changes no balance
      const amt = t.applied ?? t.amount;
      if (amt <= 0) return [];
      return t.dir === 'in' ? [{ from: ME, to: t.friend, amount: amt }] : [{ from: t.friend, to: ME, amount: amt }];
    }
    return [];
  }

  // A single-source txn, or source 'both' with cashPart (paise) and the rest from bank
  function addSrc(d, t, sign) {
    if (t.source === 'both') { d.cash += sign * t.cashPart; d.bank += sign * (t.amount - t.cashPart); }
    else d[t.source] += sign * t.amount;
  }
  // Effect on my Cash/Bank
  function txnBalance(t) {
    const d = { cash: 0, bank: 0 };
    switch (t.type) {
      case 'opening': d.cash += t.cash || 0; d.bank += t.bank || 0; break;
      case 'income': case 'refund': addSrc(d, t, 1); break;
      case 'expense': for (const p of t.payers) if (p.who === ME) d[p.source] -= p.amount; break;
      case 'transfer': d[t.from] -= t.amount; d[t.to] += t.amount; break;
      case 'settle': addSrc(d, t, t.dir === 'in' ? 1 : -1); break;
    }
    return d;
  }

  function myShare(t) {
    if (t.type !== 'expense') return 0;
    const s = t.shares.find(x => x.who === ME);
    return s ? s.amount : 0;
  }
  function myPaid(t) {
    if (t.type !== 'expense') return 0;
    return t.payers.filter(p => p.who === ME).reduce((a, p) => a + p.amount, 0);
  }

  // Full recompute. Returns balances, pairwise net map, per-friend net vs me.
  function compute(txns) {
    const bal = { cash: 0, bank: 0 };
    const pair = new Map(); // key "a|b" (a<b): positive => a owes b
    const add = (from, to, amt) => {
      if (from === to || !amt) return;
      const [a, b, s] = from < to ? [from, to, 1] : [to, from, -1];
      const k = a + '|' + b;
      pair.set(k, (pair.get(k) || 0) + s * amt);
    };
    for (const t of txns) {
      const d = txnBalance(t); bal.cash += d.cash; bal.bank += d.bank;
      for (const x of txnDebts(t)) add(x.from, x.to, x.amount);
    }
    const friendNet = new Map(); // positive => friend owes me
    const others = [];
    for (const [k, v] of pair) {
      if (!v) continue;
      const [a, b] = k.split('|');
      if (a === ME) friendNet.set(b, (friendNet.get(b) || 0) - v);
      else if (b === ME) friendNet.set(a, (friendNet.get(a) || 0) + v);
      else others.push(v > 0 ? { from: a, to: b, amount: v } : { from: b, to: a, amount: -v });
    }
    let owedToMe = 0, iOwe = 0;
    for (const v of friendNet.values()) { if (v > 0) owedToMe += v; else iOwe -= v; }
    return { bal, friendNet, others, owedToMe, iOwe };
  }

  const api = { ME, apportion, computeShares, expenseDebts, txnDebts, txnBalance, myShare, myPaid, compute };
  if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.Ledger = api;
})(typeof self !== 'undefined' ? self : this);
