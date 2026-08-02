const notes = [
  'Buy rice and dal',
  'Call supplier about Friday delivery',
  'Renew shop insurance'
];

function filterNotes(list, query) {
  const q = query.trim().toLowerCase();
  if (!q) return list;
  return list.filter(function (n) {
    return n.toLowerCase().indexOf(q) !== -1;
  });
}

function renderNotes(list) {
  const ul = document.getElementById('notes');
  ul.innerHTML = '';
  if (list.length === 0) {
    const li = document.createElement('li');
    li.textContent = 'No matching notes';
    ul.appendChild(li);
    return;
  }
  list.forEach(function (n) {
    const li = document.createElement('li');
    li.textContent = n;
    ul.appendChild(li);
  });
}

function renderFiltered() {
  const query = document.getElementById('search').value;
  renderNotes(filterNotes(notes, query));
}

document.getElementById('add').addEventListener('click', function () {
  const input = document.getElementById('new-note');
  if (input.value.trim()) {
    notes.push(input.value.trim());
    input.value = '';
    renderFiltered();
  }
});

document.getElementById('search').addEventListener('input', renderFiltered);

renderFiltered();
