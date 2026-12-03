import { readFileSync } from 'node:fs';
import { decodePositions, normalizeYb } from '../src/yb.ts';

const read = name => readFileSync(new URL('./fixtures/' + name, import.meta.url));
const bytes = read('positions.bin');
export const binary = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength);
export const setup = JSON.parse(read('setup.json'));
export const expected = JSON.parse(read('expected.json'));
export const raceFixture = () => normalizeYb(setup, decodePositions(binary));

// Selected fields from the December 3 leaderboard. GPS regression fixtures are older.
export const standings = { tags: [
    { id: 84200, teams: [
        { id: 6, status: 'RACING', rankR: 1, dtf: 26924471, dmg: 23651727, d24: 289555, vmgR: 11.9637689013 },
        { id: 1, status: 'RACING', rankR: 8, dtf: 32570617 },
        { id: 2, status: 'RETIRED', rankR: 12, dtf: 43412277 },
    ] },
    { id: 84554, teams: [{ id: 940, status: 'RACING', rankR: 1, dtf: 0 }] },
] };
