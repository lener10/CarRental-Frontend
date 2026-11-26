export function sanitizePhoneNumber(value) {
  const filtered = value.replace(/[^0-9+().\s-]/g, "");
  const startsWithPlus = filtered.startsWith("+");
  const digitsAndFormatting = filtered.replace(/\+/g, "");
  return startsWithPlus
    ? `+${digitsAndFormatting.slice(0, 39)}`
    : digitsAndFormatting.slice(0, 40);
}
