/** Turns whatever was typed or pasted into the 10-digit mobile number: spaces, dashes, +91 and a leading 0 are fine. */
export function toMobile(input: string): string {
  let digits = input.replace(/\D/g, "");
  // Only strip a prefix at its full length: a 10-digit number can itself start with 91.
  if (digits.length === 12 && digits.startsWith("91")) digits = digits.slice(2);
  else if (digits.length === 11 && digits.startsWith("0")) digits = digits.slice(1);
  return digits.slice(0, 10);
}
