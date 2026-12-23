export type Currency = "INR" | "USD";

const landingCurrencyChangeEvent = "cofounder:landing-currency-change";
let landingCurrency: Currency | null = null;

export function getBrowserDefaultCurrency(): Currency {
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const locales =
    navigator.languages.length > 0 ? navigator.languages : [navigator.language];
  const isIndianLocale = locales.some((locale) =>
    /(?:^|[-_])IN(?:$|[-_])/i.test(locale),
  );

  return timeZone === "Asia/Kolkata" ||
    timeZone === "Asia/Calcutta" ||
    isIndianLocale
    ? "INR"
    : "USD";
}

export function getLandingCurrency(): Currency {
  return landingCurrency ?? getBrowserDefaultCurrency();
}

export function setLandingCurrency(currency: Currency): void {
  landingCurrency = currency;
  if (typeof window !== "undefined") {
    window.dispatchEvent(new Event(landingCurrencyChangeEvent));
  }
}

export function subscribeToLandingCurrency(onChange: () => void): () => void {
  window.addEventListener(landingCurrencyChangeEvent, onChange);
  return () => window.removeEventListener(landingCurrencyChangeEvent, onChange);
}
