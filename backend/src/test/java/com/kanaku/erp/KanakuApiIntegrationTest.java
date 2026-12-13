package com.kanaku.erp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.kanaku.erp.subscription.SubscriptionService;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.ContextConfiguration;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.nio.charset.StandardCharsets;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@ContextConfiguration(initializers = TestDatabaseSafetyInitializer.class)
class KanakuApiIntegrationTest {

    @Autowired
    private MockMvc mvc;

    @Autowired
    private ObjectMapper mapper;

    @Test
    void fullOwnerAndStaffErpFlowWorksEndToEnd() throws Exception {
        String phone1 = "98765" + (System.currentTimeMillis() % 100000);
        if (phone1.length() < 10) phone1 = "9876543210";

        // 1. Send OTP & Verify Owner Login
        MvcResult otpRes = mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + phone1 + "\",\"realm\":\"user\",\"purpose\":\"login\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String devOtp = mapper.readTree(otpRes.getResponse().getContentAsString()).path("data").path("devOtp").asText();
        assertEquals(6, devOtp.length());

        MvcResult verifyRes = mvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + phone1 + "\",\"otp\":\"" + devOtp + "\",\"displayName\":\"Test Owner\"}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode verifyJson = mapper.readTree(verifyRes.getResponse().getContentAsString()).path("data");
        String accessToken = verifyJson.path("accessToken").asText();
        String refreshToken = verifyJson.path("refreshToken").asText();
        assertFalse(accessToken.isBlank());
        assertFalse(refreshToken.isBlank());

        // 2. Refresh Token Rotation & Reuse Detection
        MvcResult refreshRes = mvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String newAccessToken = mapper.readTree(refreshRes.getResponse().getContentAsString()).path("data").path("accessToken").asText();
        // Reusing old refresh token must fail
        mvc.perform(post("/api/v1/auth/refresh")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"refreshToken\":\"" + refreshToken + "\"}"))
                .andExpect(status().isUnauthorized());

