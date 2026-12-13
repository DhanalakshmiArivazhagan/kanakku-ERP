package com.kanaku.erp.auth;

import com.kanaku.erp.config.AppProperties;
import com.kanaku.erp.exception.ApiException;
import jakarta.mail.SendFailedException;
import jakarta.mail.Session;
import jakarta.mail.internet.MimeMessage;
import java.net.SocketTimeoutException;
import java.util.Optional;
import java.util.Properties;
import org.junit.jupiter.api.Test;
import org.springframework.mail.MailAuthenticationException;
import org.springframework.mail.MailSendException;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mock.env.MockEnvironment;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class OtpDispatcherTest {

    private AppProperties smtpProps() {
        AppProperties props = new AppProperties();
        props.getOtp().setEmailProvider("smtp");
        props.getOtp().setMailFrom("sender@example.com");
        return props;
    }

    @Test
    void sendsHtmlEmailViaJavaMailSenderWhenConfigured() throws Exception {
        JavaMailSender sender = mock(JavaMailSender.class);
        MimeMessage mime = new MimeMessage(Session.getInstance(new Properties()));
        when(sender.createMimeMessage()).thenReturn(mime);

        OtpDispatcher dispatcher = new OtpDispatcher(
                smtpProps(), Optional.of(sender), new MockEnvironment(), "sender@example.com", "test-app-pass");

        dispatcher.sendEmailOtp("user@example.com", "654321");

        verify(sender, times(1)).send(mime);
        assertEquals("KANAKU ERP \u2013 Your Login Verification Code", mime.getSubject());
        assertEquals("user@example.com", mime.getAllRecipients()[0].toString());
        assertTrue(mime.getContent().toString().contains("654321"));
        assertTrue(mime.getContent().toString().contains("5 minutes"));
    }

    @Test
    void rejectsMissingCredentialsWhenSmtpModeEnabled() {
        JavaMailSender sender = mock(JavaMailSender.class);
        OtpDispatcher dispatcher = new OtpDispatcher(
                smtpProps(), Optional.of(sender), new MockEnvironment(), "", "");

        ApiException ex = assertThrows(ApiException.BadRequest.class,
                () -> dispatcher.sendEmailOtp("user@example.com", "123456"));
        assertEquals("OTP_EMAIL_UNCONFIGURED", ex.getCode());
        verify(sender, never()).send(any(MimeMessage.class));
    }

    @Test
    void classifiesAuthenticationFailureSafely() {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        doThrow(new MailAuthenticationException("535-5.7.8 Username and Password not accepted"))
                .when(sender).send(any(MimeMessage.class));

        OtpDispatcher dispatcher = new OtpDispatcher(
                smtpProps(), Optional.of(sender), new MockEnvironment(), "sender@example.com", "wrong-pass");

        ApiException ex = assertThrows(ApiException.BadRequest.class,
                () -> dispatcher.sendEmailOtp("user@example.com", "123456"));
        assertEquals("OTP_EMAIL_AUTH_FAILED", ex.getCode());
        assertFalse(ex.getMessage().contains("wrong-pass"));
    }

    @Test
    void classifiesRecipientRejectionSafely() {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        doThrow(new MailSendException("Failed", new SendFailedException("550 5.1.1 User unknown")))
                .when(sender).send(any(MimeMessage.class));

        OtpDispatcher dispatcher = new OtpDispatcher(
                smtpProps(), Optional.of(sender), new MockEnvironment(), "sender@example.com", "test-pass");

        ApiException ex = assertThrows(ApiException.BadRequest.class,
                () -> dispatcher.sendEmailOtp("bad@example.com", "123456"));
        assertEquals("OTP_RECIPIENT_REJECTED", ex.getCode());
    }

    @Test
    void classifiesConnectionTimeoutSafely() {
        JavaMailSender sender = mock(JavaMailSender.class);
        when(sender.createMimeMessage()).thenReturn(new MimeMessage(Session.getInstance(new Properties())));
        doThrow(new MailSendException("Timeout", new SocketTimeoutException("Read timed out")))
                .when(sender).send(any(MimeMessage.class));

        OtpDispatcher dispatcher = new OtpDispatcher(
                smtpProps(), Optional.of(sender), new MockEnvironment(), "sender@example.com", "test-pass");

        ApiException ex = assertThrows(ApiException.BadRequest.class,
                () -> dispatcher.sendEmailOtp("user@example.com", "123456"));
        assertEquals("OTP_EMAIL_CONNECTION_FAILED", ex.getCode());
    }
}
