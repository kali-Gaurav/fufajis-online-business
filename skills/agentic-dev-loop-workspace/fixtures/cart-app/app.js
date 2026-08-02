function computeTotal() {
  let total = 0;
  document.querySelectorAll('.item').forEach(function (item) {
    const price = parseInt(item.dataset.price, 10);
    // BUG: quantity is read but never used
    const qty = parseInt(item.querySelector('.qty').value, 10);
    total += price;
  });
  return total;
}

function render() {
  document.getElementById('total').textContent = computeTotal();
}

document.querySelectorAll('.qty').forEach(function (input) {
  input.addEventListener('input', render);
});

render();

// exposed for tests
if (typeof module !== 'undefined') module.exports = { computeTotal };
