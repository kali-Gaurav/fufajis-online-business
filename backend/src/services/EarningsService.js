class EarningsService {
  /**
   * Calculates earnings based on the number of delivered orders.
   * Currently, a flat fee of $5 per delivered order.
   */
  calculateEarnings(deliveredCount) {
    return deliveredCount * 5.00;
  }
}

module.exports = new EarningsService();
