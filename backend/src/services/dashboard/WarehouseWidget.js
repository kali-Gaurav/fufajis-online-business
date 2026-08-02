const { getPool } = require('../../db/pool');

class WarehouseWidget {
  static async getData() {
    const pool = getPool();
    try {
      const queuesRes = await pool.query(`
        SELECT 
          SUM(CASE WHEN status IN ('PENDING_PICKING', 'PICKING') THEN 1 ELSE 0 END) as pick_queue,
          SUM(CASE WHEN status IN ('PENDING_PACKING', 'PACKING') THEN 1 ELSE 0 END) as packing_queue
        FROM orders
      `);
      
      let discrepancies = [];
      try {
        const discRes = await pool.query(`
          SELECT * FROM inventory_discrepancies LIMIT 10
        `);
        discrepancies = discRes.rows;
      } catch (err) {
        console.warn('inventory_discrepancies table might not exist:', err.message);
      }

      return {
        pickQueue: parseInt(queuesRes.rows[0]?.pick_queue || 0, 10),
        packingQueue: parseInt(queuesRes.rows[0]?.packing_queue || 0, 10),
        inventoryDiscrepancies: discrepancies
      };
    } catch (error) {
      console.error('Error fetching WarehouseWidget data:', error);
      return { pickQueue: 0, packingQueue: 0, inventoryDiscrepancies: [], error: 'Failed to load data' };
    }
  }
}

module.exports = WarehouseWidget;
