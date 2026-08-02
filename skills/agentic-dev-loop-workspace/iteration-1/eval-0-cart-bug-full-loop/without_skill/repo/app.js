function computeTotal() {
  let total = 0;
  document.querySelectorAll('.item').forEach(function (item) {
    const price = parseInt(item.dataset.price, 10);
    const parsedQty = parseInt(item.querySelector('.qty').value, 10);
    // Treat empty/invalid or sub-minimum input as 1 (matches min="1"),
    // so the total never shows NaN while the user is typing.
    const qty = Number.isNaN(parsedQty) || parsedQty < 1 ? 1 : parsedQty;
    total += price * qty;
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
