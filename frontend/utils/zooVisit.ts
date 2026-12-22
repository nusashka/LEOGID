export function getAnimalCode(id: number) {
  return `LEOGID:${id}`;
}

export function getAnimalIdFromCode(code: string): number | undefined {
  const match = /^LEOGID:([0-9]{1,15})$/i.exec(code.trim());
  if (!match) return;
  const id = Number(match[1]);
  return Number.isSafeInteger(id) && id > 0 ? id : undefined;
}

export function planStops(ids: number[], timeLimit: number, minutesPerStop: number) {
  if (minutesPerStop <= 0 || timeLimit < 0) return [];
  return ids.slice(0, Math.floor(timeLimit / minutesPerStop));
}
