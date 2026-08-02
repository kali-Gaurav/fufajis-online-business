const InventoryReservationService = require('../services/InventoryReservationService');
const JobHealthService = require('../services/JobHealthService');
const { createLogger } = require('../services/logger');

const log = createLogger('inventory-cleanup');

class InventoryReservationCleanupJob {
  async execute() {
    const jobName = 'InventoryReservationCleanup';
    const startTime = Date.now();
    try {
      await JobHealthService.logStart(jobName);
      
      await InventoryReservationService.cleanupExpiredReservations();
      
      const duration = Date.now() - startTime;
      await JobHealthService.logSuccess(jobName, duration);
      log.info('Successfully cleaned up expired inventory reservations.');
    } catch (error) {
      const duration = Date.now() - startTime;
      await JobHealthService.logFailure(jobName, error.message, duration);
      log.error('Failed to clean up expired inventory reservations:', error);
    }
  }

  start() {
    this.execute();
  }
}

module.exports = new InventoryReservationCleanupJob();
