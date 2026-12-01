export interface WorkerAccount {
  readonly workerId: string;
  readonly dni: string;
  readonly fullName: string;
  readonly status: 'ACTIVE' | 'SUSPENDED';
  readonly isLocked: boolean;
  readonly lockedUntil: Date | null;
}

export function validWorkerPin(pin: string): boolean {
  if (!/^\d{4}$/.test(pin) || /^(\d)\1{3}$/.test(pin)) return false;
  const digits = [...pin].map(Number);
  return ![1, -1].some((step) => digits.every((digit, index) => index === 0 || digit === digits[index - 1]! + step));
}
