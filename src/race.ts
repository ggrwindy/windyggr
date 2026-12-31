export interface Position {
    timestamp: string;
    latitude: number;
    longitude: number;
    altitude_m?: number;
}

export interface Boat {
    tracker_id: string;
    name: string;
    boat_name: string | null;
    status: string;
    color?: string;
    classes: string[];
    latest_position: Position | null;
    track: Position[];
    standing?: Standing;
}

export interface Standing {
    className: string;
    rank: number;
    remainingNm?: number;
    sailedNm?: number;
    dayRunNm?: number;
    recentVmgKn?: number;
}

const decimal = new Intl.NumberFormat('en', { maximumFractionDigits: 1, minimumFractionDigits: 1 });
export function standingLines(s: Standing): string[] {
    const lines = [`#${s.rank} · ${s.className}`];
    if (s.remainingNm !== undefined) lines.push(`${decimal.format(s.remainingNm)} nm to finish`);
    if (s.sailedNm !== undefined) lines.push(`${decimal.format(s.sailedNm)} nm sailed`);
    if (s.dayRunNm !== undefined) lines.push(`${decimal.format(s.dayRunNm)} nm in the last 24h`);
    if (s.recentVmgKn !== undefined) lines.push(`${decimal.format(s.recentVmgKn)} kn recent VMG toward finish`);
    return lines;
}

export interface Race {
    schema_version: number;
    race: string;
    fetched_at: string;
    competitors: Boat[];
    reference_boats: Boat[];
    standingsUnavailable?: boolean;
}

export function validateRace(value: unknown): Race {
    const data = value as Race;
    const validPoint = (p: Position) => p && Number.isFinite(p.latitude) && Math.abs(p.latitude) <= 90 &&
        Number.isFinite(p.longitude) && Math.abs(p.longitude) <= 180 && Number.isFinite(Date.parse(p.timestamp));
    if (!data || data.schema_version !== 1 || data.race !== 'ggr2026' ||
        !Number.isFinite(Date.parse(data.fetched_at)) || !Array.isArray(data.competitors) ||
        !Array.isArray(data.reference_boats) || !data.competitors.length) {
        throw new Error('Invalid GGR 2026 race data.');
    }
    const ids = new Set<string>();
    for (const boat of [...data.competitors, ...data.reference_boats]) {
        if (!boat || typeof boat.tracker_id !== 'string' || ids.has(boat.tracker_id) ||
            typeof boat.name !== 'string' || !Array.isArray(boat.track) ||
            !boat.track.every(validPoint) || (boat.latest_position !== null && !validPoint(boat.latest_position))) {
            throw new Error('Invalid competitor or track in race data.');
        }
        ids.add(boat.tracker_id);
    }
    return data;
}

export function colorFor(boat: Boat): string {
    if (boat.color && /^#[0-9a-f]{6}$/i.test(boat.color)) return boat.color;
    let hash = 0;
    for (const char of boat.tracker_id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
    return `hsl(${hash * 137.508 % 360}, 80%, 60%)`;
}

export function ageLabel(timestamp: string, now = Date.now()): string {
    const hours = Math.max(0, (now - Date.parse(timestamp)) / 3600000);
    if (hours < 1) return `${Math.floor(hours * 60)}m ago`;
    if (hours < 48) return `${Math.floor(hours)}h ${Math.floor(hours % 1 * 60)}m ago`;
    return `${Math.floor(hours / 24)}d ago`;
}

export function utcLabel(timestamp: string): string {
    return new Date(timestamp).toISOString().replace('T', ' ').slice(0, 19) + ' UTC';
}

export function escapeHtml(text: string): string {
    return text.replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;',
        '"': '&quot;', "'": '&#39;' })[char]!);
}

