package com.kanaku.erp.auth;

import com.kanaku.erp.config.AppProperties;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.util.PhoneNormalizer;
import jakarta.mail.AuthenticationFailedException;
import jakarta.mail.SendFailedException;
import jakarta.mail.internet.MimeMessage;
import java.net.ConnectException;
import java.net.SocketTimeoutException;
import java.net.URI;
import java.net.UnknownHostException;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.util.Arrays;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.env.Environment;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Component;

@Component
public class OtpDispatcher {

    private static final Logger log = LoggerFactory.getLogger(OtpDispatcher.class);
    private final AppProperties props;
    private final Optional<JavaMailSender> mailSender;
    private final Environment env;
    private final String mailUsername;
    private final String mailPassword;
    private final HttpClient http = HttpClient.newBuilder().connectTimeout(Duration.ofSeconds(5)).build();

    public OtpDispatcher(
            AppProperties props,
            Optional<JavaMailSender> mailSender,
            Environment env,
            @Value("${spring.mail.username:}") String mailUsername,
            @Value("${spring.mail.password:}") String mailPassword) {
        this.props = props;
        this.mailSender = mailSender;
        this.env = env;
        this.mailUsername = mailUsername != null ? mailUsername.trim() : "";
        this.mailPassword = mailPassword != null ? mailPassword : "";
    }

    public void sendEmailOtp(String toEmail, String code) {
        if (!shouldSendRealEmail()) {
            log.info("Email OTP dispatched via test mode to {}", maskEmail(toEmail));
            return;
        }
        JavaMailSender sender = mailSender.orElseThrow(() -> {
            log.error("Email OTP failed: JavaMailSender bean is unavailable.");
            return new ApiException.BadRequest("OTP_EMAIL_UNCONFIGURED", "Email OTP service is not configured on the server.");
        });
        if (mailUsername.isBlank() || mailPassword.isBlank()) {
            log.error("Email OTP failed: MAIL_USERNAME or MAIL_PASSWORD is not configured.");
            throw new ApiException.BadRequest("OTP_EMAIL_UNCONFIGURED", "Email OTP service credentials are not configured on the server.");
        }
        String from = (props.getOtp().getMailFrom() != null && !props.getOtp().getMailFrom().isBlank())
                ? props.getOtp().getMailFrom().trim()
                : mailUsername;
        if (!from.equalsIgnoreCase(mailUsername)) {
            log.warn("MAIL_FROM ({}) differs from MAIL_USERNAME ({}); Gmail SMTP may reject or rewrite mismatched sender addresses.",
                    maskEmail(from), maskEmail(mailUsername));
        }

        try {
            MimeMessage msg = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(msg, false, StandardCharsets.UTF_8.name());
            helper.setFrom(from);
            helper.setTo(toEmail);
            helper.setSubject("KANAKU ERP \u2013 Your Login Verification Code");
            helper.setText(buildOtpEmailHtml(code), true);
            sender.send(msg);
            log.info("Email OTP sent via SMTP to {}", maskEmail(toEmail));
        } catch (ApiException ex) {
            throw ex;
        } catch (MailAuthenticationException ex) {
            log.error("Email OTP authentication failed [{}]: check MAIL_USERNAME and Gmail App Password.", ex.getClass().getSimpleName());
            throw new ApiException.BadRequest("OTP_EMAIL_AUTH_FAILED", "Email service authentication failed. Verify Gmail SMTP credentials.");
        } catch (MailSendException ex) {
            throw classifyAndLogMailFailure(ex, toEmail);
        } catch (MailException ex) {
            throw classifyAndLogMailFailure(ex, toEmail);
        } catch (Exception ex) {
            throw classifyAndLogMailFailure(ex, toEmail);
        }
    }

    private ApiException classifyAndLogMailFailure(Throwable ex, String toEmail) {
        Throwable cur = ex;
        while (cur != null) {
            if (cur instanceof AuthenticationFailedException) {
                log.error("Email OTP authentication failed [{}]: Gmail rejected SMTP credentials.", cur.getClass().getSimpleName());
                return new ApiException.BadRequest("OTP_EMAIL_AUTH_FAILED", "Email service authentication failed. Verify Gmail SMTP credentials.");
            }
            if (cur instanceof SendFailedException) {
                log.error("Email OTP recipient rejected [{}] for {}", cur.getClass().getSimpleName(), maskEmail(toEmail));
                return new ApiException.BadRequest("OTP_RECIPIENT_REJECTED", "Email address could not receive the verification code.");
            }
            if (cur instanceof SocketTimeoutException || cur instanceof ConnectException || cur instanceof UnknownHostException) {
                log.error("Email OTP SMTP connection failure [{}]: {}", cur.getClass().getSimpleName(), cur.getMessage());
                return new ApiException.BadRequest("OTP_EMAIL_CONNECTION_FAILED", "Unable to connect to email server. Please try again shortly.");
            }
            cur = cur.getCause();
        }
        log.error("Email OTP delivery failed [{}] for {}: {}", ex.getClass().getSimpleName(), maskEmail(toEmail), ex.getMessage());
        return new ApiException.BadRequest("OTP_DELIVERY_FAILED", "Unable to send verification email.");
    }

