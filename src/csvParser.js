function startQuotedField(character, state, text, index) {
  if (character !== '"') return false;

  state.inQuotes = true;
  return true;
}

function appendQuotedCharacter(character, state, text, index) {
  if (!state.inQuotes) return false;

  if (character === '"') {
    if (text[index + 1] === '"') {
      state.field += '"';
      return { handled: true, incrementIndex: true };
    }

    state.inQuotes = false;
  } else {
    state.field += character;
  }

  return { handled: true, incrementIndex: false };
}

function appendField(state) {
  state.row.push(state.field);
  state.field = "";
}

function appendRow(state) {
  appendField(state);
  state.rows.push(state.row);
  state.row = [];
}

export function parseCsv(text) {
  const state = { rows: [], row: [], field: "", inQuotes: false };

  for (let i = 0; i < text.length; i++) {
    const character = text[i];

    const quotedResult = appendQuotedCharacter(character, state, text, i);
    if (quotedResult.handled) {
      if (quotedResult.incrementIndex) i++;
      continue;
    }

    if (startQuotedField(character, state, text, i)) continue;

    if (character === ";") {
      appendField(state);
    } else if (character === "\n" || character === "\r") {
      if (character === "\r" && text[i + 1] === "\n") i++;
      appendRow(state);
    } else {
      state.field += character;
    }
  }

  if (state.field !== "" || state.row.length) appendRow(state);
  return state.rows;
}
