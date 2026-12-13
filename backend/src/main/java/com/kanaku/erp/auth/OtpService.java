package com.kanaku.erp.auth;

import com.kanaku.erp.config.AppProperties;
import com.kanaku.erp.entity.OtpChallengeEntity;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.OtpChallengeRepository;
import com.kanaku.erp.security.HashUtils;
import com.kanaku.erp.util.PhoneNormalizer;
import java.security.SecureRandom;
import java.time.Instant;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.regex.Pattern;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class OtpService {

    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$");

    private final OtpChallengeRepository otpRepo;
    private final OtpDispatcher dispatcher;
    private final AppProperties props;
    private final Environment env;
    private final SecureRandom random = new SecureRandom();

    public OtpService(
            OtpChallengeRepository otpRepo,
            OtpDispatcher dispatcher,
            AppProperties props,
            Environment env) {
        this.otpRepo = otpRepo;
        this.dispatcher = dispatcher;
        this.props = props;
        this.env = env;
    }

    public record SendResult(String phoneE164, String email, int expiresInSeconds, int cooldownSeconds, String devOtp) {}

    @Transactional
    public SendResult sendEmailOtp(String rawEmail, String realm, String purpose, String expectedRole, String ip, String userAgent) {
        String email = normalizeEmail(rawEmail);
        String normRealm = "staff".equalsIgnoreCase(realm) ? "staff" : "user";
        String normPurpose = normalizePurpose(purpose);
        String normRole = expectedRole != null && !expectedRole.isBlank() ? expectedRole.trim().toUpperCase(Locale.ROOT) : null;

        Instant now = Instant.now();
        Instant windowStart = now.minusSeconds(props.getOtp().getRateLimitWindowSeconds());
        long recentCount = otpRepo.countByEmailIgnoreCaseAndRealmAndCreatedAtAfter(email, normRealm, windowStart);
        if (recentCount >= props.getOtp().getRateLimitPerWindow()) {
            throw new ApiException.RateLimited("Too many OTP requests. Please wait before trying again.");
        }

        otpRepo.findTopByEmailIgnoreCaseAndRealmAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(email, normRealm, normPurpose)
                .ifPresent(latest -> {
                    Instant cooldownEnd = latest.getCreatedAt().plusSeconds(props.getOtp().getCooldownSeconds());
                    if (cooldownEnd.isAfter(now)) {
                        throw new ApiException.RateLimited("Please wait " + props.getOtp().getCooldownSeconds() + " seconds before requesting another OTP.");
                    }
                });

        // Invalidate any previous unconsumed OTP challenges for this email/realm/purpose
        List<OtpChallengeEntity> previous = otpRepo.findByEmailIgnoreCaseAndRealmAndPurposeAndConsumedAtIsNull(email, normRealm, normPurpose);
        for (OtpChallengeEntity prev : previous) {
            prev.setConsumedAt(now);
        }
        if (!previous.isEmpty()) {
            otpRepo.saveAll(previous);
        }

        String code = String.format("%06d", random.nextInt(1_000_000));
        String salt = HashUtils.randomHex(16);
        String hash = HashUtils.sha256Hex(props.getOtp().getPepper() + ":" + salt + ":" + code);

        OtpChallengeEntity challenge = new OtpChallengeEntity();
        challenge.setEmail(email);
        challenge.setRealm(normRealm);
        challenge.setPurpose(normPurpose);
        challenge.setExpectedRole(normRole);
        challenge.setOtpSalt(salt);
        challenge.setOtpHash(hash);
        challenge.setMaxAttempts(props.getOtp().getMaxAttempts());
        challenge.setExpiresAt(now.plusSeconds(props.getOtp().getTtlSeconds()));
        challenge.setIp(ip);
        challenge.setUserAgent(userAgent);
        otpRepo.save(challenge);

        dispatcher.sendEmailOtp(email, code);

        boolean isProd = Arrays.asList(env.getActiveProfiles()).contains("prod");
        String devOtp = (!isProd && !dispatcher.shouldSendRealEmail() && props.getSecurity().isDemoAuthEnabled())
                ? code : null;

        return new SendResult(null, email, props.getOtp().getTtlSeconds(), props.getOtp().getCooldownSeconds(), devOtp);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public void verifyEmailOtp(String rawEmail, String realm, String purpose, String expectedRole, String code) {
        if (code == null || !code.trim().matches("^\\d{6}$")) {
            throw new ApiException.BadRequest("Enter a valid 6-digit OTP.");
        }
        String email = normalizeEmail(rawEmail);
        String normRealm = "staff".equalsIgnoreCase(realm) ? "staff" : "user";
        String normPurpose = normalizePurpose(purpose);

        OtpChallengeEntity challenge = otpRepo
                .findTopByEmailIgnoreCaseAndRealmAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(email, normRealm, normPurpose)
                .orElseThrow(() -> new ApiException.Unauthorized("No active OTP found. Request a new OTP."));

        Instant now = Instant.now();
        if (challenge.getExpiresAt().isBefore(now)) {
            throw new ApiException.Unauthorized("OTP has expired. Request a new OTP.");
        }
        if (challenge.getAttempts() >= challenge.getMaxAttempts()) {
            throw new ApiException.RateLimited("Maximum OTP attempts exceeded. Request a new OTP.");
        }
        if (expectedRole != null && !expectedRole.isBlank() && challenge.getExpectedRole() != null
                && !challenge.getExpectedRole().equalsIgnoreCase(expectedRole.trim())) {
            throw new ApiException.Forbidden("OTP challenge does not match the selected login role.");
        }

        String candidateHash = HashUtils.sha256Hex(props.getOtp().getPepper() + ":" + challenge.getOtpSalt() + ":" + code.trim());
        if (!HashUtils.constantTimeEquals(candidateHash, challenge.getOtpHash())) {
            challenge.setAttempts(challenge.getAttempts() + 1);
            otpRepo.save(challenge);
            throw new ApiException.Unauthorized("Invalid OTP.");
        }

        challenge.setConsumedAt(now);
        otpRepo.save(challenge);
    }

    @Transactional
    public SendResult sendOtp(String rawPhone, String realm, String purpose, String ip, String userAgent) {
        String phone = PhoneNormalizer.normalizeIndianE164(rawPhone);
        String normRealm = "staff".equalsIgnoreCase(realm) ? "staff" : "user";
        String normPurpose = normalizePurpose(purpose);

        Instant now = Instant.now();
        Instant windowStart = now.minusSeconds(props.getOtp().getRateLimitWindowSeconds());
        long recentCount = otpRepo.countByPhoneE164AndRealmAndCreatedAtAfter(phone, normRealm, windowStart);
        if (recentCount >= props.getOtp().getRateLimitPerWindow()) {
            throw new ApiException.RateLimited("Too many OTP requests. Please wait before trying again.");
        }

        otpRepo.findTopByPhoneE164AndRealmAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(phone, normRealm, normPurpose)
                .ifPresent(latest -> {
                    Instant cooldownEnd = latest.getCreatedAt().plusSeconds(props.getOtp().getCooldownSeconds());
                    if (cooldownEnd.isAfter(now)) {
                        throw new ApiException.RateLimited("Please wait " + props.getOtp().getCooldownSeconds() + " seconds before requesting another OTP.");
                    }
                });

        List<OtpChallengeEntity> previous = otpRepo.findByPhoneE164AndRealmAndPurposeAndConsumedAtIsNull(phone, normRealm, normPurpose);
        for (OtpChallengeEntity prev : previous) {
            prev.setConsumedAt(now);
        }
        if (!previous.isEmpty()) {
            otpRepo.saveAll(previous);
        }

        String code = String.format("%06d", random.nextInt(1_000_000));
        String salt = HashUtils.randomHex(16);
        String hash = HashUtils.sha256Hex(props.getOtp().getPepper() + ":" + salt + ":" + code);

        OtpChallengeEntity challenge = new OtpChallengeEntity();
        challenge.setPhoneE164(phone);
        challenge.setRealm(normRealm);
        challenge.setPurpose(normPurpose);
        challenge.setOtpSalt(salt);
        challenge.setOtpHash(hash);
        challenge.setMaxAttempts(props.getOtp().getMaxAttempts());
        challenge.setExpiresAt(now.plusSeconds(props.getOtp().getTtlSeconds()));
        challenge.setIp(ip);
        challenge.setUserAgent(userAgent);
        otpRepo.save(challenge);

        dispatcher.sendSms(phone, code);

        boolean isProd = Arrays.asList(env.getActiveProfiles()).contains("prod");
        String devOtp = (!isProd && "test".equalsIgnoreCase(props.getOtp().getProvider()) && props.getSecurity().isDemoAuthEnabled())
                ? code : null;

        return new SendResult(phone, null, props.getOtp().getTtlSeconds(), props.getOtp().getCooldownSeconds(), devOtp);
    }

    @Transactional(noRollbackFor = ApiException.class)
    public void verifyOtp(String rawPhone, String realm, String purpose, String code) {
        if (code == null || !code.trim().matches("^\\d{6}$")) {
            throw new ApiException.BadRequest("Enter a valid 6-digit OTP.");
        }
        String phone = PhoneNormalizer.normalizeIndianE164(rawPhone);
        String normRealm = "staff".equalsIgnoreCase(realm) ? "staff" : "user";
        String normPurpose = normalizePurpose(purpose);

        OtpChallengeEntity challenge = otpRepo
                .findTopByPhoneE164AndRealmAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(phone, normRealm, normPurpose)
                .orElseThrow(() -> new ApiException.Unauthorized("No active OTP found. Request a new OTP."));

        Instant now = Instant.now();
        if (challenge.getExpiresAt().isBefore(now)) {
            throw new ApiException.Unauthorized("OTP has expired. Request a new OTP.");
        }
        if (challenge.getAttempts() >= challenge.getMaxAttempts()) {
            throw new ApiException.RateLimited("Maximum OTP attempts exceeded. Request a new OTP.");
        }

        String candidateHash = HashUtils.sha256Hex(props.getOtp().getPepper() + ":" + challenge.getOtpSalt() + ":" + code.trim());
        if (!HashUtils.constantTimeEquals(candidateHash, challenge.getOtpHash())) {
            challenge.setAttempts(challenge.getAttempts() + 1);
            otpRepo.save(challenge);
            throw new ApiException.Unauthorized("Invalid OTP.");
        }

        challenge.setConsumedAt(now);
        otpRepo.save(challenge);
    }

    public static String normalizeEmail(String rawEmail) {
        if (rawEmail == null || rawEmail.isBlank()) {
            throw new ApiException.BadRequest("Enter a valid email address.");
        }
        String normalized = rawEmail.trim().toLowerCase(Locale.ROOT);
        if (!EMAIL_PATTERN.matcher(normalized).matches()) {
            throw new ApiException.BadRequest("Enter a valid email address.");
        }
        return normalized;
    }

    private String normalizePurpose(String purpose) {
        return switch (purpose == null ? "login" : purpose.toLowerCase(Locale.ROOT)) {
            case "register", "reset" -> purpose.toLowerCase(Locale.ROOT);
            default -> "login";
        };
    }
}