    public boolean shouldSendRealEmail() {
        String mode = props.getOtp().getEmailProvider();
        boolean isProd = Arrays.asList(env.getActiveProfiles()).contains("prod");
        if ("test".equalsIgnoreCase(mode) && !isProd) {
            return false;
        }
        if ("smtp".equalsIgnoreCase(mode) || isProd) {
            return true;
        }
        return mailSender.isPresent() && !mailUsername.isBlank() && !mailPassword.isBlank();
    }

    public String buildOtpEmailHtml(String code) {
        return """
                <!DOCTYPE html>
                <html lang="en">
                <head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1.0"></head>
                <body style="margin:0;padding:0;background:#0A1628;font-family:Arial,Helvetica,sans-serif;color:#F0F5FA;">
                  <table role="presentation" width="100%%" cellspacing="0" cellpadding="0" style="background:#0A1628;padding:24px 12px;">
                    <tr><td align="center">
                      <table role="presentation" width="100%%" style="max-width:480px;background:#0D1E35;border:1px solid #1E3A5F;border-radius:16px;overflow:hidden;">
                        <tr><td style="padding:24px 24px 12px;border-bottom:1px solid #1E3A5F;">
                          <div style="font-size:20px;font-weight:800;letter-spacing:0.06em;color:#FF6B35;">KANAKU ERP</div>
                          <div style="font-size:12px;color:#94A3B8;margin-top:4px;">Fishing Business Management Platform</div>
                        </td></tr>
                        <tr><td style="padding:24px;">
                          <p style="margin:0 0 12px;font-size:15px;color:#E2E8F0;">Use the verification code below to sign in to your KANAKU ERP portal:</p>
                          <div style="margin:20px 0;padding:18px;background:#0A1628;border:1px dashed #00B4A6;border-radius:12px;text-align:center;">
                            <span style="font-size:32px;font-weight:900;letter-spacing:8px;color:#00B4A6;">%s</span>
                          </div>
                          <p style="margin:0 0 10px;font-size:13px;color:#CBD5E1;">This code is valid for <strong>5 minutes</strong>.</p>
                          <p style="margin:0;padding:12px;background:#2A1810;border-left:3px solid #FF6B35;border-radius:6px;font-size:12px;color:#FFD166;">
                            <strong>Security Warning:</strong> Do not share this OTP with anyone. KANAKU ERP staff will never ask for your verification code.
                          </p>
                        </td></tr>
                      </table>
                    </td></tr>
                  </table>
                </body>
                </html>
                """.formatted(code);
    }

    private String maskEmail(String email) {
        int at = email.indexOf('@');
        if (at <= 1) return "***";
        return email.charAt(0) + "***" + email.substring(at);
    }

    public void sendSms(String phoneE164, String code) {
        String provider = props.getOtp().getProvider();
        if ("test".equalsIgnoreCase(provider)) {
            log.info("OTP dispatched via test provider to {}", PhoneNormalizer.mask(phoneE164));
            return;
        }
        if ("webhook".equalsIgnoreCase(provider)) {
            String url = props.getOtp().getSmsWebhookUrl();
            if (url == null || url.isBlank()) {
                throw new IllegalStateException("SMS_PROVIDER_URL is not configured.");
            }
            try {
                String body = "{\"to\":\"" + phoneE164 + "\",\"sender\":\"" + props.getOtp().getSmsSenderId() + "\",\"otp\":\"" + code + "\"}";
                HttpRequest req = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .timeout(Duration.ofSeconds(10))
                        .header("Content-Type", "application/json")
                        .header("Authorization", "Bearer " + props.getOtp().getSmsApiKey())
                        .POST(HttpRequest.BodyPublishers.ofString(body))
                        .build();
                HttpResponse<String> res = http.send(req, HttpResponse.BodyHandlers.ofString());
                if (res.statusCode() < 200 || res.statusCode() >= 300) {
                    throw new ApiException.BadRequest("OTP_DELIVERY_FAILED", "Unable to deliver OTP via SMS provider.");
                }
                return;
            } catch (ApiException ex) {
                throw ex;
            } catch (Exception ex) {
                throw new ApiException.BadRequest("OTP_DELIVERY_FAILED", "Unable to reach SMS provider.");
            }
        }
        throw new IllegalStateException("Unsupported OTP provider: " + provider);
    }
}
