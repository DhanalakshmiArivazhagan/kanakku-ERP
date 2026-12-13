package com.kanaku.erp.subscription;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kanaku.erp.config.AppProperties;
import com.kanaku.erp.entity.*;
import com.kanaku.erp.exception.ApiException;
import com.kanaku.erp.repository.*;
import com.kanaku.erp.security.AccessGuard;
import com.kanaku.erp.security.HashUtils;
import com.kanaku.erp.security.KanakuPrincipal;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import java.time.ZoneOffset;
import java.time.ZonedDateTime;
import java.util.*;
import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SubscriptionService {

    private final SubscriptionPlanRepository planRepo;
    private final SubscriptionAccountRepository accountRepo;
    private final SubscriptionRepository subRepo;
    private final DiscountRepository discountRepo;
    private final DiscountRedemptionRepository redemptionRepo;
    private final PaymentOrderRepository orderRepo;
    private final PaymentRepository paymentRepo;
    private final SubscriptionPaymentRepository subPayRepo;
    private final PaymentWebhookEventRepository webhookRepo;
    private final RefundRepository refundRepo;
    private final VesselRepository vesselRepo;
    private final DeveloperGrantRepository devGrantRepo;
    private final AccessGuard accessGuard;
    private final AppProperties props;
    private final Environment env;
    private final ObjectMapper objectMapper;

    public SubscriptionService(
            SubscriptionPlanRepository planRepo,
            SubscriptionAccountRepository accountRepo,
            SubscriptionRepository subRepo,
            DiscountRepository discountRepo,
            DiscountRedemptionRepository redemptionRepo,
            PaymentOrderRepository orderRepo,
            PaymentRepository paymentRepo,
            SubscriptionPaymentRepository subPayRepo,
            PaymentWebhookEventRepository webhookRepo,
            RefundRepository refundRepo,
            VesselRepository vesselRepo,
            DeveloperGrantRepository devGrantRepo,
            AccessGuard accessGuard,
            AppProperties props,
            Environment env,
            ObjectMapper objectMapper) {
        this.planRepo = planRepo;
        this.accountRepo = accountRepo;
        this.subRepo = subRepo;
        this.discountRepo = discountRepo;
        this.redemptionRepo = redemptionRepo;
        this.orderRepo = orderRepo;
        this.paymentRepo = paymentRepo;
        this.subPayRepo = subPayRepo;
        this.webhookRepo = webhookRepo;
        this.refundRepo = refundRepo;
        this.vesselRepo = vesselRepo;
        this.devGrantRepo = devGrantRepo;
        this.accessGuard = accessGuard;
        this.props = props;
        this.env = env;
        this.objectMapper = objectMapper;
    }

    public record CouponValidateRequest(@NotBlank String code, String planCode) {}
    public record CouponCreateRequest(@NotBlank String code, @NotBlank String kind, @NotNull BigDecimal value, Instant expiresAt, Integer usageLimit, Integer usageLimitPerUser) {}
    public record SandboxConfirmRequest(@NotNull Long vesselId, String couponCode, String planCode) {}
    public record CreateOrderRequest(@NotNull Long vesselId, String couponCode, String planCode, String idempotencyKey) {}
    public record VerifyPaymentRequest(@NotBlank String razorpayOrderId, @NotBlank String razorpayPaymentId, @NotBlank String razorpaySignature, String method) {}
    public record RefundRequest(Long amountPaise, String reason) {}

    public List<SubscriptionPlanEntity> listPlans() {
        return planRepo.findByActiveTrueOrderByPriceAsc();
    }

    @Transactional
    public Map<String, Object> getAccount() {
        accessGuard.requirePermission("subscription.read");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        if (ownerId == null) {
            throw new ApiException.Forbidden("Owner context required.");
        }
        SubscriptionAccountEntity account = accountRepo.findByOwnerUserId(ownerId)
                .orElseGet(() -> {
                    String code = "KNK-" + UUID.randomUUID().toString().replace("-", "").substring(0, 10).toUpperCase(Locale.ROOT);
                    SubscriptionAccountEntity sa = new SubscriptionAccountEntity();
                    sa.setOwnerUserId(ownerId);
                    sa.setReferralCode(code);
                    return accountRepo.save(sa);
                });
        List<SubscriptionEntity> subs = subRepo.findByOwnerUserIdOrderByCreatedAtDesc(ownerId);
        return Map.of(
                "referralCode", account.getReferralCode(),
                "subscriptions", subs
        );
    }

    public Map<String, Object> validateCoupon(String rawCode, String planCode) {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        SubscriptionPlanEntity plan = resolvePlan(planCode);
        DiscountEntity d = findValidDiscount(rawCode, ownerId);
        BigDecimal disc = computeDiscount(plan.getPrice(), d);
        return Map.of(
                "code", d.getCode(),
                "kind", d.getKind(),
                "value", d.getValue(),
                "subtotal", plan.getPrice(),
                "discount", disc,
                "total", plan.getPrice().subtract(disc)
        );
    }

    @Transactional
    public SubscriptionEntity confirmSandbox(@Valid SandboxConfirmRequest req) {
        accessGuard.requirePermission("subscription.manage");
        boolean isProd = Arrays.asList(env.getActiveProfiles()).contains("prod");
        if (isProd || !props.getBilling().isSandboxEnabled()) {
            throw new ApiException.Forbidden("Sandbox subscription confirmation is disabled in this environment.");
        }
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        VesselEntity vessel = accessGuard.requireVesselRead(req.vesselId(), "DASHBOARD");
        Instant now = Instant.now();
        if (!subRepo.findByVesselIdAndStatusAndExpiresAtAfter(vessel.getId(), "active", now).isEmpty()) {
            throw new ApiException.Conflict("This boat already has an active subscription year.");
        }

        SubscriptionPlanEntity plan = resolvePlan(req.planCode());
        DiscountEntity discount = (req.couponCode() != null && !req.couponCode().isBlank())
                ? findValidDiscount(req.couponCode(), ownerId) : null;
        BigDecimal discAmt = discount != null ? computeDiscount(plan.getPrice(), discount) : BigDecimal.ZERO;

        Instant expires = ZonedDateTime.ofInstant(now, ZoneOffset.UTC).plusMonths(plan.getDurationMonths()).toInstant();
        SubscriptionEntity sub = new SubscriptionEntity();
        sub.setOwnerUserId(ownerId);
        sub.setVesselId(vessel.getId());
        sub.setVesselNameSnapshot(vessel.getDisplayName() != null ? vessel.getDisplayName() : vessel.getName());
        sub.setPlanId(plan.getId());
        sub.setStartsAt(now);
        sub.setExpiresAt(expires);
        sub.setStatus("active");
        sub.setSubtotal(plan.getPrice());
        sub.setDiscount(discAmt);
        sub.setTotal(plan.getPrice().subtract(discAmt));
        sub.setCode(discount != null ? discount.getCode() : null);
        sub.setMode("sandbox");
        sub.setPaymentProvider("sandbox");
        sub = subRepo.save(sub);

        if (discount != null) {
            recordRedemption(discount.getId(), sub.getId(), ownerId);
        }
        return sub;
    }

    @Transactional
    public Map<String, Object> createPaymentOrder(@Valid CreateOrderRequest req) {
        accessGuard.requirePermission("subscription.manage");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        VesselEntity vessel = accessGuard.requireVesselRead(req.vesselId(), "DASHBOARD");

        if (req.idempotencyKey() != null && !req.idempotencyKey().isBlank()) {
            var existing = orderRepo.findByIdempotencyKey(req.idempotencyKey());
            if (existing.isPresent()) {
                return orderToMap(existing.get());
            }
        }

        SubscriptionPlanEntity plan = resolvePlan(req.planCode());
        DiscountEntity discount = (req.couponCode() != null && !req.couponCode().isBlank())
                ? findValidDiscount(req.couponCode(), ownerId) : null;
        BigDecimal discAmt = discount != null ? computeDiscount(plan.getPrice(), discount) : BigDecimal.ZERO;
        BigDecimal total = plan.getPrice().subtract(discAmt);
        long amountPaise = total.multiply(BigDecimal.valueOf(100)).longValue();
        long discountPaise = discAmt.multiply(BigDecimal.valueOf(100)).longValue();

        String providerOrderId = "order_test_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14);

        PaymentOrderEntity order = new PaymentOrderEntity();
        order.setOwnerUserId(ownerId);
        order.setVesselId(vessel.getId());
        order.setPlanId(plan.getId());
        order.setProvider("razorpay");
        order.setProviderOrderId(providerOrderId);
        order.setIdempotencyKey(req.idempotencyKey());
        order.setAmountPaise(amountPaise);
        order.setCurrency("INR");
        order.setStatus("created");
        order.setCouponCode(discount != null ? discount.getCode() : null);
        order.setDiscountPaise(discountPaise);
        order = orderRepo.save(order);

        return orderToMap(order);
    }

    @Transactional
    public SubscriptionEntity verifyPayment(@Valid VerifyPaymentRequest req) {
        accessGuard.requirePermission("subscription.manage");
        PaymentOrderEntity order = orderRepo.findByProviderOrderId(req.razorpayOrderId())
                .orElseThrow(() -> new ApiException.NotFound("Payment order not found."));

        String secret = props.getBilling().getRazorpayKeySecret();
        if (secret == null || secret.isBlank()) {
            throw new ApiException.BadRequest("Razorpay key secret is not configured on the server.");
        }

        String expectedSig = hmacSha256Hex(req.razorpayOrderId() + "|" + req.razorpayPaymentId(), secret);
        if (!HashUtils.constantTimeEquals(expectedSig, req.razorpaySignature())) {
            throw new ApiException.Unauthorized("Invalid Razorpay payment signature.");
        }

        if ("paid".equals(order.getStatus()) && order.getSubscriptionId() != null) {
            return subRepo.findById(order.getSubscriptionId()).orElseThrow();
        }

        PaymentEntity payment = new PaymentEntity();
        payment.setOrderId(order.getId());
        payment.setOwnerUserId(order.getOwnerUserId());
        payment.setProviderPaymentId(req.razorpayPaymentId());
        payment.setAmountPaise(order.getAmountPaise());
        payment.setCurrency(order.getCurrency());
        payment.setStatus("captured");
        payment.setMethod(req.method());
        payment.setCaptured(true);
        payment.setSignatureVerified(true);
        payment = paymentRepo.save(payment);

        SubscriptionPlanEntity plan = planRepo.findById(order.getPlanId()).orElseThrow();
        VesselEntity vessel = vesselRepo.findById(order.getVesselId()).orElseThrow();
        Instant now = Instant.now();
        Instant expires = ZonedDateTime.ofInstant(now, ZoneOffset.UTC).plusMonths(plan.getDurationMonths()).toInstant();

        BigDecimal discRupees = BigDecimal.valueOf(order.getDiscountPaise()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);
        BigDecimal totalRupees = BigDecimal.valueOf(order.getAmountPaise()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP);

        SubscriptionEntity sub = new SubscriptionEntity();
        sub.setOwnerUserId(order.getOwnerUserId());
        sub.setVesselId(vessel.getId());
        sub.setVesselNameSnapshot(vessel.getDisplayName() != null ? vessel.getDisplayName() : vessel.getName());
        sub.setPlanId(plan.getId());
        sub.setStartsAt(now);
        sub.setExpiresAt(expires);
        sub.setStatus("active");
        sub.setSubtotal(plan.getPrice());
        sub.setDiscount(discRupees);
        sub.setTotal(totalRupees);
        sub.setCode(order.getCouponCode());
        sub.setMode("sandbox");
        sub.setPaymentProvider("razorpay");
        sub = subRepo.save(sub);

        order.setStatus("paid");
        order.setSubscriptionId(sub.getId());
        orderRepo.save(order);

        SubscriptionPaymentEntity sp = new SubscriptionPaymentEntity();
        sp.setSubscriptionId(sub.getId());
        sp.setPaymentId(payment.getId());
        sp.setPlanId(plan.getId());
        sp.setPeriodStart(now);
        sp.setPeriodEnd(expires);
        sp.setAmountPaise(order.getAmountPaise());
        sp.setStatus("paid");
        subPayRepo.save(sp);

        if (order.getCouponCode() != null) {
            final Long subId = sub.getId();
            discountRepo.findByCodeIgnoreCase(order.getCouponCode())
                    .ifPresent(d -> recordRedemption(d.getId(), subId, order.getOwnerUserId()));
        }
        return sub;
    }

    public List<Map<String, Object>> listPaymentHistory() {
        accessGuard.requirePermission("subscription.read");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        if (ownerId == null) {
            throw new ApiException.Forbidden("Owner context required.");
        }
        return paymentRepo.findByOwnerUserIdOrderByCreatedAtDesc(ownerId).stream().map(pay -> {
            List<RefundEntity> refunds = refundRepo.findByPaymentId(pay.getId());
            long refundedPaise = refunds.stream().mapToLong(RefundEntity::getAmountPaise).sum();
            PaymentOrderEntity order = orderRepo.findById(pay.getOrderId()).orElse(null);
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", String.valueOf(pay.getId()));
            m.put("providerPaymentId", pay.getProviderPaymentId());
            m.put("orderId", String.valueOf(pay.getOrderId()));
            m.put("providerOrderId", order != null ? order.getProviderOrderId() : null);
            m.put("vesselId", order != null ? String.valueOf(order.getVesselId()) : null);
            m.put("subscriptionId", order != null && order.getSubscriptionId() != null ? String.valueOf(order.getSubscriptionId()) : null);
            m.put("amountPaise", pay.getAmountPaise());
            m.put("refundedPaise", refundedPaise);
            m.put("currency", pay.getCurrency());
            m.put("status", pay.getStatus());
            m.put("method", pay.getMethod());
            m.put("captured", pay.isCaptured());
            m.put("createdAt", pay.getCreatedAt());
            return m;
        }).toList();
    }

    public Map<String, Object> getPaymentReceipt(Long paymentId) {
        accessGuard.requirePermission("subscription.read");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        PaymentEntity pay = paymentRepo.findById(paymentId)
                .orElseThrow(() -> new ApiException.NotFound("Payment not found."));
        if (!pay.getOwnerUserId().equals(ownerId) && !p.isAdmin()) {
            throw new ApiException.Forbidden("Access denied to this payment receipt.");
        }
        PaymentOrderEntity order = orderRepo.findById(pay.getOrderId()).orElse(null);
        SubscriptionEntity sub = (order != null && order.getSubscriptionId() != null)
                ? subRepo.findById(order.getSubscriptionId()).orElse(null) : null;
        Map<String, Object> receipt = new LinkedHashMap<>();
        receipt.put("receiptNumber", "KNK-RCPT-" + pay.getId());
        receipt.put("paymentId", String.valueOf(pay.getId()));
        receipt.put("providerPaymentId", pay.getProviderPaymentId());
        receipt.put("providerOrderId", order != null ? order.getProviderOrderId() : null);
        receipt.put("amountPaise", pay.getAmountPaise());
        receipt.put("amountRupees", BigDecimal.valueOf(pay.getAmountPaise()).divide(BigDecimal.valueOf(100), 2, RoundingMode.HALF_UP));
        receipt.put("currency", pay.getCurrency());
        receipt.put("status", pay.getStatus());
        receipt.put("method", pay.getMethod());
        receipt.put("vesselName", sub != null ? sub.getVesselNameSnapshot() : null);
        receipt.put("couponCode", order != null ? order.getCouponCode() : null);
        receipt.put("discountPaise", order != null ? order.getDiscountPaise() : 0L);
        receipt.put("issuedAt", pay.getCreatedAt());
        return receipt;
    }

    @Transactional
    public Map<String, Object> refundPayment(Long paymentId, RefundRequest req) {
        accessGuard.requirePermission("subscription.manage");
        KanakuPrincipal p = accessGuard.currentPrincipal();
        Long ownerId = p.effectiveOwnerUserId();
        PaymentEntity pay = paymentRepo.findById(paymentId)
                .orElseThrow(() -> new ApiException.NotFound("Payment not found."));
        if (!pay.getOwnerUserId().equals(ownerId) && !p.isAdmin()) {
            throw new ApiException.Forbidden("Access denied to refund this payment.");
        }
        if (!pay.isCaptured()) {
            throw new ApiException.BadRequest("Only captured payments can be refunded.");
        }
        long alreadyRefunded = refundRepo.findByPaymentId(pay.getId()).stream()
                .mapToLong(RefundEntity::getAmountPaise).sum();
        long refundable = pay.getAmountPaise() - alreadyRefunded;
        long reqAmt = req.amountPaise() != null ? req.amountPaise() : refundable;
        if (reqAmt <= 0 || reqAmt > refundable) {
            throw new ApiException.BadRequest("Invalid refund amount. Remaining refundable paise: " + refundable);
        }

        RefundEntity rf = new RefundEntity();
        rf.setPaymentId(pay.getId());
        rf.setProviderRefundId("rfnd_sbx_" + UUID.randomUUID().toString().replace("-", "").substring(0, 14));
        rf.setAmountPaise(reqAmt);
        rf.setStatus(props.getBilling().isSandboxEnabled() ? "processed" : "pending");
        rf.setReason(req.reason() != null && !req.reason().isBlank() ? req.reason().trim() : "Owner requested refund");
        rf = refundRepo.save(rf);

        if (alreadyRefunded + reqAmt >= pay.getAmountPaise()) {
            pay.setStatus("refunded");
            paymentRepo.save(pay);
            orderRepo.findById(pay.getOrderId()).ifPresent(order -> {
                if (order.getSubscriptionId() != null) {
                    subRepo.findById(order.getSubscriptionId()).ifPresent(sub -> {
                        sub.setStatus("refunded");
                        subRepo.save(sub);
                    });
                }
            });
        } else {
            pay.setStatus("partially_refunded");
            paymentRepo.save(pay);
        }

        return Map.of(
                "refundId", String.valueOf(rf.getId()),
                "providerRefundId", rf.getProviderRefundId(),
                "amountPaise", rf.getAmountPaise(),
                "status", rf.getStatus()
        );
    }

    @Transactional
    public void processWebhook(String rawBody, String signature, String eventId, String eventType) {
        String webhookSecret = props.getBilling().getRazorpayWebhookSecret();
        if (webhookSecret == null || webhookSecret.isBlank()) {
            throw new ApiException.BadRequest("Razorpay webhook secret is not configured.");
        }
        String expected = hmacSha256Hex(rawBody, webhookSecret);
        if (!HashUtils.constantTimeEquals(expected, signature)) {
            throw new ApiException.Unauthorized("Invalid Razorpay webhook signature.");
        }
        String resolvedEventId = (eventId != null && !eventId.isBlank()) ? eventId : HashUtils.sha256Hex(rawBody).substring(0, 32);
        if (webhookRepo.findByProviderEventId(resolvedEventId).isPresent()) {
            return; // Idempotent replay
        }

        String resolvedEventType = eventType;
        try {
            JsonNode root = objectMapper.readTree(rawBody);
            if ((resolvedEventType == null || resolvedEventType.isBlank()) && root.hasNonNull("event")) {
                resolvedEventType = root.path("event").asText();
            }
            if ("payment.captured".equals(resolvedEventType)) {
                String payId = root.path("payload").path("payment").path("entity").path("id").asText(null);
                if (payId != null) {
                    paymentRepo.findByProviderPaymentId(payId).ifPresent(pay -> {
                        pay.setCaptured(true);
                        pay.setStatus("captured");
                        paymentRepo.save(pay);
                    });
                }
            } else if ("payment.failed".equals(resolvedEventType)) {
                String payId = root.path("payload").path("payment").path("entity").path("id").asText(null);
                if (payId != null) {
                    paymentRepo.findByProviderPaymentId(payId).ifPresent(pay -> {
                        pay.setStatus("failed");
                        paymentRepo.save(pay);
                    });
                }
            } else if ("refund.processed".equals(resolvedEventType)) {
                String rfId = root.path("payload").path("refund").path("entity").path("id").asText(null);
                if (rfId != null) {
                    refundRepo.findByProviderRefundId(rfId).ifPresent(rf -> {
                        rf.setStatus("processed");
                        refundRepo.save(rf);
                    });
                }
            }
        } catch (Exception ignored) {
            // Keep webhook event recorded even if payload is minimal/non-standard
        }

        PaymentWebhookEventEntity ev = new PaymentWebhookEventEntity();
        ev.setProvider("razorpay");
        ev.setProviderEventId(resolvedEventId);
        ev.setEventType(resolvedEventType != null ? resolvedEventType : "unknown");
        ev.setPayloadHash(HashUtils.sha256Hex(rawBody));
        ev.setPayload("redacted");
        ev.setStatus("processed");
        ev.setAttempts(1);
        ev.setProcessedAt(Instant.now());
        webhookRepo.save(ev);
    }

    public List<DiscountEntity> listCoupons() {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        if (!p.hasPermission("coupon.manage") && !hasActiveDeveloperGrant(p)) {
            throw new ApiException.Forbidden("Coupon management requires ADMIN/OWNER or an active developer grant.");
        }
        return discountRepo.findAllByOrderByCreatedAtDesc();
    }

    @Transactional
    public DiscountEntity createCoupon(@Valid CouponCreateRequest req) {
        KanakuPrincipal p = accessGuard.currentPrincipal();
        if (!p.hasPermission("coupon.manage") && !hasActiveDeveloperGrant(p)) {
            throw new ApiException.Forbidden("Coupon creation requires ADMIN/OWNER or an active developer grant.");
        }
        String code = req.code().trim().toUpperCase(Locale.ROOT);
        if (!code.matches("^[A-Z0-9-]{4,32}$")) {
            throw new ApiException.BadRequest("Use 4-32 letters, numbers, or hyphens for the code.");
        }
        if (discountRepo.findByCodeIgnoreCase(code).isPresent()) {
            throw new ApiException.Conflict("That coupon code already exists.");
        }
        DiscountEntity d = new DiscountEntity();
        d.setCode(code);
        d.setKind(req.kind().toLowerCase());
        d.setValue(req.value());
        d.setActive(true);
        d.setExpiresAt(req.expiresAt());
        d.setUsageLimit(req.usageLimit());
        d.setUsageLimitPerUser(req.usageLimitPerUser());
        if ("staff".equals(p.realm())) {
            d.setCreatedByStaffId(p.actorId());
        }
        return discountRepo.save(d);
    }

    private boolean hasActiveDeveloperGrant(KanakuPrincipal p) {
        if (!p.isDeveloper() || !"staff".equals(p.realm())) return false;
        return devGrantRepo.findTopByStaffIdAndRevokedAtIsNullAndExpiresAtAfterOrderByCreatedAtDesc(
                p.actorId(), Instant.now()).isPresent();
    }

    private SubscriptionPlanEntity resolvePlan(String planCode) {
        String code = (planCode == null || planCode.isBlank()) ? "ANNUAL_BOAT" : planCode.trim();
        return planRepo.findByCode(code)
                .orElseThrow(() -> new ApiException.NotFound("Subscription plan not found: " + code));
    }

    private DiscountEntity findValidDiscount(String rawCode, Long ownerId) {
        String code = rawCode.trim().toUpperCase(Locale.ROOT);
        DiscountEntity d = discountRepo.findByCodeIgnoreCase(code)
                .orElseThrow(() -> new ApiException.NotFound("Coupon code not found."));
        if (!d.isActive()) {
            throw new ApiException.BadRequest("This coupon has been paused.");
        }
        if (d.getExpiresAt() != null && d.getExpiresAt().isBefore(Instant.now())) {
            throw new ApiException.BadRequest("This coupon has expired.");
        }
        if (d.getReferralOwnerUserId() != null && d.getReferralOwnerUserId().equals(ownerId)) {
            throw new ApiException.BadRequest("You cannot use your own referral code.");
        }
        if (d.getUsageLimit() != null && redemptionRepo.countByDiscountId(d.getId()) >= d.getUsageLimit()) {
            throw new ApiException.BadRequest("This coupon has reached its usage limit.");
        }
        if (d.getUsageLimitPerUser() != null && ownerId != null
                && redemptionRepo.countByDiscountIdAndOwnerUserId(d.getId(), ownerId) >= d.getUsageLimitPerUser()) {
            throw new ApiException.BadRequest("You have already reached the per-user limit for this coupon.");
        }
        return d;
    }

    private BigDecimal computeDiscount(BigDecimal subtotal, DiscountEntity d) {
        BigDecimal raw = "percent".equalsIgnoreCase(d.getKind())
                ? subtotal.multiply(d.getValue()).divide(BigDecimal.valueOf(100), 0, RoundingMode.HALF_UP)
                : d.getValue();
        if (raw.compareTo(BigDecimal.ZERO) < 0) return BigDecimal.ZERO;
        return raw.min(subtotal);
    }

    private void recordRedemption(Long discountId, Long subscriptionId, Long ownerUserId) {
        if (redemptionRepo.findByDiscountIdAndSubscriptionId(discountId, subscriptionId).isPresent()) return;
        DiscountRedemptionEntity dr = new DiscountRedemptionEntity();
        dr.setDiscountId(discountId);
        dr.setSubscriptionId(subscriptionId);
        dr.setOwnerUserId(ownerUserId);
        redemptionRepo.save(dr);
    }

    private Map<String, Object> orderToMap(PaymentOrderEntity order) {
        return Map.of(
                "orderId", String.valueOf(order.getId()),
                "providerOrderId", order.getProviderOrderId(),
                "amountPaise", order.getAmountPaise(),
                "currency", order.getCurrency(),
                "status", order.getStatus(),
                "keyId", props.getBilling().getRazorpayKeyId() != null ? props.getBilling().getRazorpayKeyId() : ""
        );
    }

    public static String hmacSha256Hex(String payload, String secret) {
        try {
            Mac mac = Mac.getInstance("HmacSHA256");
            mac.init(new SecretKeySpec(secret.getBytes(StandardCharsets.UTF_8), "HmacSHA256"));
            byte[] raw = mac.doFinal(payload.getBytes(StandardCharsets.UTF_8));
            return HexFormat.of().formatHex(raw);
        } catch (Exception ex) {
            throw new IllegalStateException("HMAC-SHA256 unavailable", ex);
        }
    }
}
