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

    const body = await req.json();
    const { supplier_id, order_id, amount } = body;

    if (!supplier_id || !amount) {
       return new Response(JSON.stringify({ error: "supplier_id and amount are required" }), { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 400 });
    }

    console.log(`Processing payment of ${amount} for supplier ${supplier_id}`);

    // In a real app, integrate with Razorpay Route API here.
    // Example: 
    // const rzpKey = Deno.env.get("RAZORPAY_KEY_ID");
    // const rzpSecret = Deno.env.get("RAZORPAY_KEY_SECRET");
    // ... call razorpay API to create transfer ...

    const mockTransferId = `trf_${Date.now()}`;
    const mockPaymentId = `pay_${Date.now()}`;

    // Record the payment
    const { data: payment, error: insertError } = await supabase.from('supplier_payments').insert({
       supplier_id,
       supplier_order_id: order_id || null,
       amount,
       razorpay_payment_id: mockPaymentId,
       razorpay_transfer_id: mockTransferId,
       status: 'processing'
    }).select().single();

    if (insertError) throw insertError;

    // Simulate async webhook success for demo
    setTimeout(async () => {
       await supabase.from('supplier_payments').update({
          status: 'success',
          completed_at: new Date().toISOString()
       }).eq('id', payment.id);
       
       // Update supplier total paid
       const { data: supplier } = await supabase.from('suppliers').select('total_paid, total_pending').eq('id', supplier_id).single();
       if (supplier) {
          await supabase.from('suppliers').update({
             total_paid: Number(supplier.total_paid || 0) + Number(amount),
             total_pending: Math.max(0, Number(supplier.total_pending || 0) - Number(amount))
          }).eq('id', supplier_id);
       }
    }, 2000);

    return new Response(
      JSON.stringify({ message: "Payment initiated", payment }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" }, status: 200 }
    );
  } catch (error: any) {
    console.error("Error in supplier-payment:", error);
    return new Response(JSON.stringify({ error: error.message }), {
      headers: { ...corsHeaders, "Content-Type": "application/json" },
      status: 500,
    });
  }
});
