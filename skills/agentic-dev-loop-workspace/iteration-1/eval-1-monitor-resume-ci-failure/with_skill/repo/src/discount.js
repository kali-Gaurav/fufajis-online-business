// Applies a percentage coupon to an order total.
function applyCoupon(total, coupon) {
  // coupon: { percent: number, maxDiscount: number }
  const rawDiscount = total * (coupon.percent / 100);
  const discount = Math.min(rawDiscount, coupon.maxDiscount);
  return Math.round(total - discount);
}

module.exports = { applyCoupon };
