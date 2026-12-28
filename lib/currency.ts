export type Currency = "INR" | "USD";

const INR_PER_USD = 142500 / 18450;

export function getBrowserDefaultCurrency(): Currency {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;

  return timeZone === "Asia/Kolkata" || timeZone === "Asia/Calcutta"
    ? "INR"
    : "USD";
}

export function formatLandingCurrency(
  amount: number,
  currency: Currency,
  amountCurrency: Currency = "USD",
): string {
  const convertedAmount =
    amountCurrency === currency
      ? amount
      : currency === "INR"
        ? amount * INR_PER_USD
        : amount / INR_PER_USD;

  return new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(convertedAmount);
}
