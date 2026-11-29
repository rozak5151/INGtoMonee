function decodeBuf(buf) {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(buf);
  } catch (error) {
    return new TextDecoder("windows-1250").decode(buf);
  }
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i++) {
    const character = text[i];

    if (inQuotes) {
      if (character === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += character;
      }
    } else if (character === '"') {
      inQuotes = true;
    } else if (character === ';') {
      row.push(field);
      field = "";
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[i + 1] === "\n") {
        i++;
      }
      row.push(field);
      rows.push(row);
      row = [];
      field = "";
    } else {
      field += character;
    }
  }

  if (field !== "" || row.length) {
    row.push(field);
    rows.push(row);
  }

  return rows;
}

const clean = (value) => (value || "").replace(/\s+/g, " ").trim();

function convert(text) {
  const rows = parseCsv(text);
  const headerIndex = rows.findIndex((row) => clean(row[0]) === "Data transakcji");

  if (headerIndex < 0) {
    throw new Error("Nie znaleziono tabeli transakcji. To na pewno plik z ING?");
  }

  const ownAccounts = new Set();

  for (const row of rows.slice(0, headerIndex)) {
    for (const cell of row) {
      const digits = cell.replace(/\D/g, "");
      if (digits.length === 26) {
        ownAccounts.add(digits);
      }
    }
  }

  const headers = rows[headerIndex].map(clean);
  const indexOf = (name) => headers.indexOf(name);

  const dateIndex = indexOf("Data transakcji");
  const payeeIndex = indexOf("Dane kontrahenta");
  const titleIndex = indexOf("Tytuł");
  const accountNumberIndex = indexOf("Nr rachunku");
  const transactionAmountIndex = indexOf("Kwota transakcji (waluta rachunku)");
  const blockedAmountIndex = indexOf("Kwota blokady/zwolnienie blokady");
  const accountIndex = indexOf("Konto");

  if ([dateIndex, payeeIndex, titleIndex, accountNumberIndex, transactionAmountIndex, blockedAmountIndex, accountIndex].some((index) => index < 0)) {
    throw new Error("Format kolumn ING się zmienił. Brakuje którejś z oczekiwanych kolumn.");
  }

  const items = [];
  let skipped = 0;

  for (const row of rows.slice(headerIndex + 1)) {
    const date = clean(row[dateIndex]);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      continue;
    }

    const title = clean(row[titleIndex]);
    const accountNumber = (row[accountNumberIndex] || "").replace(/\D/g, "");

    if (/^przelew własny/i.test(title) || (accountNumber.length === 26 && ownAccounts.has(accountNumber))) {
      skipped++;
      continue;
    }

    const rawAmount = clean(row[transactionAmountIndex]) || clean(row[blockedAmountIndex]);
    const amount = Math.round(parseFloat(rawAmount.replace(/\s/g, "").replace(",", ".")) * 100);

    if (!isFinite(amount)) {
      continue;
    }

    const payee = clean(row[payeeIndex]);
    const description = /^płatność kartą/i.test(title)
      ? payee
      : (title && title !== payee ? `${payee} – ${title}` : payee);

    items.push({
      date,
      g: amount,
      acc: clean(row[accountIndex]),
      desc: description,
    });
  }

  items.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  return { items, skipped };
}

function toCsv(items, separator) {
  const quote = (value) => '"' + String(value).replace(/"/g, '""') + '"';
  const lines = [["Data", "Kwota", "Konto", "Opis"].join(separator)];

  for (const item of items) {
    lines.push([
      item.date,
      (item.g / 100).toFixed(2),
      quote(item.acc),
      quote(item.desc),
    ].join(separator));
  }

  return lines.join("\r\n") + "\r\n";
}

const $ = (id) => document.getElementById(id);

const formatAmount = (amount) =>
  (amount / 100).toLocaleString("pl-PL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }) + " zł";

let state = null;

function fileName() {
  const dates = state.items.map((item) => item.date);
  const endDate = dates[0] !== dates[dates.length - 1] ? `_${dates[dates.length - 1]}` : "";
  return `monee-${dates[0]}${endDate}.csv`;
}

function makeFile() {
  return new File(
    [toCsv(state.items, $("sep").value)],
    fileName(),
    { type: "text/csv" },
  );
}

function showError(message) {
  const errorElement = $("err");
  errorElement.textContent = message;
  errorElement.style.display = message ? "block" : "none";
}

$("f").addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  showError("");
  $("out").style.display = "none";

  try {
    state = convert(decodeBuf(await file.arrayBuffer()));

    if (!state.items.length) {
      throw new Error("W pliku nie ma transakcji do zaimportowania.");
    }

    let income = 0;
    let expenses = 0;

    for (const item of state.items) {
      if (item.g > 0) {
        income += item.g;
      } else {
        expenses += item.g;
      }
    }

    $("sIn").textContent = formatAmount(income);
    $("sOut").textContent = formatAmount(expenses);
    $("skip").textContent = `Transakcji: ${state.items.length}. Pominięto przelewów własnych: ${state.skipped}.`;

    const tableBody = $("tb");
    tableBody.textContent = "";

    for (const item of state.items.slice(0, 8)) {
      const row = document.createElement("tr");
      const cells = [
        [item.date, ""],
        [formatAmount(item.g), `n ${item.g > 0 ? "pos" : "neg"}`],
        [item.desc, "d"],
      ];

      for (const [value, className] of cells) {
        const cell = document.createElement("td");
        cell.textContent = value;
        cell.className = className;
        row.appendChild(cell);
      }

      tableBody.appendChild(row);
    }

    $("out").style.display = "block";
  } catch (error) {
    showError(error.message);
  }

  event.target.value = "";
});

function download() {
  const file = makeFile();
  const link = document.createElement("a");

  link.href = URL.createObjectURL(file);
  link.download = file.name;
  document.body.appendChild(link);
  link.click();
  link.remove();
}

$("dl").addEventListener("click", download);

$("share").addEventListener("click", async () => {
  const file = makeFile();

  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === "AbortError") return;
    }
  }

  download();
});
