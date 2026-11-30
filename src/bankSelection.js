export const BANK_STORAGE_KEY = "ing-to-monee-bank";

export const supportedBanks = ["ing", "velo"];

export function loadSelectedBank(storage) {
  const savedBank = storage.getItem(BANK_STORAGE_KEY);
  return supportedBanks.includes(savedBank) ? savedBank : "ing";
}

export function saveSelectedBank(storage, bank) {
  if (!supportedBanks.includes(bank)) {
    throw new Error(`Nieobsługiwany bank: ${bank}`);
  }

  storage.setItem(BANK_STORAGE_KEY, bank);
}
