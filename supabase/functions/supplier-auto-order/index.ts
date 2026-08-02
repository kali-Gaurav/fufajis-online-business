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

    // Usually triggered via cron or owner endpoint.
    console.log("Starting auto-order processing...");

    // 1. Fetch active reorder rules
    const { data: rules, error: rulesError } = await supabase
      .from("supplier_reorder_rules")
      .select("*, supplier:supplier_id(*)")
      .eq("active", true);

    if (rulesError) throw rulesError;
    if (!rules || rules.length === 0) {
      return new Response(JSON.stringify({ message: "No active auto-order rules found." }), {
        headers: { ...corsHeaders, "Content-Type": "application/json" },
        status: 200,
      });
    }

    const ordersCreated = [];

    // 2. Process each rule
    for (const rule of rules) {
      // Check current stock
      const { data: inventory, error: invError } = await supabase
        .from("inventory")
        .select("quantity_on_hand")
        .eq("product_id", rule.product_id)
        .eq("shop_id", rule.shop_id)
        .single();
        
      if (invError && invError.code !== 'PGRST116') {
        console.error(`Error fetching inventory for product ${rule.product_id}:`, invError);
        continue; // skip
      }

      const currentStock = inventory ? inventory.quantity_on_hand : 0;

      if (currentStock < rule.reorder_point) {
        console.log(`Triggering order for product ${rule.product_id} (Stock: ${currentStock} < ${rule.reorder_point})`);

        // Check if an active order already exists to avoid duplicates
        const { data: existingOrders, error: existingError } = await supabase
          .from("supplier_orders")
          .select("id")
          .eq("supplier_id", rule.supplier_id)
          .eq("shop_id", rule.shop_id)
          .in("status", ["draft", "confirmed", "dispatched"]);

        if (existingOrders && existingOrders.length > 0) {
           console.log(`Pending order exists for supplier ${rule.supplier_id}, skipping auto-order.`);
           continue;
        }

        const poNumber = `PO-${Date.now()}-${Math.floor(Math.random() * 1000)}`;
        const finalAmount = rule.order_quantity * rule.unit_price * (1 - (rule.discount_percentage / 100));

        const orderItem = {
           product_id: rule.product_id,
           quantity: rule.order_quantity,
           unit_price: rule.unit_price,
           amount: finalAmount
        };

        const deliveryDate = new Date();
        deliveryDate.setDate(deliveryDate.getDate() + rule.lead_time_days);

        const { data: newOrder, error: orderError } = await supabase
          .from("supplier_orders")
          .insert({
            po_number: poNumber,
            supplier_id: rule.supplier_id,
            shop_id: rule.shop_id,
            items: [orderItem],
            total_amount: rule.order_quantity * rule.unit_price,
            discount_amount: (rule.order_quantity * rule.unit_price) - finalAmount,
            final_amount: finalAmount,
            expected_delivery_date: deliveryDate.toISOString().split('T')[0],
            status: "draft"
          })
          .select()
          .single();

        if (orderError) {
           console.error("Failed to create auto-order", orderError);
        } else {
           ordersCreated.push(newOrder.id);
        }
      }
    }

    return new Response(
      JSON.stringify({ message: `Auto-order processing complete. Created ${ordersCreated.length} orders.`, ordersCreated }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error: any) {
    console.error("Error in supplier-auto-order:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
