/**
 * ============================================================================
 * ResendService.js - Resend Email Integration
 * ============================================================================
 * Handles:
 * - OTP/Verification code emails
 * - Email verification for new accounts
 * - Transactional emails via Resend API
 * ============================================================================
 */

const { Resend } = require('resend');
const ejs = require('ejs');
const path = require('path');

console.log("HELLO"); class ResendService {
  constructor() {
    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
      console.warn('[ResendService] RESEND_API_KEY not configured. Service will not send emails.');
      this.client = null;
    } else {
      this.client = new Resend(apiKey);
    }

    // Default from email - replace with your domain
    this.fromEmail = process.env.RESEND_FROM_EMAIL || 'noreply@fufaji.app';
  }

  /**
   * Send OTP verification code via email
   * @param {string} email - Recipient email
   * @param {string} code - 6-digit OTP code
   * @param {string} purpose - 'signup' | 'login' | 'password_reset' | 'email_verification'
   * @returns {Promise<object>} - { success: bool, messageId: string, error?: string }
   */
  async sendOtpCode(email, code, purpose = 'login') {
    try {
      if (!this.client) {
        console.warn('[ResendService] RESEND_API_KEY not set. Skipping email send for OTP.');
        return { success: false, error: 'Resend API not configured' };
      }

      const purposeText = {
        signup: 'Sign Up',
        login: 'Log In',
        password_reset: 'Password Reset',
        email_verification: 'Email Verification',
      }[purpose] || 'Verification';

      const templatePath = path.join(__dirname, '../email/templates/verification.ejs');
      const layoutPath = path.join(__dirname, '../email/templates/layout.ejs');
      
      const bodyHtml = await ejs.renderFile(templatePath, {
        code,
        purposeText,
        validityMinutes: 10
      });
      
      const html = await ejs.renderFile(layoutPath, { body: bodyHtml });

      const response = await this.client.emails.send({
        from: this.fromEmail,
        to: email,
        subject: `Your ${purposeText} Code: ${code}`,
        html: html,
        replyTo: 'support@fufaji.app',
        headers: {
          'X-Email-Type': 'otp',
          'X-OTP-Purpose': purpose,
        },
      });

      console.log(`[ResendService] OTP email sent to ${email} (Purpose: ${purpose})`);

      return {
        success: true,
        messageId: response.id,
        timestamp: new Date().toISOString(),
      };
    } catch (error) {
      console.error('[ResendService] Error sending OTP:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Send welcome email for new account
   * @param {string} email - Recipient email
   * @param {string} name - Customer name
   * @returns {Promise<object>}
   */
  async sendWelcomeEmail(email, name) {
    try {
      if (!this.client) {
        console.warn('[ResendService] RESEND_API_KEY not set. Skipping welcome email.');
        return { success: false, error: 'Resend API not configured' };
      }

      const templatePath = path.join(__dirname, '../email/templates/welcome.ejs');
      const layoutPath = path.join(__dirname, '../email/templates/layout.ejs');
      
      const bodyHtml = await ejs.renderFile(templatePath, {
        name
      });
      
      const html = await ejs.renderFile(layoutPath, { body: bodyHtml });

      const response = await this.client.emails.send({
        from: this.fromEmail,
        to: email,
        subject: `Welcome to Fufaji, ${name}! 🎉`,
        html: html,
        replyTo: 'support@fufaji.app',
      });

      console.log(`[ResendService] Welcome email sent to ${email}`);

      return {
        success: true,
        messageId: response.id,
      };
    } catch (error) {
      console.error('[ResendService] Error sending welcome email:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Send password reset email
   * @param {string} email - Recipient email
   * @param {string} resetLink - Password reset link
   * @param {string} name - User name (optional)
   * @returns {Promise<object>}
   */
  async sendPasswordResetEmail(email, resetLink, name = 'User') {
    try {
      if (!this.client) {
        console.warn('[ResendService] RESEND_API_KEY not set. Skipping password reset email.');
        return { success: false, error: 'Resend API not configured' };
      }

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; background: #f5f5f5; }
            .container { max-width: 500px; margin: 20px auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
            .header { text-align: center; margin-bottom: 30px; }
            .logo { font-size: 28px; font-weight: 800; color: #ea580c; letter-spacing: -0.5px; }
            .content { text-align: center; }
            .message { color: #374151; margin: 20px 0; line-height: 1.6; }
            .button {
              display: inline-block;
              background: #ea580c;
              color: white;
              padding: 12px 30px;
              border-radius: 6px;
              text-decoration: none;
              margin: 20px 0;
              font-weight: 600;
            }
            .warning {
              background: #fef2f2;
              border-left: 4px solid #ef4444;
              padding: 12px;
              border-radius: 4px;
              margin: 20px 0;
              color: #dc2626;
              font-size: 13px;
            }
            .footer {
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #e5e7eb;
              color: #9ca3af;
              font-size: 12px;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <div class="logo">🔐 Reset Your Password</div>
            </div>

            <div class="content">
              <p class="message">
                Hi ${name},
              </p>

              <p class="message">
                We received a request to reset your Fufaji password. Click the button below to create a new password:
              </p>

              <a href="${resetLink}" class="button">Reset Password</a>

              <p class="message">
                This link expires in 1 hour. If you didn't request this, ignore this email.
              </p>

              <div class="warning">
                Never share your password reset link with anyone.
              </div>

              <div class="footer">
                <p>© 2026 Fufaji Online Business. All rights reserved.</p>
                <p>Need help? Contact: support@fufaji.app</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

      const response = await this.client.emails.send({
        from: this.fromEmail,
        to: email,
        subject: 'Reset Your Fufaji Password',
        html: html,
        replyTo: 'support@fufaji.app',
      });

      console.log(`[ResendService] Password reset email sent to ${email}`);

      return {
        success: true,
        messageId: response.id,
      };
    } catch (error) {
      console.error('[ResendService] Error sending password reset email:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Send account deletion confirmation email
   * @param {string} email - Recipient email
   * @param {string} name - User name
   * @returns {Promise<object>}
   */
  async sendAccountDeletedEmail(email, name = 'User') {
    try {
      if (!this.client) {
        console.warn('[ResendService] RESEND_API_KEY not set.');
        return { success: false, error: 'Resend API not configured' };
      }

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; background: #f5f5f5; }
            .container { max-width: 500px; margin: 20px auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
            .content { text-align: center; line-height: 1.6; }
            .message { color: #374151; margin: 15px 0; }
            .footer {
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #e5e7eb;
              color: #9ca3af;
              font-size: 12px;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="content">
              <p class="message">Hi ${name},</p>

              <p class="message">
                Your Fufaji account has been successfully deleted. All your personal data has been removed from our systems.
              </p>

              <p class="message">
                If you change your mind, you can create a new account anytime by downloading the Fufaji app.
              </p>

              <p class="message">
                Thank you for being part of our community. We hope to see you again!
              </p>

              <div class="footer">
                <p>© 2026 Fufaji Online Business. All rights reserved.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

      const response = await this.client.emails.send({
        from: this.fromEmail,
        to: email,
        subject: 'Your Fufaji Account Has Been Deleted',
        html: html,
        replyTo: 'support@fufaji.app',
      });

      console.log(`[ResendService] Account deleted email sent to ${email}`);

      return {
        success: true,
        messageId: response.id,
      };
    } catch (error) {
      console.error('[ResendService] Error sending account deletion email:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Send order confirmation email
   * @param {string} email - Recipient email
   * @param {object} order - Order details
   * @returns {Promise<object>}
   */
  async sendOrderConfirmationEmail(email, order) {
    try {
      if (!this.client) {
        console.warn('[ResendService] RESEND_API_KEY not set.');
        return { success: false, error: 'Resend API not configured' };
      }

      const html = `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; color: #333; background: #f5f5f5; }
            .container { max-width: 500px; margin: 20px auto; background: white; border-radius: 12px; padding: 40px; box-shadow: 0 2px 8px rgba(0,0,0,0.1); }
            .content { text-align: left; line-height: 1.6; }
            .message { color: #374151; margin: 15px 0; }
            .order-details { background: #f9fafb; padding: 15px; border-radius: 8px; margin: 20px 0; }
            .footer {
              margin-top: 30px;
              padding-top: 20px;
              border-top: 1px solid #e5e7eb;
              color: #9ca3af;
              font-size: 12px;
              text-align: center;
            }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="content">
              <h2>Order Confirmed! 🎉</h2>
              <p class="message">Hi there,</p>
              <p class="message">
                Your order <strong>${order.order_number}</strong> has been successfully placed.
              </p>
              
              <div class="order-details">
                <p><strong>Total Amount:</strong> ₹${order.total_amount}</p>
                <p><strong>Payment Method:</strong> ${order.payment_method}</p>
                <p><strong>Status:</strong> ${order.status}</p>
              </div>

              <p class="message">
                We'll notify you once it's out for delivery.
              </p>

              <div class="footer">
                <p>© 2026 Fufaji Online Business. All rights reserved.</p>
              </div>
            </div>
          </div>
        </body>
        </html>
      `;

      const response = await this.client.emails.send({
        from: this.fromEmail,
        to: email,
        subject: `Order Confirmed: ${order.order_number}`,
        html: html,
        replyTo: 'support@fufaji.app',
      });

      console.log(`[ResendService] Order confirmation email sent to ${email}`);

      return {
        success: true,
        messageId: response.id,
      };
    } catch (error) {
      console.error('[ResendService] Error sending order confirmation email:', error.message);
      return {
        success: false,
        error: error.message,
      };
    }
  }

  /**
   * Check if Resend API is configured
   * @returns {boolean}
   */
  isConfigured() {
    return this.client !== null;
  }
}

module.exports = ResendService;
