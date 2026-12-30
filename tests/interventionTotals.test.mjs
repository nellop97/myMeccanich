import assert from 'node:assert/strict';
import test from 'node:test';
import { calculateInterventionTotals, getPartTotal, parseAmount } from '../src/utils/interventionTotals.ts';

test('arrotonda la riga ricambio al centesimo anche con quantità frazionarie', () => {
    assert.equal(getPartTotal({ name: 'Olio', quantity: 0.5, unitPrice: 12.01 }), 6.01);
});

test('calcola parti, manodopera, IVA e totale senza accumulare errori decimali', () => {
    const parts = [
        { name: 'Ricambio A', quantity: 2, unitPrice: 0.10 },
        { name: 'Ricambio B', quantity: 3, unitPrice: 0.20 },
    ];
    assert.deepEqual(calculateInterventionTotals(parts, 10.10), {
        partsCost: 0.80,
        laborCost: 10.10,
        subtotal: 10.90,
        vatAmount: 2.40,
        total: 13.30,
    });
});

test('calcola un intervento senza ricambi', () => {
    assert.deepEqual(calculateInterventionTotals([], 100), {
        partsCost: 0,
        laborCost: 100,
        subtotal: 100,
        vatAmount: 22,
        total: 122,
    });
});

test('accetta importi decimali italiani e rifiuta input non validi', () => {
    assert.equal(parseAmount(' 12,50 '), 12.5);
    assert.equal(parseAmount('12.50'), 12.5);
    assert.equal(parseAmount('0'), 0);
    for (const invalid of ['', ' ', '-1', 'Infinity', 'abc']) {
        assert.equal(parseAmount(invalid), null);
    }
});
