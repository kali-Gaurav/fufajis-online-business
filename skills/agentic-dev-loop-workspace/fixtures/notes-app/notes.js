const notes = [
  'Buy rice and dal',
  'Call supplier about Friday delivery',
  'Renew shop insurance'
];

function renderNotes(list) {
  const ul = document.getElementById('notes');
  ul.innerHTML = '';
  list.forEach(function (n) {
    const li = document.createElement('li');
    li.textContent = n;
    ul.appendChild(li);
  });
}

document.getElementById('add').addEventListener('click', function () {
  const input = document.getElementById('new-note');
  if (input.value.trim()) {
    notes.push(input.value.trim());
    input.value = '';
    renderNotes(notes);
  }
});

renderNotes(notes);
