const IDENTIFIER = /\b[A-Z]{1,6}-?\d+\b/g; // P004, ST03, ORD-1004
const NUMBER = /\d[\d,]*(?:\.\d+)?/g;

const numbersIn = (text: string) =>
  (text.replace(IDENTIFIER, " ").match(NUMBER) ?? []).map((n) => Number(n.replace(/,/g, "")));

/** Numbers in an agent's text that appear nowhere in the data it was given. Rounded values are allowed. */
export function unsupportedNumbers(answer: unknown, evidence: string): number[] {
  const known = new Set<number>();
  for (const value of numbersIn(evidence)) {
    known.add(value).add(Math.round(value)).add(Number(value.toFixed(1)));
  }
  const texts: string[] = [];
  const collect = (value: unknown) => {
    if (typeof value === "string") texts.push(value);
    else if (value && typeof value === "object") Object.values(value).forEach(collect);
  };
  collect(answer);
  return [...new Set(texts.flatMap(numbersIn).filter((n) => !known.has(n)))];
}
