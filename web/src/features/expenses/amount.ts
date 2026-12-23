const invalidAmount = "Bitte einen positiven Betrag in Euro und Cent eingeben.";

export function parseAmount(amount: string): number {
  const match = /^(\d+)(?:,(\d{1,2}))?$/.exec(amount.trim());
  if (!match) throw new Error(invalidAmount);

  const cents =
    BigInt(match[1]) * 100n + BigInt((match[2] ?? "").padEnd(2, "0"));
  if (cents <= 0n) throw new Error(invalidAmount);
  if (cents > BigInt(Number.MAX_SAFE_INTEGER))
    throw new Error("Betrag ist zu groß.");
  return Number(cents);
}

export function averageCents(totalCents: bigint, count: number): bigint {
  const n = BigInt(count);
  return (2n * totalCents + n) / (2n * n);
}

export function formatAmount(amountCents: number | bigint): string {
  const cents = BigInt(amountCents);
  const euros = (cents / 100n).toLocaleString("de-DE");
  const fraction = (cents % 100n).toString().padStart(2, "0");
  return `${euros},${fraction} €`;
}
