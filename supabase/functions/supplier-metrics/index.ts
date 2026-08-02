import { serve } from "https://deno.land/std@0.177.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.21.0";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabaseUrl = Deno.env.get("SUPABASE_URL") ?? "";
    const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
    const supabase = createClient(supabaseUrl, supabaseKey);

    const authHeader = req.headers.get("Authorization");
    if (!authHeader) {
      return new Response(JSON.stringify({ error: "Missing Auth header" }), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 401 });
    }

    console.log("Starting supplier metrics calculation...");

    // This gets called via cron at the end of the month, or manually by admin.
    // Calculate for the current month.
    const today = new Date();
    const firstDayOfMonth = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().split('T')[0];
    const lastDayOfMonth = new Date(today.getFullYear(), today.getMonth() + 1, 0).toISOString().split('T')[0];

    // Get all orders completed or updated in this month.
    const { data: suppliers, error: supError } = await supabase.from('suppliers').select('id');
    if (supError) throw supError;

    let processedCount = 0;

    for (const supplier of suppliers) {
      // Find all orders for this supplier this month
      const { data: orders, error: ordError } = await supabase
        .from('supplier_orders')
        .select('*')
        .eq('supplier_id', supplier.id)
        .gte('created_at', firstDayOfMonth)
        .lte('created_at', lastDayOfMonth + 'T23:59:59Z');

      if (ordError) {
        console.error("Error fetching orders for supplier:", supplier.id, ordError);
        continue;
      }

      if (!orders || orders.length === 0) continue;

      const totalOrders = orders.length;
      let completedOrders = 0;
      let onTimeOrders = 0;
      let lateOrders = 0;
      let cancelledOrders = 0;
      let totalAmount = 0;

      for (const o of orders) {
        if (o.status === 'received') {
          completedOrders++;
          totalAmount += o.final_amount;
          if (o.actual_delivery_date && o.expected_delivery_date) {
             const actual = new Date(o.actual_delivery_date).getTime();
             const expected = new Date(o.expected_delivery_date).getTime();
             if (actual <= expected) {
               onTimeOrders++;
             } else {
               lateOrders++;
             }
          } else {
             onTimeOrders++; // default if missing actual date
          }
        } else if (o.status === 'cancelled') {
          cancelledOrders++;
        }
      }

      const onTimeRate = completedOrders > 0 ? (onTimeOrders / completedOrders) * 100 : 0;
      
      // Upsert metrics
      // Assuming a single shop for now. To be robust, should group by shop_id as well.
      const shopGroups = orders.reduce((acc: any, curr: any) => {
         acc[curr.shop_id] = acc[curr.shop_id] || { total: 0, completed: 0, amount: 0, onTime: 0, late: 0, cancelled: 0 };
         acc[curr.shop_id].total++;
         if (curr.status === 'received') {
             acc[curr.shop_id].completed++;
             acc[curr.shop_id].amount += curr.final_amount;
             if (curr.actual_delivery_date && curr.expected_delivery_date) {
                 if (new Date(curr.actual_delivery_date).getTime() <= new Date(curr.expected_delivery_date).getTime()) {
                     acc[curr.shop_id].onTime++;
                 } else {
                     acc[curr.shop_id].late++;
                 }
             } else {
                 acc[curr.shop_id].onTime++;
             }
         } else if (curr.status === 'cancelled') {
             acc[curr.shop_id].cancelled++;
         }
         return acc;
      }, {});

      for (const [shopId, stats] of Object.entries(shopGroups)) {
          const s = stats as any;
          const shopOnTimeRate = s.completed > 0 ? (s.onTime / s.completed) * 100 : 0;
          
          const { error: upsertError } = await supabase.from('supplier_metrics').upsert({
             supplier_id: supplier.id,
             shop_id: shopId,
             metric_month: firstDayOfMonth,
             total_orders: s.total,
             completed_orders: s.completed,
             on_time_orders: s.onTime,
             late_orders: s.late,
             cancelled_orders: s.cancelled,
             on_time_rate: shopOnTimeRate,
             total_amount: s.amount,
             calculated_at: new Date().toISOString()
          }, { onConflict: 'supplier_id,shop_id,metric_month' });

          if (upsertError) {
             console.error("Error upserting metrics for supplier:", supplier.id, upsertError);
          } else {
             processedCount++;
          }
      }
    }

    return new Response(
      JSON.stringify({ message: "Metrics calculated successfully", processedCount }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error: any) {
    console.error("Error in supplier-metrics:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
