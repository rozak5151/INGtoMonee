import { decodeBuffer } from "./src/fileEncoding.js";
import { convertIngCsv } from "./src/ingConverter.js";
import { convertVeloPdf } from "./src/veloConverter.js";
import { validateImportFile } from "./src/fileImporter.js";
import { formatAmount, summarize } from "./src/formatting.js";
import { makeFileName, toCsv } from "./src/csvExporter.js";

const $ = (id) => document.getElementById(id);
const BANK_STORAGE_KEY = "ing-to-monee-bank";
const supportedBanks = new Set(["ing", "velo"]);
const bankSelect = $("bank");
const fileInput = $("f");
const savedBank = localStorage.getItem(BANK_STORAGE_KEY);
bankSelect.value = supportedBanks.has(savedBank) ? savedBank : "ing";

function updateImportUi() {
  if (bankSelect.value === "velo") {
    fileInput.accept = ".pdf,application/pdf";
    $("fileLabel").textContent = "Wybierz plik PDF";
  } else {
    fileInput.accept = ".csv,text/csv,text/plain";
    $("fileLabel").textContent = "Wybierz plik CSV";
  }
}

bankSelect.addEventListener("change", () => {
  localStorage.setItem(BANK_STORAGE_KEY, bankSelect.value);
  updateImportUi();
  fileInput.value = "";
  showError("");
});
updateImportUi();

let state = null;

function showError(message) {
  const errorElement = $("err");
  errorElement.textContent = message;
  errorElement.style.display = message ? "block" : "none";
}

async function convertFile(bank, file) {
  validateImportFile(bank, file);
  const buffer = await file.arrayBuffer();

  if (bank === "velo") return convertVeloPdf(buffer);
  return convertIngCsv(decodeBuffer(buffer));
}

function makeFile() {
  return new File(
    [toCsv(state.items, $("sep").value)],
    makeFileName(state.items),
    { type: "text/csv" },
  );
}

function renderTable(items) {
  const tableBody = $("tb");
  tableBody.textContent = "";

  for (const item of items.slice(0, 8)) {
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
}

fileInput.addEventListener("change", async (event) => {
  const file = event.target.files[0];
  if (!file) return;

  showError("");
  $("out").style.display = "none";

  try {
    state = await convertFile(bankSelect.value, file);

    if (!state.items.length) {
      throw new Error("W pliku nie ma transakcji do zaimportowania.");
    }

    const { income, expenses } = summarize(state.items);
    $("sIn").textContent = formatAmount(income);
    $("sOut").textContent = formatAmount(expenses);
    $("skip").textContent = `Transakcji: ${state.items.length}. Pominięto przelewów własnych: ${state.skipped}.`;

    renderTable(state.items);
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
