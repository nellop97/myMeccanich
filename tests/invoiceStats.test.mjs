import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateInvoiceStats } from '../src/utils/invoiceStats.ts';

test('conta le fatture clienti in sospeso e solo quelle effettivamente scadute', () => {
    const invoices = [
        { type: 'customer', status: 'draft', dueDate: '2026-03-01' },
        { type: 'customer', status: 'sent', dueDate: '2026-03-01' },
        { status: 'overdue' },
        { status: 'sent', dueDate: '2026-03-15' },
        { type: 'supplier', status: 'sent', dueDate: '2026-03-01' },
        { status: 'cancelled' },
    ];
    assert.deepEqual(calculateInvoiceStats(invoices, new Date(2026, 2, 15, 12)), {
        pending: 4, overdue: 2, revenue: 0, growth: 0,
    });
});

test('usa la data di incasso, esclude fatture passive e confronta il mese precedente', () => {
    const invoices = [
        { type: 'customer', status: 'paid', totalAmount: 150, issueDate: '2026-02-20T12:00:00', paidDate: '2026-03-15T12:00:00' },
        { type: 'customer', status: 'paid', totalAmount: 100, issueDate: '2026-02-10T12:00:00' },
        { type: 'supplier', status: 'paid', totalAmount: 999, paidDate: '2026-03-15T12:00:00' },
        { type: 'credit_note', status: 'paid', totalAmount: 50, paidDate: '2026-03-15T12:00:00' },
    ];
    assert.deepEqual(calculateInvoiceStats(invoices, new Date(2026, 2, 20, 12)), {
        pending: 0, overdue: 0, revenue: 150, growth: 50,
    });
});

test('il mese precedente a gennaio appartiene all’anno precedente', () => {
    const invoices = [
        { status: 'paid', totalAmount: 50, paidDate: '2025-12-15T12:00:00' },
        { status: 'paid', totalAmount: 100, paidDate: '2026-01-15T12:00:00' },
    ];
    assert.equal(calculateInvoiceStats(invoices, new Date(2026, 0, 20, 12)).growth, 100);
});
