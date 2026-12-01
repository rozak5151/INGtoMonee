export function validateImportFile(bank, file) {
  if (!file) throw new Error("Nie wybrano pliku.");

  const name = (file.name || "").toLowerCase();
  const type = (file.type || "").toLowerCase();

  if (bank === "ing") {
    const isCsv = name.endsWith(".csv")
      || type === "text/csv"
      || type === "text/plain"
      || type === "application/csv";

    if (!isCsv) throw new Error("ING oczekuje pliku CSV.");
    return;
  }

  if (bank === "velo") {
    const isPdf = name.endsWith(".pdf") || type === "application/pdf";

    if (!isPdf) throw new Error("Velo oczekuje pliku PDF.");
    return;
  }

  throw new Error("Nieobsługiwany bank.");
}