export function navigation(boat: Boat): { bearing: number; speed: number; hours: number } | null {
    const end = boat.latest_position;
    if (!end) return null;
    let start: Position | undefined;
    for (let i = boat.track.length - 1; i >= 0; i--) {
        if (boat.track[i].timestamp < end.timestamp) { start = boat.track[i]; break; }
    }
    if (!start) return null;
    const radians = (degrees: number) => degrees * Math.PI / 180;
    const lat1 = radians(start.latitude), lat2 = radians(end.latitude);
    const dLat = lat2 - lat1, dLon = radians(end.longitude - start.longitude);
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
    const distanceNM = 3440.065 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(Math.max(0, 1 - a)));
    const hours = (Date.parse(end.timestamp) - Date.parse(start.timestamp)) / 3600000;
    const bearing = (Math.atan2(Math.sin(dLon) * Math.cos(lat2),
        Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLon)) * 180 / Math.PI + 360) % 360;
    return { bearing, speed: distanceNM / hours, hours };
}

/** Continue the last measured leg to the selected forecast time. */
export function projectedFix(boat: Boat, time: number, motion: ReturnType<typeof navigation>): Position | null {
    const fix = boat.latest_position;
    if (!fix || boat.status !== 'RACING' || !motion || motion.speed <= 0 || motion.hours > 8) return null;
    const hours = (time - Date.parse(fix.timestamp)) / 3600000;
    if (!Number.isFinite(hours) || hours <= 0) return null;

    const rad = Math.PI / 180;
    const arc = motion.speed * hours / 3440.065;
    const heading = motion.bearing * rad;
    const lat = fix.latitude * rad;
    // A rhumb line keeps the measured compass course constant across the forecast.
    const deltaLat = arc * Math.cos(heading);
    const targetLat = lat + deltaLat;
    if (Math.abs(targetLat) >= Math.PI / 2 || Math.abs(lat) >= Math.PI / 2) return null;
    const deltaMercator = Math.asinh(Math.tan(targetLat)) - Math.asinh(Math.tan(lat));
    const scale = Math.abs(deltaMercator) > 1e-12 ? deltaLat / deltaMercator : Math.cos(lat);
    const deltaLon = arc * Math.sin(heading) / scale;
    const longitude = fix.longitude + deltaLon / rad;
    return { timestamp: new Date(time).toISOString(), latitude: targetLat / rad,
        longitude: ((longitude + 180) % 360 + 360) % 360 - 180 };
}

export function longitudeNear(longitude: number, center: number): number {
    return longitude + 360 * Math.round((center - longitude) / 360);
}

/** Cut the longitude circle in the largest empty gap, then use the closest world copy. */
export function fleetBounds(positions: Position[], center: number): [number, number][] {
    if (!positions.length) return [];
    const sorted = positions.map(p => p.longitude).sort((a, b) => a - b);
    let west = sorted[0];
    let east = sorted[sorted.length - 1];
    let largestGap = west + 360 - east;
    for (let i = 1; i < sorted.length; i++) {
        const gap = sorted[i] - sorted[i - 1];
        if (gap > largestGap) {
            largestGap = gap;
            west = sorted[i];
            east = sorted[i - 1] + 360;
        }
    }
    const offset = 360 * Math.round((center - (west + east) / 2) / 360);
    return positions.map(p => [p.latitude, p.longitude + (p.longitude < west ? 360 : 0) + offset]);
}

export function splitTrack(points: Position[]): [number, number][][] {
    if (!points.length) return [];
    const segments: [number, number][][] = [[[points[0].latitude, points[0].longitude]]];
    for (const point of points.slice(1)) {
        const end: [number, number] = [point.latitude, point.longitude];
        const segment = segments[segments.length - 1];
        const start = segment[segment.length - 1];
        const difference = end[1] - start[1];
        if (Math.abs(difference) > 180) {
            const adjusted = end[1] - (difference > 180 ? 360 : -360);
            const boundary = difference > 180 ? -180 : 180;
            const fraction = adjusted === start[1] ? 1 : (boundary - start[1]) / (adjusted - start[1]);
            const latitude = start[0] + fraction * (end[0] - start[0]);
            segment.push([latitude, boundary]);
            segments.push([[latitude, -boundary], end]);
        } else segment.push(end);
    }
    return segments.filter(segment => segment.length >= 2);
}
