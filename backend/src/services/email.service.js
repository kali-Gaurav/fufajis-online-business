// ============================================================================
// EMAIL SERVICE — Core Infrastructure Service
// ============================================================================
// Integrates with Resend for reliable transactional emails using hosted templates.
// 
// IMPORTANT: This service is internal. Do not expose this directly via API routes.
// Instead, domain controllers (Auth, Orders) should call these specific methods.
// ============================================================================

const { Resend } = require('resend');

const RESEND_API_KEY = process.env.RESEND_API_KEY;
const EMAIL_FROM = process.env.EMAIL_FROM || 'Fufaji <auth@routemaster.online>';
const EMAIL_REPLY_TO = process.env.EMAIL_REPLY_TO || 'support@routemaster.online';

// Initialize Resend
const resend = new Resend(RESEND_API_KEY);

// Template Registry: Map semantic names to Resend Template IDs defined in environment variables
const TEMPLATES = {
  OTP_VERIFICATION: process.env.RESEND_TEMPLATE_OTP,
  WELCOME: process.env.RESEND_TEMPLATE_WELCOME,
  ORDER_CONFIRMATION: process.env.RESEND_TEMPLATE_ORDER_CONFIRMATION,
  PASSWORD_RESET: process.env.RESEND_TEMPLATE_PASSWORD_RESET,
  INVOICE: process.env.RESEND_TEMPLATE_INVOICE || 'invoice',
  REFUND: process.env.RESEND_TEMPLATE_REFUND || 'refund',
  DELIVERY_UPDATE: process.env.RESEND_TEMPLATE_DELIVERY_UPDATE || 'delivery-update',
};

class EmailService {
  /**
   * Internal generic method to send an email using a Resend template.
   * @param {Object} params
   * @param {string} params.to
   * @param {string} params.subject
   * @param {string} params.templateId
   * @param {Record<string, any>} params.data - Dynamic template variables
   */
  async _sendTemplate({ to, subject, templateId, data }) {
    if (!RESEND_API_KEY) {
      console.warn(`[EmailService] Skipping email to ${to} (RESEND_API_KEY missing)`);
      return { success: false, error: 'Email provider not configured' };
    }

    try {
      const startTime = Date.now();
      
      // Resend Broadcast API or standard API usage.
      // This matches standard payload syntax for Resend with templates or generic HTML.
      const payload = {
        from: EMAIL_FROM,
        to,
        subject,
        reply_to: EMAIL_REPLY_TO,
        // Assuming template_id mapping based on the latest Resend SDK (e.g. creating/sending)
        // If your specific SDK version expects React/HTML instead for templates, 
        // you would resolve it here.
        template_id: templateId,
        dynamic_template_data: data
      };

      const response = await resend.emails.send(payload);

      const latency = Date.now() - startTime;

      if (response.error) {
        console.error(`[EmailService] Failed to send email to ${to}`, response.error);
        return { success: false, error: response.error };
      }

      console.log(`[EmailService] Sent '${templateId}' to ${to} (ID: ${response.data.id}) - ${latency}ms`);
      return { success: true, id: response.data.id };

    } catch (error) {
      console.error(`[EmailService] Unexpected error sending email to ${to}:`, error);
      return { success: false, error: error.message };
    }
  }

  // ==========================================================================
  // DOMAIN SPECIFIC METHODS
  // ==========================================================================

  /**
   * Send OTP Verification Email
   */
  async sendOTP(to, name, otpCode) {
    return this._sendTemplate({
      to,
      subject: 'Your Verification Code',
      templateId: TEMPLATES.OTP_VERIFICATION,
      data: { name, otp_code: otpCode }
    });
  }

  /**
   * Send Welcome Email
   */
  async sendWelcome(to, name, dashboardUrl) {
    return this._sendTemplate({
      to,
      subject: 'Welcome to Routemaster!',
      templateId: TEMPLATES.WELCOME,
      data: { name, dashboard_url: dashboardUrl, current_year: new Date().getFullYear() }
    });
  }

  /**
   * Send Password Reset Email
   */
  async sendPasswordReset(to, name, resetLink) {
    return this._sendTemplate({
      to,
      subject: 'Reset your password',
      templateId: TEMPLATES.PASSWORD_RESET,
      data: { name, reset_link: resetLink, current_year: new Date().getFullYear() }
    });
  }

  /**
   * Send Order Confirmation
   */
  async sendOrderConfirmation(to, name, orderId, serviceName, totalAmount, orderUrl) {
    return this._sendTemplate({
      to,
      subject: `Order Confirmed: ${orderId}`,
      templateId: TEMPLATES.ORDER_CONFIRMATION,
      data: { 
        name, 
        order_id: orderId, 
        service_name: serviceName, 
        total_amount: totalAmount,
        order_url: orderUrl,
        current_year: new Date().getFullYear()
      }
    });
  }

  /**
   * Send Invoice
   */
  async sendInvoice(to, name, invoiceId, amount, downloadUrl) {
    return this._sendTemplate({
      to,
      subject: `Invoice Available: ${invoiceId}`,
      templateId: TEMPLATES.INVOICE,
      data: { name, invoice_id: invoiceId, amount, download_url: downloadUrl }
    });
  }

  /**
   * Send Refund Notification
   */
  async sendRefund(to, name, orderId, amount) {
    return this._sendTemplate({
      to,
      subject: `Refund Processed for Order ${orderId}`,
      templateId: TEMPLATES.REFUND,
      data: { name, order_id: orderId, amount }
    });
  }

  /**
   * Send Delivery Update
   */
  async sendDeliveryUpdate(to, name, orderId, trackingInfo) {
    return this._sendTemplate({
      to,
      subject: `Delivery Update for Order ${orderId}`,
      templateId: TEMPLATES.DELIVERY_UPDATE,
      data: { name, order_id: orderId, tracking_info: trackingInfo }
    });
  }
}

module.exports = new EmailService();
