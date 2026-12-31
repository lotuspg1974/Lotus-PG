import { ledger, paidOf, balanceOf } from './storage'

// One row per resident for the month: rent plus any electricity share.
export function accounts(state, month) {
  return ledger(state, month).map(({ tenant, entry }) => {
    const share = state.bills.filter((b) => b.month === month).flatMap((b) => b.shares).filter((x) => x.tenantId === tenant.id)
    const items = [{ label: 'Room rent', ...entry }, ...share.map((x) => ({ label: 'Electricity', ...x }))]
      .map((i) => ({ label: i.label, amount: i.amount, paid: paidOf(i), balance: balanceOf(i), payments: i.payments }))
    return {
      tenant, items,
      room: state.rooms.find((r) => r.id === tenant.roomId)?.number ?? 'removed',
      due: items.reduce((s, i) => s + i.balance, 0),
      paid: items.reduce((s, i) => s + i.paid, 0),
    }
  })
}
