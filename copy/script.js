"use strict";

const STORAGE_KEY = "quick-copy-texts";
const setupPanel = document.getElementById("setupPanel");
const copyPanel = document.getElementById("copyPanel");
const modeTitle = document.getElementById("modeTitle");
const modeToggle = document.getElementById("modeToggle");
const manualTexts = document.getElementById("manualTexts");
const textFile = document.getElementById("textFile");
const itemList = document.getElementById("itemList");
const copyGrid = document.getElementById("copyGrid");
const statusMessage = document.getElementById("status");

let texts = loadTexts();
let copyMode = false;

function loadTexts() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved === null) return [];

    const parsed = JSON.parse(saved);
    if (!Array.isArray(parsed) || !parsed.every((text) => typeof text === "string")) {
      throw new Error("Saved text list has an invalid format.");
    }

    return parsed;
  } catch (error) {
    showStatus(`Could not load saved texts: ${error.message}`, true);
    return [];
  }
}

function saveTexts() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(texts));
    return true;
  } catch (error) {
    showStatus(`Could not save texts in this browser: ${error.message}`, true);
    return false;
  }
}

function showStatus(message, isError) {
  statusMessage.textContent = message;
  statusMessage.classList.toggle("error", Boolean(isError));
}

function render() {
  itemList.replaceChildren();
  copyGrid.replaceChildren();

  if (texts.length === 0) {
    const emptyMessage = document.createElement("p");
    emptyMessage.className = "hint";
    emptyMessage.textContent = "No text buttons yet. Add text above or import a file.";
    itemList.append(emptyMessage);
  }

  texts.forEach((text, index) => {
    const row = document.createElement("div");
    row.className = "item-row";
    const label = document.createElement("span");
    label.textContent = text;
    const removeButton = document.createElement("button");
    removeButton.className = "remove-button";
    removeButton.type = "button";
    removeButton.textContent = "Remove";
    removeButton.setAttribute("aria-label", `Remove text button ${index + 1}`);
    removeButton.addEventListener("click", () => {
      texts.splice(index, 1);
      saveTexts();
      render();
      showStatus("Text button removed.");
    });
    row.append(label, removeButton);
    itemList.append(row);

    const copyButton = document.createElement("button");
    copyButton.className = "copy-button";
    copyButton.type = "button";
    copyButton.textContent = text;
    copyButton.addEventListener("click", async () => {
      try {
        await copyToClipboard(text);
        showStatus(`Copied "${text}" to clipboard.`);
      } catch (error) {
        showStatus(`Could not copy text: ${error.message}`, true);
      }
    });
    copyGrid.append(copyButton);
  });
}

function setTexts(nextTexts, successMessage) {
  texts = nextTexts;
  const saved = saveTexts();
  render();
  if (saved) showStatus(successMessage);
}

function parseManualTexts(value) {
  return value
    .split(/\r?\n/)
    .map((text) => text.trim())
    .filter(Boolean);
}

function parseFileTexts(value) {
  return value
    .split(";;")
    .map((text) => text.trim())
    .filter(Boolean);
}

async function readSelectedFile() {
  const file = textFile.files[0];
  if (!file) {
    showStatus("Choose a .txt file first.", true);
    return null;
  }

  try {
    return await file.text();
  } catch (error) {
    showStatus(`Could not read the selected file: ${error.message}`, true);
    return null;
  }
}

async function copyToClipboard(text) {
  if (navigator.clipboard && window.isSecureContext) {
    await navigator.clipboard.writeText(text);
    return;
  }

  const temporaryInput = document.createElement("textarea");
  temporaryInput.value = text;
  temporaryInput.setAttribute("readonly", "");
  temporaryInput.style.position = "fixed";
  temporaryInput.style.opacity = "0";
  document.body.append(temporaryInput);
  temporaryInput.select();
  const copied = document.execCommand("copy");
  temporaryInput.remove();

  if (!copied) {
    throw new Error("Clipboard access is unavailable. Try opening the page on localhost.");
  }
}

document.getElementById("addManual").addEventListener("click", () => {
  const additions = parseManualTexts(manualTexts.value);
  if (additions.length === 0) {
    showStatus("Enter at least one line of text first.", true);
    return;
  }

  manualTexts.value = "";
  setTexts([...texts, ...additions], `Added ${additions.length} text button(s).`);
});

document.getElementById("importReplace").addEventListener("click", async () => {
  const contents = await readSelectedFile();
  if (contents === null) return;

  const imported = parseFileTexts(contents);
  setTexts(imported, `Imported ${imported.length} text button(s).`);
});

document.getElementById("importAppend").addEventListener("click", async () => {
  const contents = await readSelectedFile();
  if (contents === null) return;

  const additions = parseFileTexts(contents);
  setTexts([...texts, ...additions], `Appended ${additions.length} text button(s).`);
});

document.getElementById("exportTexts").addEventListener("click", () => {
  const file = new Blob([texts.join(";;")], { type: "text/plain;charset=utf-8" });
  const downloadUrl = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = downloadUrl;
  link.download = "quick-copy-texts.txt";
  link.click();
  URL.revokeObjectURL(downloadUrl);
  showStatus("Text list exported.");
});

modeToggle.addEventListener("click", () => {
  copyMode = !copyMode;
  setupPanel.classList.toggle("hidden", copyMode);
  copyPanel.classList.toggle("hidden", !copyMode);
  modeTitle.textContent = copyMode ? "Copy mode" : "Setup mode";
  modeToggle.textContent = copyMode ? "Switch to setup mode" : "Switch to copy mode";
  showStatus("");
});

render();
