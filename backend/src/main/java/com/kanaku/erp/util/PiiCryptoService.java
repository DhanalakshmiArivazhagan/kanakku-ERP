package com.kanaku.erp.util;

import com.kanaku.erp.config.AppProperties;
import jakarta.annotation.PostConstruct;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Base64;
import java.util.Arrays;
import javax.crypto.Cipher;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

@Service
public class PiiCryptoService {

    private static final int IV_BYTES = 12;
    private static final int TAG_BITS = 128;
    private static final String PREFIX = "enc:v";

    private final AppProperties props;
    private final Environment env;
    private final SecureRandom random = new SecureRandom();
    private SecretKey activeKey;

    public PiiCryptoService(AppProperties props, Environment env) {
        this.props = props;
        this.env = env;
    }

    @PostConstruct
    void init() {
        String raw = props.getPii().getKeyV1();
        boolean isProd = Arrays.asList(env.getActiveProfiles()).contains("prod");
        if (raw == null || raw.isBlank()) {
            if (isProd) {
                throw new IllegalStateException("PII_KEY_V1 must be configured in production.");
            }
            // Deterministic dev-only ephemeral key if unset in non-prod
            byte[] devBytes = new byte[32];
            new SecureRandom().nextBytes(devBytes);
            this.activeKey = new SecretKeySpec(devBytes, "AES");
            return;
        }
        byte[] decoded = Base64.getDecoder().decode(raw.trim());
        if (decoded.length != 32) {
            throw new IllegalStateException("PII_KEY_V1 must decode to exactly 32 bytes (256 bits).");
        }
        this.activeKey = new SecretKeySpec(decoded, "AES");
    }

    public String encrypt(String plaintext, String aadContext) {
        if (plaintext == null || plaintext.isBlank()) {
            return null;
        }
        if (plaintext.startsWith(PREFIX)) {
            return plaintext;
        }
        try {
            byte[] iv = new byte[IV_BYTES];
            random.nextBytes(iv);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            int version = props.getPii().getActiveKeyVersion();
            cipher.init(Cipher.ENCRYPT_MODE, activeKey, new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD((aadContext + ":v" + version).getBytes(StandardCharsets.UTF_8));
            byte[] ct = cipher.doFinal(plaintext.getBytes(StandardCharsets.UTF_8));
            ByteBuffer bb = ByteBuffer.allocate(iv.length + ct.length);
            bb.put(iv);
            bb.put(ct);
            return PREFIX + version + ":" + Base64.getUrlEncoder().withoutPadding().encodeToString(bb.array());
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to encrypt PII field.", ex);
        }
    }

    public String decrypt(String stored, String aadContext) {
        if (stored == null || stored.isBlank()) {
            return null;
        }
        if (!stored.startsWith(PREFIX)) {
            return stored;
        }
        try {
            int colon = stored.indexOf(':', PREFIX.length());
            if (colon < 0) {
                throw new IllegalArgumentException("Invalid encrypted format");
            }
            int version = Integer.parseInt(stored.substring(PREFIX.length(), colon));
            byte[] combined = Base64.getUrlDecoder().decode(stored.substring(colon + 1));
            byte[] iv = Arrays.copyOfRange(combined, 0, IV_BYTES);
            byte[] ct = Arrays.copyOfRange(combined, IV_BYTES, combined.length);
            Cipher cipher = Cipher.getInstance("AES/GCM/NoPadding");
            cipher.init(Cipher.DECRYPT_MODE, activeKey, new GCMParameterSpec(TAG_BITS, iv));
            cipher.updateAAD((aadContext + ":v" + version).getBytes(StandardCharsets.UTF_8));
            return new String(cipher.doFinal(ct), StandardCharsets.UTF_8);
        } catch (Exception ex) {
            throw new IllegalStateException("Failed to decrypt PII field.", ex);
        }
    }

    public static String maskLast4(String last4) {
        if (last4 == null || last4.isBlank()) return "";
        String digits = last4.replaceAll("\\D", "");
        if (digits.length() <= 4) return digits;
        return digits.substring(digits.length() - 4);
    }

    public static String maskUpi(String upi) {
        if (upi == null || upi.isBlank()) return "";
        int at = upi.lastIndexOf('@');
        if (at <= 0) return "••••";
        return upi.charAt(0) + "•••" + upi.substring(at);
    }

    public static String maskIfsc(String ifsc) {
        if (ifsc == null || ifsc.isBlank()) return "";
        String trimmed = ifsc.trim().toUpperCase();
        if (trimmed.length() <= 4) return "••••";
        return trimmed.substring(0, 4) + "•••" + trimmed.substring(trimmed.length() - 2);
    }
}
