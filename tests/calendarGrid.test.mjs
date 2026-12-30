import assert from 'node:assert/strict';
import test from 'node:test';
import {
    buildMonthGrid, buildYearRange, isDayAllowed, isMonthAllowed,
    isSameDay, parseDayString, toDayString, withDay,
} from '../src/utils/calendarGrid.ts';

test('la griglia del mese bisestile contiene sempre sei settimane da lunedì', () => {
    const days = buildMonthGrid(2024, 1);
    assert.equal(days.length, 42);
    assert.equal(days[0].date.getDay(), 1);
    assert.equal(toDayString(days[0].date), '2024-01-29');
    assert.equal(days.filter(day => day.isCurrentMonth).length, 29);
    assert.equal(toDayString(days.at(-1).date), '2024-03-10');
});

test('i limiti di data sono inclusivi e ignorano l’ora', () => {
    const min = new Date(2026, 2, 10, 18);
    const max = new Date(2026, 2, 20, 8);
    assert.equal(isDayAllowed(new Date(2026, 2, 10, 7), min, max), true);
    assert.equal(isDayAllowed(new Date(2026, 2, 20, 21), min, max), true);
    assert.equal(isDayAllowed(new Date(2026, 2, 9), min, max), false);
    assert.equal(isDayAllowed(new Date(2026, 2, 21), min, max), false);
    assert.equal(isMonthAllowed(2026, 2, min, max), true);
    assert.equal(isMonthAllowed(2026, 1, min, max), false);
    assert.equal(isMonthAllowed(2026, 3, min, max), false);
});

test('conversioni di data mantengono il giorno locale e l’ora scelta', () => {
    const day = parseDayString('2026-03-29');
    assert.equal(toDayString(day), '2026-03-29');
    assert.equal(day.getHours(), 12);
    const chosen = withDay(day, new Date(2020, 0, 1, 16, 45));
    assert.equal(toDayString(chosen), '2026-03-29');
    assert.equal(chosen.getHours(), 16);
    assert.equal(chosen.getMinutes(), 45);
    assert.equal(isSameDay(day, chosen), true);
    assert.equal(parseDayString('invalid'), null);
});

test('intervallo annuale include entrambi gli estremi', () => {
    assert.deepEqual(buildYearRange(new Date(2024, 5, 1), new Date(2026, 1, 1)), [2024, 2025, 2026]);
});
