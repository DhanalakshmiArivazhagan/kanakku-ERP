package com.kanaku.erp.subscription;

import com.kanaku.erp.dto.ApiResponse;
import com.kanaku.erp.entity.DiscountEntity;
import com.kanaku.erp.entity.SubscriptionEntity;
import com.kanaku.erp.entity.SubscriptionPlanEntity;
import com.kanaku.erp.subscription.SubscriptionService.*;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1")
public class SubscriptionController {

    private final SubscriptionService subService;

    public SubscriptionController(SubscriptionService subService) {
        this.subService = subService;
    }

    @GetMapping("/subscriptions/plans")
    public ApiResponse<List<SubscriptionPlanEntity>> plans() {
        return ApiResponse.ok(subService.listPlans());
    }

    @GetMapping("/subscriptions/account")
    public ApiResponse<Map<String, Object>> account() {
        return ApiResponse.ok(subService.getAccount());
    }

    @PostMapping("/subscriptions/coupons/validate")
    public ApiResponse<Map<String, Object>> validateCoupon(@Valid @RequestBody CouponValidateRequest req) {
        return ApiResponse.ok(subService.validateCoupon(req.code(), req.planCode()));
    }

    @PostMapping("/subscriptions/sandbox-confirm")
    public ApiResponse<SubscriptionEntity> confirmSandbox(@Valid @RequestBody SandboxConfirmRequest req) {
        return ApiResponse.ok(subService.confirmSandbox(req));
    }

    @PostMapping("/subscriptions/orders")
    public ApiResponse<Map<String, Object>> createOrder(@Valid @RequestBody CreateOrderRequest req) {
        return ApiResponse.ok(subService.createPaymentOrder(req));
    }

    @PostMapping("/subscriptions/verify")
    public ApiResponse<SubscriptionEntity> verify(@Valid @RequestBody VerifyPaymentRequest req) {
        return ApiResponse.ok(subService.verifyPayment(req));
    }

    @GetMapping("/subscriptions/payments")
    public ApiResponse<List<Map<String, Object>>> paymentHistory() {
        return ApiResponse.ok(subService.listPaymentHistory());
    }

    @GetMapping("/subscriptions/payments/{paymentId}/receipt")
    public ApiResponse<Map<String, Object>> receipt(@PathVariable Long paymentId) {
        return ApiResponse.ok(subService.getPaymentReceipt(paymentId));
    }

    @PostMapping("/subscriptions/payments/{paymentId}/refund")
    public ApiResponse<Map<String, Object>> refund(
            @PathVariable Long paymentId,
            @RequestBody(required = false) RefundRequest req) {
        return ApiResponse.ok(subService.refundPayment(paymentId, req != null ? req : new RefundRequest(null, null)));
    }

    @PostMapping("/webhooks/razorpay")
    public ApiResponse<Map<String, Object>> razorpayWebhook(
            @RequestBody String rawBody,
            @RequestHeader(value = "X-Razorpay-Signature", required = false) String signature,
            @RequestHeader(value = "X-Razorpay-Event-Id", required = false) String eventId,
            @RequestParam(value = "event", required = false) String eventType) {
        subService.processWebhook(rawBody, signature != null ? signature : "", eventId, eventType);
        return ApiResponse.ok(Map.of("received", true));
    }

    @GetMapping("/coupons")
    public ApiResponse<List<DiscountEntity>> listCoupons() {
        return ApiResponse.ok(subService.listCoupons());
    }

    @PostMapping("/coupons")
    public ApiResponse<DiscountEntity> createCoupon(@Valid @RequestBody CouponCreateRequest req) {
        return ApiResponse.ok(subService.createCoupon(req));
    }
}
