package com.kanaku.erp.auth;

import com.kanaku.erp.auth.AuthDtos.*;
import com.kanaku.erp.dto.ApiResponse;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.Map;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/v1/auth")
public class AuthController {

    private final AuthService authService;

    public AuthController(AuthService authService) {
        this.authService = authService;
    }

    @PostMapping("/otp/send")
    public ApiResponse<OtpSendResponse> sendOtp(@Valid @RequestBody OtpSendRequest req, HttpServletRequest http) {
        return ApiResponse.ok(authService.sendOtp(req, clientIp(http), http.getHeader("User-Agent")));
    }

    @PostMapping("/otp/verify")
    public ApiResponse<AuthTokensResponse> verifyOtp(@Valid @RequestBody OtpVerifyRequest req, HttpServletRequest http) {
        return ApiResponse.ok(authService.verifyOtpAndLogin(req, clientIp(http), http.getHeader("User-Agent")));
    }

    @PostMapping("/owner/register")
    public ApiResponse<AuthTokensResponse> registerOwner(@Valid @RequestBody OwnerRegisterRequest req, HttpServletRequest http) {
        return ApiResponse.ok(authService.registerOwner(req, clientIp(http), http.getHeader("User-Agent")));
    }

    @PostMapping("/owner/login")
    public ApiResponse<AuthTokensResponse> loginOwner(@Valid @RequestBody OwnerLoginRequest req, HttpServletRequest http) {
        return ApiResponse.ok(authService.loginOwnerWithPassword(req, clientIp(http), http.getHeader("User-Agent")));
    }

    @PostMapping("/staff/login")
    public ApiResponse<AuthTokensResponse> loginStaff(@Valid @RequestBody StaffLoginRequest req, HttpServletRequest http) {
        return ApiResponse.ok(authService.loginStaff(req, clientIp(http), http.getHeader("User-Agent")));
    }

    @PostMapping("/refresh")
    public ApiResponse<AuthTokensResponse> refresh(@Valid @RequestBody RefreshRequest req, HttpServletRequest http) {
        return ApiResponse.ok(authService.refresh(req, clientIp(http), http.getHeader("User-Agent")));
    }

    @PostMapping("/logout")
    public ApiResponse<Map<String, Object>> logout(@RequestBody(required = false) LogoutRequest req) {
        authService.logout(req);
        return ApiResponse.ok(Map.of("loggedOut", true));
    }

    @PostMapping("/password-reset/request")
    public ApiResponse<Map<String, Object>> requestReset(@Valid @RequestBody PasswordResetRequest req, HttpServletRequest http) {
        return ApiResponse.ok(authService.requestPasswordReset(req, clientIp(http), http.getHeader("User-Agent")));
    }

    @PostMapping("/password-reset/confirm")
    public ApiResponse<Map<String, Object>> confirmReset(@Valid @RequestBody PasswordResetConfirmRequest req) {
        authService.confirmPasswordReset(req);
        return ApiResponse.ok(Map.of("reset", true));
    }

    @GetMapping("/me")
    public ApiResponse<ActorProfile> me() {
        return ApiResponse.ok(authService.currentProfile());
    }

    @PutMapping("/me")
    public ApiResponse<ActorProfile> updateMe(@Valid @RequestBody UpdateProfileRequest req) {
        return ApiResponse.ok(authService.updateProfile(req));
    }

    private String clientIp(HttpServletRequest req) {
        String fwd = req.getHeader("X-Forwarded-For");
        if (fwd != null && !fwd.isBlank()) {
            return fwd.split(",")[0].trim();
        }
        return req.getRemoteAddr();
    }
}
