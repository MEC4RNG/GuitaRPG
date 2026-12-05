let current: { owner: symbol; pause: () => void } | undefined;

export function claimMusicalPlayback(owner: symbol, pause: () => void): void {
  const previous = current;
  current = { owner, pause };
  if (previous && previous.owner !== owner) previous.pause();
}

export function releaseMusicalPlayback(owner: symbol): void {
  if (current?.owner === owner) current = undefined;
}

export function stopMusicalPlayback(): void {
  const previous = current;
  current = undefined;
  previous?.pause();
}

export function ownsMusicalPlayback(owner: symbol): boolean {
  return current?.owner === owner;
}
