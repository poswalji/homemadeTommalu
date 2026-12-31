export function toPaise(value: string | number | undefined): number {
  const input = String(value);
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(input)) return 0;
  const [whole, fraction = ""] = input.split(".");
  return Number(whole) * 100 + Number(fraction.padEnd(2, "0"));
}

export function partialAmount(input: string, totalPaise: number): number {
  const amount = toPaise(input);
  return amount > 0 && amount < totalPaise ? amount : 0;
}

export function money(paise: number): string {
  return "₹" + (paise / 100).toFixed(paise % 100 ? 2 : 0);
}