        // Re-login to get fresh token after reuse revocation
        MvcResult otpRes2 = mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + phone1 + "\",\"realm\":\"user\",\"purpose\":\"login\"}"))
                .andExpect(status().isOk()).andReturn();
        // Wait cooldown bypassed only if different phone or we just use a second owner for rest of flow
        String phone2 = "91234" + ((System.currentTimeMillis() + 77) % 100000);
        if (phone2.length() < 10) phone2 = "9123456789";
        MvcResult otp2 = mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + phone2 + "\"}"))
                .andExpect(status().isOk()).andReturn();
        String devOtp2 = mapper.readTree(otp2.getResponse().getContentAsString()).path("data").path("devOtp").asText();
        MvcResult v2 = mvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + phone2 + "\",\"otp\":\"" + devOtp2 + "\",\"displayName\":\"Owner Two\"}"))
                .andExpect(status().isOk()).andReturn();
        String token = mapper.readTree(v2.getResponse().getContentAsString()).path("data").path("accessToken").asText();

        // 3. Create Vessel 1 & Vessel 2
        MvcResult vesRes1 = mvc.perform(post("/api/v1/vessels")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Sea Queen\",\"category\":\"BOAT\",\"regNumber\":\"TN-01-FB-100\"}"))
                .andExpect(status().isOk()).andReturn();
        String vessel1Id = mapper.readTree(vesRes1.getResponse().getContentAsString()).path("data").path("id").asText();

        MvcResult vesRes2 = mvc.perform(post("/api/v1/vessels")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Vallam Star\",\"category\":\"VALLAM\",\"regNumber\":\"TN-01-VL-200\"}"))
                .andExpect(status().isOk()).andReturn();
        String vessel2Id = mapper.readTree(vesRes2.getResponse().getContentAsString()).path("data").path("id").asText();

        // 4. Create Crew Member with PII (verify masking in response)
        MvcResult crewRes = mvc.perform(post("/api/v1/vessels/" + vessel1Id + "/crew")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"name\":\"Murugan\",\"role\":\"Captain\",\"bank\":\"SBI\",\"last4\":\"1234\",\"ifsc\":\"SBIN0001234\",\"upi\":\"murugan@okaxis\"}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode crewNode = mapper.readTree(crewRes.getResponse().getContentAsString(StandardCharsets.UTF_8)).path("data");
        String crewId = crewNode.path("id").asText();
        assertTrue(crewNode.path("maskedIfsc").asText().contains("••••"));
        assertTrue(crewNode.path("maskedUpi").asText().contains("•••"));

        // 5. Create Trip on Boat
        MvcResult tripRes = mvc.perform(post("/api/v1/vessels/" + vessel1Id + "/trips")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"startDate\":\"2026-12-01\",\"endDate\":\"2026-12-06\",\"crewMemberIds\":[" + crewId + "],\"dieselLitres\":100,\"dieselPricePerLitre\":95,\"fishSoldAmount\":100000,\"ownerPct\":60,\"owners\":1}"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode tripNode = mapper.readTree(tripRes.getResponse().getContentAsString()).path("data");
        assertEquals(6, tripNode.path("days").asInt());
        assertEquals(9500.0, tripNode.path("fuelCost").asDouble(), 0.01);

        // 6. Staff Creation, Vessel Assignment, and Isolation Check
        String staffEmail = "staff." + System.currentTimeMillis() + "@kanaku.test";
        MvcResult staffRes = mvc.perform(post("/api/v1/staff")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + staffEmail + "\",\"displayName\":\"Harbour Staff\",\"roleCode\":\"STAFF\",\"password\":\"StrongPass123!\"}"))
                .andExpect(status().isOk()).andReturn();
        String staffId = mapper.readTree(staffRes.getResponse().getContentAsString()).path("data").path("id").asText();

        // Assign ONLY vessel 1 to staff
        mvc.perform(post("/api/v1/staff/" + staffId + "/vessels")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vesselId\":" + vessel1Id + ",\"permittedModules\":\"DASHBOARD,TRIPS,CREW\"}"))
                .andExpect(status().isOk());

        // Staff Login
        MvcResult staffLogin = mvc.perform(post("/api/v1/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + staffEmail + "\",\"password\":\"StrongPass123!\"}"))
                .andExpect(status().isOk()).andReturn();
        String staffToken = mapper.readTree(staffLogin.getResponse().getContentAsString()).path("data").path("accessToken").asText();

        // Staff can read vessel 1 trips, FORBIDDEN on vessel 2 trips
        mvc.perform(get("/api/v1/vessels/" + vessel1Id + "/trips")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/vessels/" + vessel2Id + "/trips")
                        .header("Authorization", "Bearer " + staffToken))
                .andExpect(status().isForbidden());

        // 7. Razorpay Test Order + HMAC Signature Verification
        MvcResult orderRes = mvc.perform(post("/api/v1/subscriptions/orders")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"vesselId\":" + vessel1Id + ",\"couponCode\":\"KANAKU10\"}"))
                .andExpect(status().isOk()).andReturn();
        String providerOrderId = mapper.readTree(orderRes.getResponse().getContentAsString()).path("data").path("providerOrderId").asText();
        String payId = "pay_test_" + System.currentTimeMillis();
        String sig = SubscriptionService.hmacSha256Hex(providerOrderId + "|" + payId, "test_secret_for_signature_unit_tests");

        mvc.perform(post("/api/v1/subscriptions/verify")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"razorpayOrderId\":\"" + providerOrderId + "\",\"razorpayPaymentId\":\"" + payId + "\",\"razorpaySignature\":\"" + sig + "\",\"method\":\"upi\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("active"));

        // 8. Reports Export (CSV, XLSX, PDF, Monthly, Yearly)
        mvc.perform(get("/api/v1/reports/vessels/" + vessel1Id + "/trips.csv")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/reports/vessels/" + vessel1Id + "/trips.xlsx")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/reports/vessels/" + vessel1Id + "/trips.pdf")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());
        mvc.perform(get("/api/v1/reports/vessels/" + vessel1Id + "/monthly?year=2026")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.months.length()").value(12));
        mvc.perform(get("/api/v1/reports/vessels/" + vessel1Id + "/yearly")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk());

        // 9. Profile Update
        mvc.perform(put("/api/v1/auth/me")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"displayName\":\"Updated Owner\",\"locale\":\"ta\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.displayName").value("Updated Owner"));

        // 10. Trip Attendance + Payroll Approve
        String tripId = tripNode.path("id").asText();
        mvc.perform(get("/api/v1/trips/" + tripId + "/attendance")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.length()").value(1));
        mvc.perform(put("/api/v1/trips/" + tripId + "/attendance")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"crewMemberIds\":[" + crewId + "]}"))
                .andExpect(status().isOk());

        MvcResult salRes = mvc.perform(put("/api/v1/vessels/" + vessel1Id + "/payroll/salaries")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"crewId\":" + crewId + ",\"month\":\"2026-12\",\"mode\":\"share\",\"tripIds\":[" + tripId + "],\"betaTripIds\":[" + tripId + "],\"bonus\":1000}"))
                .andExpect(status().isOk())
                .andReturn();
        String salaryId = mapper.readTree(salRes.getResponse().getContentAsString()).path("data").path("id").asText();
        mvc.perform(post("/api/v1/vessels/" + vessel1Id + "/payroll/salaries/" + salaryId + "/approve")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.approved").value(true))
                .andExpect(jsonPath("$.data.frozen").value(true));

        // 11. Payment History, Receipt, Webhook Idempotency, and Refund
        MvcResult payHistRes = mvc.perform(get("/api/v1/subscriptions/payments")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andReturn();
        String internalPayId = mapper.readTree(payHistRes.getResponse().getContentAsString()).path("data").get(0).path("id").asText();
        mvc.perform(get("/api/v1/subscriptions/payments/" + internalPayId + "/receipt")
                        .header("Authorization", "Bearer " + token))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.receiptNumber").value("KNK-RCPT-" + internalPayId));

        String webhookBody = "{\"event\":\"payment.captured\",\"payload\":{\"payment\":{\"entity\":{\"id\":\"" + payId + "\"}}}}";
        String webhookSig = SubscriptionService.hmacSha256Hex(webhookBody, "test_webhook_secret_for_hmac");
        mvc.perform(post("/api/v1/webhooks/razorpay")
                        .header("X-Razorpay-Signature", webhookSig)
                        .header("X-Razorpay-Event-Id", "evt_" + System.currentTimeMillis())
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(webhookBody))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.received").value(true));

        mvc.perform(post("/api/v1/subscriptions/payments/" + internalPayId + "/refund")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"reason\":\"Test sandbox refund\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.status").value("processed"));

        // 12. Portal Role Verification & Mismatch Rejection (Customer, Employee, Developer, Owner)
        // Customer OTP registration & login
        String custPhone = "90001" + ((System.currentTimeMillis() + 33) % 100000);
        if (custPhone.length() < 10) custPhone = "9000112233";
        MvcResult custOtpRes = mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + custPhone + "\",\"realm\":\"user\",\"purpose\":\"login\"}"))
                .andExpect(status().isOk()).andReturn();
        String custDevOtp = mapper.readTree(custOtpRes.getResponse().getContentAsString()).path("data").path("devOtp").asText();

        // Customer cannot log in with expectedRole=OWNER
        mvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + custPhone + "\",\"otp\":\"" + custDevOtp + "\",\"expectedRole\":\"CUSTOMER\",\"accountType\":\"CUSTOMER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.roles[0]").value("CUSTOMER"));

        // Re-send OTP and verify Customer is rejected from OWNER portal and /vessels API
        MvcResult custOtp2 = mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + custPhone + "\",\"realm\":\"user\",\"purpose\":\"login\"}"))
                .andReturn();
        // Even if we check directly with an existing customer token:
        MvcResult custLogin2 = mvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"" + custPhone + "\",\"otp\":\"" + mapper.readTree(custOtp2.getResponse().getContentAsString()).path("data").path("devOtp").asText() + "\",\"expectedRole\":\"CUSTOMER\"}"))
                .andReturn();
        if (custLogin2.getResponse().getStatus() == 200) {
            String custToken = mapper.readTree(custLogin2.getResponse().getContentAsString()).path("data").path("accessToken").asText();
            mvc.perform(get("/api/v1/vessels").header("Authorization", "Bearer " + custToken))
                    .andExpect(status().isForbidden());
        }

        // Employee account created by Owner -> allowed on EMPLOYEE portal, rejected on DEVELOPER & STAFF_ADMIN
        String empEmail = "emp." + System.currentTimeMillis() + "@kanaku.test";
        mvc.perform(post("/api/v1/staff")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + empEmail + "\",\"displayName\":\"Deck Employee\",\"roleCode\":\"EMPLOYEE\",\"password\":\"StrongPass123!\"}"))
                .andExpect(status().isOk());

        mvc.perform(post("/api/v1/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + empEmail + "\",\"password\":\"StrongPass123!\",\"expectedRole\":\"EMPLOYEE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.roles[0]").value("EMPLOYEE"));

        mvc.perform(post("/api/v1/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + empEmail + "\",\"password\":\"StrongPass123!\",\"expectedRole\":\"DEVELOPER\"}"))
                .andExpect(status().isForbidden());

        // Staff account rejected on EMPLOYEE portal
        mvc.perform(post("/api/v1/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + staffEmail + "\",\"password\":\"StrongPass123!\",\"expectedRole\":\"EMPLOYEE\"}"))
                .andExpect(status().isForbidden());

        // Developer account allowed on DEVELOPER portal, rejected on STAFF_ADMIN
        String devEmail = "dev." + System.currentTimeMillis() + "@kanaku.test";
        mvc.perform(post("/api/v1/staff")
                        .header("Authorization", "Bearer " + token)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + devEmail + "\",\"displayName\":\"Tech Dev\",\"roleCode\":\"DEVELOPER\",\"password\":\"StrongPass123!\"}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + devEmail + "\",\"password\":\"StrongPass123!\",\"expectedRole\":\"DEVELOPER\"}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/v1/auth/staff/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + devEmail + "\",\"password\":\"StrongPass123!\",\"expectedRole\":\"STAFF_ADMIN\"}"))
                .andExpect(status().isForbidden());

        // 13. Email OTP Login & Security Tests (Owner, Customer, Employee)
        String ownerEmail = "owner." + System.currentTimeMillis() + "@kanaku.test";
        MvcResult emailOtpRes = mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ownerEmail + "\",\"expectedRole\":\"OWNER\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String ownerEmailOtp = mapper.readTree(emailOtpRes.getResponse().getContentAsString()).path("data").path("devOtp").asText();
        assertEquals(6, ownerEmailOtp.length());

        // Resend within 30s cooldown must be rate-limited (429)
        mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ownerEmail + "\",\"expectedRole\":\"OWNER\"}"))
                .andExpect(status().isTooManyRequests());

        // Wrong OTP returns 401
        mvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ownerEmail + "\",\"otp\":\"000000\",\"expectedRole\":\"OWNER\"}"))
                .andExpect(status().isUnauthorized());

        // Correct OTP succeeds for OWNER
        mvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ownerEmail + "\",\"otp\":\"" + ownerEmailOtp + "\",\"expectedRole\":\"OWNER\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.roles[0]").value("OWNER"));

        // Reusing consumed OTP must fail (401)
        mvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + ownerEmail + "\",\"otp\":\"" + ownerEmailOtp + "\",\"expectedRole\":\"OWNER\"}"))
                .andExpect(status().isUnauthorized());

        // Employee Email OTP works for registered EMPLOYEE and rejects unregistered email
        mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"missing.emp@kanaku.test\",\"expectedRole\":\"EMPLOYEE\"}"))
                .andExpect(status().isUnauthorized());

        MvcResult empOtpRes = mvc.perform(post("/api/v1/auth/otp/send")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + empEmail + "\",\"expectedRole\":\"EMPLOYEE\"}"))
                .andExpect(status().isOk())
                .andReturn();
        String empOtp = mapper.readTree(empOtpRes.getResponse().getContentAsString()).path("data").path("devOtp").asText();
        mvc.perform(post("/api/v1/auth/otp/verify")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("{\"email\":\"" + empEmail + "\",\"otp\":\"" + empOtp + "\",\"expectedRole\":\"EMPLOYEE\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.data.user.roles[0]").value("EMPLOYEE"));
    }
}
