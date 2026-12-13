package com.kanaku.erp.auth;

import com.kanaku.erp.auth.AuthDtos.*;
import com.kanaku.erp.config.AppProperties;
import com.kanaku.erp.entity.*;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.*;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.security.HashUtils;
import com.kanaku.erp.security.JwtService;
import com.kanaku.erp.security.KanakuPrincipal;
import com.kanaku.erp.util.PhoneNormalizer;
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.*;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AuthService {

    private final UserRepository userRepo;
    private final StaffMemberRepository staffRepo;
    private final RoleRepository roleRepo;
    private final UserRoleRepository userRoleRepo;
    private final StaffRoleRepository staffRoleRepo;
    private final RolePermissionRepository rolePermRepo;
    private final RefreshTokenRepository refreshRepo;
    private final PasswordResetTokenRepository resetRepo;
    private final AuthEventRepository authEventRepo;
    private final SubscriptionAccountRepository subAccountRepo;
    private final DiscountRepository discountRepo;
    private final OtpService otpService;
    private final JwtService jwtService;
    private final PasswordEncoder passwordEncoder;
    private final AccessGuard accessGuard;
    private final AppProperties props;

    public AuthService(
            UserRepository userRepo,
            StaffMemberRepository staffRepo,
            RoleRepository roleRepo,
            UserRoleRepository userRoleRepo,
            StaffRoleRepository staffRoleRepo,
            RolePermissionRepository rolePermRepo,
            RefreshTokenRepository refreshRepo,
            PasswordResetTokenRepository resetRepo,
            AuthEventRepository authEventRepo,
            SubscriptionAccountRepository subAccountRepo,
            DiscountRepository discountRepo,
            OtpService otpService,
            JwtService jwtService,
            PasswordEncoder passwordEncoder,
            AccessGuard accessGuard,
            AppProperties props) {
        this.userRepo = userRepo;
        this.staffRepo = staffRepo;
        this.roleRepo = roleRepo;
        this.userRoleRepo = userRoleRepo;
        this.staffRoleRepo = staffRoleRepo;
        this.rolePermRepo = rolePermRepo;
        this.refreshRepo = refreshRepo;
        this.resetRepo = resetRepo;
        this.authEventRepo = authEventRepo;
        this.subAccountRepo = subAccountRepo;
        this.discountRepo = discountRepo;
        this.otpService = otpService;
        this.jwtService = jwtService;
        this.passwordEncoder = passwordEncoder;
        this.accessGuard = accessGuard;
        this.props = props;
    }

    public OtpSendResponse sendOtp(OtpSendRequest req, String ip, String ua) {
        if (req.email() != null && !req.email().isBlank()) {
            String email = OtpService.normalizeEmail(req.email());
            String expRole = req.expectedRole() != null ? req.expectedRole().trim().toUpperCase(Locale.ROOT) : "";
            String realm = "EMPLOYEE".equals(expRole) || "staff".equalsIgnoreCase(req.realm()) ? "staff" : "user";
            validateEmailOtpEligibility(email, realm, expRole);
            var res = otpService.sendEmailOtp(email, realm, req.purpose(), expRole, ip, ua);
            logAuthEvent(null, null, realm, null, "EMAIL_OTP_SENT", ip, ua, "role=" + expRole);
            return new OtpSendResponse(true, null, res.email(), res.expiresInSeconds(), res.cooldownSeconds(), res.devOtp());
        }
        if (req.phone() == null || req.phone().isBlank()) {
            throw new ApiException.BadRequest("Provide an email address or mobile number.");
        }
        var res = otpService.sendOtp(req.phone(), req.realm(), req.purpose(), ip, ua);
        logAuthEvent(null, null, req.realm(), res.phoneE164(), "OTP_SENT", ip, ua, null);
        return new OtpSendResponse(true, res.phoneE164(), null, res.expiresInSeconds(), res.cooldownSeconds(), res.devOtp());
    }

    @Transactional
    public AuthTokensResponse verifyOtpAndLogin(OtpVerifyRequest req, String ip, String ua) {
        if (req.email() != null && !req.email().isBlank()) {
            String email = OtpService.normalizeEmail(req.email());
            String expRole = req.expectedRole() != null ? req.expectedRole().trim().toUpperCase(Locale.ROOT) : "";
            String realm = "EMPLOYEE".equals(expRole) || "staff".equalsIgnoreCase(req.realm()) ? "staff" : "user";
            otpService.verifyEmailOtp(email, realm, "login", expRole, req.otp());

            if ("staff".equals(realm)) {
                StaffMemberEntity staff = staffRepo.findByEmailIgnoreCase(email)
                        .orElseThrow(() -> new ApiException.Unauthorized("No employee account is linked to this email."));
                if (!staff.isActive()) {
                    throw new ApiException.Forbidden("Employee account is inactive.");
                }
                if (staff.getLockedUntil() != null && staff.getLockedUntil().isAfter(Instant.now())) {
                    throw new ApiException.RateLimited("Account is temporarily locked.");
                }
                staff.setFailedLoginAttempts(0);
                staff.setLockedUntil(null);
                staffRepo.save(staff);
                AuthTokensResponse res = issueTokensForStaff(staff, ip, ua);
                verifyExpectedPortalRole(req.expectedRole(), res.user().roles(), null, staff.getId(), "staff", staff.getPhone(), ip, ua);
                logAuthEvent(null, staff.getId(), "staff", staff.getPhone(), "EMPLOYEE_EMAIL_OTP_LOGIN", ip, ua, null);
                return res;
            }

            String targetRole = "CUSTOMER".equalsIgnoreCase(req.accountType()) || "CUSTOMER".equalsIgnoreCase(req.expectedRole())
                    ? "CUSTOMER" : "OWNER";
            UserEntity user = userRepo.findByEmailIgnoreCase(email)
                    .orElseGet(() -> createUserWithEmailAndRole(email, req.displayName(), req.locale(), targetRole));
            AuthTokensResponse res = issueTokensForUser(user, ip, ua);
            verifyExpectedPortalRole(req.expectedRole(), res.user().roles(), user.getId(), null, "user", user.getPhone(), ip, ua);
            logAuthEvent(user.getId(), null, "user", user.getPhone(), "USER_EMAIL_OTP_LOGIN", ip, ua, "role=" + targetRole);
            return res;
        }

        if (req.phone() == null || req.phone().isBlank()) {
            throw new ApiException.BadRequest("Provide an email address or mobile number.");
        }
        String realm = "staff".equalsIgnoreCase(req.realm()) ? "staff" : "user";
        otpService.verifyOtp(req.phone(), realm, "login", req.otp());
        String phone = PhoneNormalizer.normalizeIndianE164(req.phone());

        if ("staff".equals(realm)) {
            StaffMemberEntity staff = staffRepo.findByPhone(phone)
                    .orElseThrow(() -> new ApiException.Unauthorized("No staff account is linked to this mobile number."));
            if (!staff.isActive()) {
                throw new ApiException.Forbidden("Staff account is inactive.");
            }
            if (staff.getLockedUntil() != null && staff.getLockedUntil().isAfter(Instant.now())) {
                throw new ApiException.RateLimited("Staff account is temporarily locked.");
            }
            staff.setFailedLoginAttempts(0);
            staff.setLockedUntil(null);
            staffRepo.save(staff);
            AuthTokensResponse res = issueTokensForStaff(staff, ip, ua);
            verifyExpectedPortalRole(req.expectedRole(), res.user().roles(), null, staff.getId(), "staff", phone, ip, ua);
            logAuthEvent(null, staff.getId(), "staff", phone, "STAFF_OTP_LOGIN", ip, ua, null);
            return res;
        }

        String targetRole = "CUSTOMER".equalsIgnoreCase(req.accountType()) || "CUSTOMER".equalsIgnoreCase(req.expectedRole())
                ? "CUSTOMER" : "OWNER";
        UserEntity user = userRepo.findByPhone(phone)
                .orElseGet(() -> createUserWithRole(phone, req.displayName(), null, null, req.locale(), targetRole));
        AuthTokensResponse res = issueTokensForUser(user, ip, ua);
        verifyExpectedPortalRole(req.expectedRole(), res.user().roles(), user.getId(), null, "user", phone, ip, ua);
        logAuthEvent(user.getId(), null, "user", phone, "OWNER_OTP_LOGIN", ip, ua, null);
        return res;
    }

    @Transactional
    public AuthTokensResponse registerOwner(OwnerRegisterRequest req, String ip, String ua) {
        otpService.verifyOtp(req.phone(), "user", "register", req.otp());
        String phone = PhoneNormalizer.normalizeIndianE164(req.phone());
        if (userRepo.existsByPhone(phone)) {
            throw new ApiException.Conflict("An account with this mobile number already exists.");
        }
        String hashedPassword = (req.password() != null && !req.password().isBlank())
                ? passwordEncoder.encode(req.password()) : null;
        String targetRole = "CUSTOMER".equalsIgnoreCase(req.accountType()) ? "CUSTOMER" : "OWNER";
        UserEntity user = createUserWithRole(phone, req.displayName().trim(), req.email(), hashedPassword, req.locale(), targetRole);
        logAuthEvent(user.getId(), null, "user", phone, "OWNER_REGISTER", ip, ua, "role=" + targetRole);
        return issueTokensForUser(user, ip, ua);
    }

    @Transactional
    public AuthTokensResponse loginOwnerWithPassword(OwnerLoginRequest req, String ip, String ua) {
        String id = req.identifier().trim();
        Optional<UserEntity> found = id.contains("@")
                ? userRepo.findByEmailIgnoreCase(id)
                : userRepo.findByPhone(PhoneNormalizer.normalizeIndianE164(id));
        UserEntity user = found.orElseThrow(() -> new ApiException.Unauthorized("Invalid credentials."));
        if (user.getPasswordHash() == null || !passwordEncoder.matches(req.password(), user.getPasswordHash())) {
            logAuthEvent(user.getId(), null, "user", user.getPhone(), "OWNER_LOGIN_FAILED", ip, ua, null);
            throw new ApiException.Unauthorized("Invalid credentials.");
        }
        AuthTokensResponse res = issueTokensForUser(user, ip, ua);
        verifyExpectedPortalRole(req.expectedRole(), res.user().roles(), user.getId(), null, "user", user.getPhone(), ip, ua);
        logAuthEvent(user.getId(), null, "user", user.getPhone(), "OWNER_PASSWORD_LOGIN", ip, ua, null);
        return res;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthTokensResponse loginStaff(StaffLoginRequest req, String ip, String ua) {
        String email = req.email().trim().toLowerCase(Locale.ROOT);
        StaffMemberEntity staff = staffRepo.findByEmailIgnoreCase(email)
                .orElseThrow(() -> new ApiException.Unauthorized("Invalid email or password."));

        if (!staff.isActive()) {
            throw new ApiException.Forbidden("This staff account has been deactivated.");
        }

        Instant now = Instant.now();
        if (staff.getLockedUntil() != null && staff.getLockedUntil().isAfter(now)) {
            throw new ApiException.RateLimited("Account temporarily locked due to failed attempts. Try again later.");
        }

        if (staff.getPasswordHash() == null || !passwordEncoder.matches(req.password(), staff.getPasswordHash())) {
            int attempts = staff.getFailedLoginAttempts() + 1;
            staff.setFailedLoginAttempts(attempts);
            if (attempts >= props.getSecurity().getStaffMaxFailedAttempts()) {
                staff.setLockedUntil(now.plus(props.getSecurity().getStaffLockoutMinutes(), ChronoUnit.MINUTES));
            }
            staffRepo.save(staff);
            logAuthEvent(null, staff.getId(), "staff", staff.getPhone(), "STAFF_LOGIN_FAILED", ip, ua, "attempts=" + attempts);
            throw new ApiException.Unauthorized("Invalid email or password.");
        }

        staff.setFailedLoginAttempts(0);
        staff.setLockedUntil(null);
        staffRepo.save(staff);
        AuthTokensResponse res = issueTokensForStaff(staff, ip, ua);
        verifyExpectedPortalRole(req.expectedRole(), res.user().roles(), null, staff.getId(), "staff", staff.getPhone(), ip, ua);
        logAuthEvent(null, staff.getId(), "staff", staff.getPhone(), "STAFF_LOGIN", ip, ua, null);
        return res;
    }

    @Transactional(noRollbackFor = ApiException.class)
    public AuthTokensResponse refresh(RefreshRequest req, String ip, String ua) {
        String tokenHash = HashUtils.sha256Hex(req.refreshToken().trim());
        RefreshTokenEntity existing = refreshRepo.findByTokenHash(tokenHash)
                .orElseThrow(() -> new ApiException.Unauthorized("Invalid refresh token."));

        Instant now = Instant.now();
        if (existing.getRevokedAt() != null) {
            // Token reuse detected -> revoke entire token family
            List<RefreshTokenEntity> familyTokens = refreshRepo.findByFamilyIdAndRevokedAtIsNull(existing.getFamilyId());
            for (RefreshTokenEntity ft : familyTokens) {
                ft.setRevokedAt(now);
            }
            existing.setReuseDetectedAt(now);
            refreshRepo.save(existing);
            refreshRepo.saveAll(familyTokens);
            logAuthEvent(existing.getUserId(), existing.getStaffId(),
                    existing.getUserId() != null ? "user" : "staff",
                    null, "REFRESH_REUSE_DETECTED", ip, ua, "family=" + existing.getFamilyId());
            throw new ApiException.Unauthorized("Refresh token reuse detected. Please sign in again.");
        }

        if (existing.getExpiresAt().isBefore(now)) {
            existing.setRevokedAt(now);
            refreshRepo.save(existing);
            throw new ApiException.Unauthorized("Session expired. Please sign in again.");
        }

        // Rotate refresh token
        String newOpaque = HashUtils.randomOpaqueToken();
        RefreshTokenEntity next = new RefreshTokenEntity();
        next.setUserId(existing.getUserId());
        next.setStaffId(existing.getStaffId());
        next.setTokenHash(HashUtils.sha256Hex(newOpaque));
        next.setFamilyId(existing.getFamilyId());
        next.setIssuedAt(now);
        next.setExpiresAt(now.plus(props.getJwt().getRefreshTtlDays(), ChronoUnit.DAYS));
        next.setIp(ip);
        next.setUserAgent(ua);
        next = refreshRepo.save(next);

        existing.setRevokedAt(now);
        existing.setReplacedById(next.getId());
        refreshRepo.save(existing);

        if (existing.getUserId() != null) {
            UserEntity user = userRepo.findById(existing.getUserId())
                    .orElseThrow(() -> new ApiException.Unauthorized("Account not found."));
            return buildTokensResponseForUser(user, newOpaque);
        } else {
            StaffMemberEntity staff = staffRepo.findById(existing.getStaffId())
                    .orElseThrow(() -> new ApiException.Unauthorized("Staff account not found."));
            if (!staff.isActive()) {
                throw new ApiException.Forbidden("Staff account is inactive.");
            }
            return buildTokensResponseForStaff(staff, newOpaque);
        }
    }

    @Transactional
    public void logout(LogoutRequest req) {
        if (req != null && req.refreshToken() != null && !req.refreshToken().isBlank()) {
            String hash = HashUtils.sha256Hex(req.refreshToken().trim());
            refreshRepo.findByTokenHash(hash).ifPresent(rt -> {
                rt.setRevokedAt(Instant.now());
                refreshRepo.save(rt);
            });
            return;
        }
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Instant now = Instant.now();
        if ("user".equals(p.realm())) {
            List<RefreshTokenEntity> active = refreshRepo.findByUserIdAndRevokedAtIsNull(p.actorId());
            active.forEach(t -> t.setRevokedAt(now));
            refreshRepo.saveAll(active);
        } else {
            List<RefreshTokenEntity> active = refreshRepo.findByStaffIdAndRevokedAtIsNull(p.actorId());
            active.forEach(t -> t.setRevokedAt(now));
            refreshRepo.saveAll(active);
        }
    }

    @Transactional
    public Map<String, Object> requestPasswordReset(PasswordResetRequest req, String ip, String ua) {
        String id = req.phoneOrEmail().trim();
        String realm = "staff".equalsIgnoreCase(req.realm()) ? "staff" : "user";
        if (!id.contains("@")) {
            var res = otpService.sendOtp(id, realm, "reset", ip, ua);
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("method", "otp");
            out.put("sent", true);
            out.put("expiresInSeconds", res.expiresInSeconds());
            if (res.devOtp() != null) out.put("devOtp", res.devOtp());
            return out;
        }
        // Email-based reset token (stored hashed; never leaks whether email exists)
        String rawToken = HashUtils.randomOpaqueToken();
        if ("staff".equals(realm)) {
            staffRepo.findByEmailIgnoreCase(id).ifPresent(staff -> {
                PasswordResetTokenEntity prt = new PasswordResetTokenEntity();
                prt.setStaffId(staff.getId());
                prt.setTokenHash(HashUtils.sha256Hex(rawToken));
                prt.setExpiresAt(Instant.now().plus(30, ChronoUnit.MINUTES));
                resetRepo.save(prt);
            });
        } else {
            userRepo.findByEmailIgnoreCase(id).ifPresent(user -> {
                PasswordResetTokenEntity prt = new PasswordResetTokenEntity();
                prt.setUserId(user.getId());
                prt.setTokenHash(HashUtils.sha256Hex(rawToken));
                prt.setExpiresAt(Instant.now().plus(30, ChronoUnit.MINUTES));
                resetRepo.save(prt);
            });
        }
        return Map.of("method", "email", "sent", true);
    }

    @Transactional
    public void confirmPasswordReset(PasswordResetConfirmRequest req) {
        String encoded = passwordEncoder.encode(req.newPassword());
        if (req.token() != null && !req.token().isBlank()) {
            String hash = HashUtils.sha256Hex(req.token().trim());
            PasswordResetTokenEntity prt = resetRepo.findByTokenHash(hash)
                    .orElseThrow(() -> new ApiException.BadRequest("Invalid or expired reset token."));
            if (prt.getUsedAt() != null || prt.getExpiresAt().isBefore(Instant.now())) {
                throw new ApiException.BadRequest("Reset token has expired or already been used.");
            }
            if (prt.getUserId() != null) {
                UserEntity user = userRepo.findById(prt.getUserId()).orElseThrow();
                user.setPasswordHash(encoded);
                userRepo.save(user);
            } else if (prt.getStaffId() != null) {
                StaffMemberEntity staff = staffRepo.findById(prt.getStaffId()).orElseThrow();
                staff.setPasswordHash(encoded);
                staff.setFailedLoginAttempts(0);
                staff.setLockedUntil(null);
                staffRepo.save(staff);
            }
            prt.setUsedAt(Instant.now());
            resetRepo.save(prt);
            return;
        }
        if (req.phone() == null || req.otp() == null) {
            throw new ApiException.BadRequest("Provide either a reset token or phone + OTP.");
        }
        String realm = "staff".equalsIgnoreCase(req.realm()) ? "staff" : "user";
        otpService.verifyOtp(req.phone(), realm, "reset", req.otp());
        String phone = PhoneNormalizer.normalizeIndianE164(req.phone());
        if ("staff".equals(realm)) {
            StaffMemberEntity staff = staffRepo.findByPhone(phone)
                    .orElseThrow(() -> new ApiException.NotFound("Staff account not found."));
            staff.setPasswordHash(encoded);
            staff.setFailedLoginAttempts(0);
            staff.setLockedUntil(null);
            staffRepo.save(staff);
        } else {
            UserEntity user = userRepo.findByPhone(phone)
                    .orElseThrow(() -> new ApiException.NotFound("Owner account not found."));
            user.setPasswordHash(encoded);
            userRepo.save(user);
        }
    }

    public ActorProfile currentProfile() {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        return new ActorProfile(
                String.valueOf(p.actorId()),
                p.realm(),
                p.effectiveOwnerUserId() != null ? String.valueOf(p.effectiveOwnerUserId()) : null,
                p.displayName(),
                p.phone(),
                p.email(),
                p.roles(),
                p.permissions()
        );
    }

    @Transactional
    public ActorProfile updateProfile(UpdateProfileRequest req) {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        if ("staff".equals(p.realm())) {
            StaffMemberEntity staff = staffRepo.findById(p.actorId())
                    .orElseThrow(() -> new ApiException.NotFound("Staff account not found."));
            if (req.displayName() != null && !req.displayName().isBlank()) {
                staff.setDisplayName(req.displayName().trim());
            }
            staffRepo.save(staff);
            return new ActorProfile(
                    String.valueOf(staff.getId()), "staff",
                    staff.getOwnerUserId() != null ? String.valueOf(staff.getOwnerUserId()) : null,
                    staff.getDisplayName(), staff.getPhone(), staff.getEmail(),
                    p.roles(), p.permissions()
            );
        } else {
            UserEntity user = userRepo.findById(p.actorId())
                    .orElseThrow(() -> new ApiException.NotFound("Owner account not found."));
            if (req.displayName() != null && !req.displayName().isBlank()) {
                user.setDisplayName(req.displayName().trim());
            }
            if (req.email() != null) {
                user.setEmail(req.email().isBlank() ? null : req.email().trim().toLowerCase(Locale.ROOT));
            }
            if (req.locale() != null && !req.locale().isBlank()) {
                user.setLocale(req.locale().trim().toLowerCase(Locale.ROOT));
            }
            userRepo.save(user);
            return new ActorProfile(
                    String.valueOf(user.getId()), "user", String.valueOf(user.getId()),
                    user.getDisplayName(), user.getPhone(), user.getEmail(),
                    p.roles(), p.permissions()
            );
        }
    }

    private UserEntity createUserWithEmailAndRole(String email, String displayName, String locale, String roleCode) {
        UserEntity user = new UserEntity();
        user.setEmail(email);
        String defaultName = email.substring(0, email.indexOf('@'));
        user.setDisplayName(displayName != null && !displayName.isBlank() ? displayName.trim() : defaultName);
        user.setLocale(locale != null && !locale.isBlank() ? locale : "en");
        String referralCode = "KNK-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase(Locale.ROOT);
        user.setReferralCode(referralCode);
        user = userRepo.save(user);

        final Long userId = user.getId();
        roleRepo.findByCode(roleCode).ifPresent(role -> {
            UserRoleEntity ur = new UserRoleEntity();
            ur.setUserId(userId);
            ur.setRoleId(role.getId());
            userRoleRepo.save(ur);
        });

        if ("OWNER".equals(roleCode)) {
            SubscriptionAccountEntity account = new SubscriptionAccountEntity();
            account.setOwnerUserId(userId);
            account.setReferralCode(referralCode);
            subAccountRepo.save(account);

            DiscountEntity refDiscount = new DiscountEntity();
            refDiscount.setCode(referralCode);
            refDiscount.setKind("percent");
            refDiscount.setValue(new BigDecimal("10.00"));
            refDiscount.setActive(true);
            refDiscount.setReferralOwnerUserId(userId);
            discountRepo.save(refDiscount);
        }
        return user;
    }

    private void validateEmailOtpEligibility(String email, String realm, String expRole) {
        if (!expRole.isBlank() && !expRole.equals("CUSTOMER") && !expRole.equals("EMPLOYEE") && !expRole.equals("OWNER")) {
            throw new ApiException.Forbidden("Email OTP login is only enabled for Customer, Employee, and Boat Owner portals.");
        }
        if ("staff".equals(realm) || "EMPLOYEE".equals(expRole)) {
            StaffMemberEntity staff = staffRepo.findByEmailIgnoreCase(email)
                    .orElseThrow(() -> new ApiException.Unauthorized("No employee account is registered with this email."));
            if (!staff.isActive()) {
                throw new ApiException.Forbidden("Employee account is inactive.");
            }
            List<Long> roleIds = staffRoleRepo.findByStaffIdAndRevokedAtIsNull(staff.getId())
                    .stream().map(StaffRoleEntity::getRoleId).toList();
            List<String> roles = roleIds.isEmpty() ? List.of() : roleRepo.findAllById(roleIds).stream().map(RoleEntity::getCode).toList();
            if (!roles.contains("EMPLOYEE")) {
                throw new ApiException.Forbidden("This email is not registered as an Employee account.");
            }
        } else if (!expRole.isBlank()) {
            userRepo.findByEmailIgnoreCase(email).ifPresent(existing -> {
                List<Long> roleIds = userRoleRepo.findByUserIdAndRevokedAtIsNull(existing.getId())
                        .stream().map(UserRoleEntity::getRoleId).toList();
                List<String> roles = roleIds.isEmpty() ? List.of("OWNER") : roleRepo.findAllById(roleIds).stream().map(RoleEntity::getCode).toList();
                if (!roles.contains(expRole)) {
                    throw new ApiException.Forbidden("This email is not authorized for the selected portal.");
                }
            });
        }
    }

    private UserEntity createUserWithRole(String phone, String displayName, String email, String passwordHash, String locale, String roleCode) {
        UserEntity user = new UserEntity();
        user.setPhone(phone);
        String defaultPrefix = "CUSTOMER".equals(roleCode) ? "Customer " : "Owner ";
        user.setDisplayName(displayName != null && !displayName.isBlank() ? displayName : defaultPrefix + phone.substring(phone.length() - 4));
        user.setEmail(email != null && !email.isBlank() ? email.trim().toLowerCase(Locale.ROOT) : null);
        user.setPasswordHash(passwordHash);
        user.setLocale(locale != null && !locale.isBlank() ? locale : "en");
        String referralCode = "KNK-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase(Locale.ROOT);
        user.setReferralCode(referralCode);
        user = userRepo.save(user);

        final Long userId = user.getId();
        roleRepo.findByCode(roleCode).ifPresent(role -> {
            UserRoleEntity ur = new UserRoleEntity();
            ur.setUserId(userId);
            ur.setRoleId(role.getId());
            userRoleRepo.save(ur);
        });

        if ("OWNER".equals(roleCode)) {
            SubscriptionAccountEntity account = new SubscriptionAccountEntity();
            account.setOwnerUserId(userId);
            account.setReferralCode(referralCode);
            subAccountRepo.save(account);

            DiscountEntity refDiscount = new DiscountEntity();
            refDiscount.setCode(referralCode);
            refDiscount.setKind("percent");
            refDiscount.setValue(new BigDecimal("10.00"));
            refDiscount.setActive(true);
            refDiscount.setReferralOwnerUserId(userId);
            discountRepo.save(refDiscount);
        }

        return user;
    }

    private void verifyExpectedPortalRole(
            String expectedRole,
            List<String> actualRoles,
            Long userId,
            Long staffId,
            String realm,
            String phone,
            String ip,
            String ua) {
        if (expectedRole == null || expectedRole.isBlank()) return;
        String exp = expectedRole.trim().toUpperCase(Locale.ROOT);
        boolean ok = switch (exp) {
            case "CUSTOMER" -> actualRoles.contains("CUSTOMER");
            case "OWNER" -> actualRoles.contains("OWNER");
            case "EMPLOYEE" -> actualRoles.contains("EMPLOYEE");
            case "STAFF" -> actualRoles.contains("STAFF");
            case "ADMIN" -> actualRoles.contains("ADMIN") || actualRoles.contains("SUPER_ADMIN");
            case "STAFF_ADMIN" -> actualRoles.contains("STAFF") || actualRoles.contains("ADMIN");
            case "SUPER_ADMIN" -> actualRoles.contains("SUPER_ADMIN");
            case "DEVELOPER" -> actualRoles.contains("DEVELOPER");
            default -> false;
        };
        if (!ok) {
            logAuthEvent(userId, staffId, realm, phone, "PORTAL_ROLE_MISMATCH", ip, ua, "expected=" + exp + ",actual=" + actualRoles);
            throw new ApiException.Forbidden("This account is not authorized for the selected portal.");
        }
    }

    private AuthTokensResponse issueTokensForUser(UserEntity user, String ip, String ua) {
        String refresh = createRefreshToken(user.getId(), null, ip, ua);
        return buildTokensResponseForUser(user, refresh);
    }

    private AuthTokensResponse issueTokensForStaff(StaffMemberEntity staff, String ip, String ua) {
        String refresh = createRefreshToken(null, staff.getId(), ip, ua);
        return buildTokensResponseForStaff(staff, refresh);
    }

    private String createRefreshToken(Long userId, Long staffId, String ip, String ua) {
        String opaque = HashUtils.randomOpaqueToken();
        Instant now = Instant.now();
        RefreshTokenEntity rt = new RefreshTokenEntity();
        rt.setUserId(userId);
        rt.setStaffId(staffId);
        rt.setTokenHash(HashUtils.sha256Hex(opaque));
        rt.setFamilyId(UUID.randomUUID().toString());
        rt.setIssuedAt(now);
        rt.setExpiresAt(now.plus(props.getJwt().getRefreshTtlDays(), ChronoUnit.DAYS));
        rt.setIp(ip);
        rt.setUserAgent(ua);
        refreshRepo.save(rt);
        return opaque;
    }

    private AuthTokensResponse buildTokensResponseForUser(UserEntity user, String refreshToken) {
        List<Long> roleIds = new ArrayList<>(userRoleRepo.findByUserIdAndRevokedAtIsNull(user.getId())
                .stream().map(UserRoleEntity::getRoleId).toList());
        List<String> roles = new ArrayList<>();
        if (roleIds.isEmpty()) {
            roles.add("OWNER");
            roleRepo.findByCode("OWNER").ifPresent(r -> roleIds.add(r.getId()));
        } else {
            roleRepo.findAllById(roleIds).forEach(r -> roles.add(r.getCode()));
        }
        Set<String> perms = roleIds.isEmpty() ? Set.of() : new HashSet<>(rolePermRepo.findPermissionCodesByRoleIds(roleIds));
        String access = jwtService.issueAccessToken(user.getId(), "user", user.getId(), roles);
        ActorProfile profile = new ActorProfile(
                String.valueOf(user.getId()), "user", String.valueOf(user.getId()),
                user.getDisplayName(), user.getPhone(), user.getEmail(), roles, perms
        );
        return new AuthTokensResponse(access, refreshToken, "Bearer", props.getJwt().getAccessTtlSeconds(), profile);
    }

    private AuthTokensResponse buildTokensResponseForStaff(StaffMemberEntity staff, String refreshToken) {
        List<Long> roleIds = new ArrayList<>(staffRoleRepo.findByStaffIdAndRevokedAtIsNull(staff.getId())
                .stream().map(StaffRoleEntity::getRoleId).toList());
        List<String> roles = new ArrayList<>();
        if (roleIds.isEmpty() && staff.getLegacyRole() != null) {
            String mapped = switch (staff.getLegacyRole().toLowerCase()) {
                case "owner" -> "ADMIN";
                case "developer" -> "DEVELOPER";
                default -> "STAFF";
            };
            roles.add(mapped);
            roleRepo.findByCode(mapped).ifPresent(r -> roleIds.add(r.getId()));
        } else {
            roleRepo.findAllById(roleIds).forEach(r -> roles.add(r.getCode()));
        }
        Set<String> perms = roleIds.isEmpty() ? Set.of() : new HashSet<>(rolePermRepo.findPermissionCodesByRoleIds(roleIds));
        String access = jwtService.issueAccessToken(staff.getId(), "staff", staff.getOwnerUserId(), roles);
        ActorProfile profile = new ActorProfile(
                String.valueOf(staff.getId()), "staff",
                staff.getOwnerUserId() != null ? String.valueOf(staff.getOwnerUserId()) : null,
                staff.getDisplayName(), staff.getPhone(), staff.getEmail(), roles, perms
        );
        return new AuthTokensResponse(access, refreshToken, "Bearer", props.getJwt().getAccessTtlSeconds(), profile);
    }

    private void logAuthEvent(Long userId, Long staffId, String realm, String phone, String event, String ip, String ua, String detail) {
        AuthEventEntity ev = new AuthEventEntity();
        ev.setUserId(userId);
        ev.setStaffId(staffId);
        ev.setRealm(realm);
        ev.setPhoneE164(phone);
        ev.setEvent(event);
        ev.setIp(ip);
        ev.setUserAgent(ua != null && ua.length() > 255 ? ua.substring(0, 255) : ua);
        ev.setDetail(detail);
        authEventRepo.save(ev);
    }
}
