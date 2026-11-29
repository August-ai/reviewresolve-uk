'use strict';

(() => {
  const worksheet = document.querySelector('#worksheet');
  if (!worksheet) return;
  const fields = [...worksheet.querySelectorAll('.worksheet-entry')];
  const tools = worksheet.querySelector('.worksheet-tools');
  const status = tools.querySelector('.worksheet-status');
  const copy = tools.querySelector('[data-worksheet-copy]');
  const printFields = document.createElement('dl');
  printFields.className = 'worksheet-print-fields';
  worksheet.querySelector('.worksheet-inputs').after(printFields);

  const dateFormat = new Intl.DateTimeFormat('en-GB', { dateStyle: 'long', timeZone: 'UTC' });
  function entries() {
    return fields.map(field => {
      let value = field.value.trim();
      if (value && field.type === 'date') value = dateFormat.format(field.valueAsDate);
      if (value && field.tagName === 'SELECT') value = field.selectedOptions[0].textContent;
      return [field.labels[0].textContent, value];
    });
  }

  function notesText() {
    return 'ReviewResolve – Google review appeal worksheet\n\n' +
      entries().map(([label, value]) => label + '\n' + value).join('\n\n') + '\n';
  }

  function preparePrint() {
    printFields.replaceChildren(...entries().map(([label, value]) => {
      const row = document.createElement('div');
      const term = document.createElement('dt');
      const detail = document.createElement('dd');
      term.textContent = label;
      detail.textContent = value;
      row.append(term, detail);
      return row;
    }));
    worksheet.setAttribute('data-print-notes', '');
  }

  tools.querySelector('[data-worksheet-download]').addEventListener('click', () => {
    const download = document.createElement('a');
    const file = URL.createObjectURL(new Blob([notesText()], { type: 'text/plain;charset=utf-8' }));
    download.href = file;
    download.download = 'reviewresolve-appeal-worksheet.txt';
    download.click();
    setTimeout(() => URL.revokeObjectURL(file), 1000);
    status.textContent = 'Text file prepared.';
  });
  if (navigator.clipboard?.writeText) {
    copy.hidden = false;
    copy.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(notesText());
        status.textContent = 'Notes copied.';
      } catch {
        status.textContent = 'Could not copy your notes. Use Download notes to save a text file.';
      }
    });
  }
  tools.querySelector('[data-worksheet-print]').addEventListener('click', () => {
    preparePrint();
    window.print();
  });
  window.addEventListener('beforeprint', preparePrint);
  tools.hidden = false;
})();
