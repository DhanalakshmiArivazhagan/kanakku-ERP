package com.kanaku.erp.auth;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.util.List;
import java.util.Set;

public final class AuthDtos {

    private AuthDtos() {}

    public record OtpSendRequest(
            String phone,
            String email,
            String realm,
            String purpose,
            String expectedRole
    ) {}

    public record OtpSendResponse(
            boolean sent,
            String phone,
            String email,
            int expiresInSeconds,
            int cooldownSeconds,
            String devOtp
    ) {}

    public record OtpVerifyRequest(
            String phone,
            String email,
            @NotBlank String otp,
            String realm,
            String displayName,
            String locale,
            String expectedRole,
            String accountType
    ) {}

    public record OwnerRegisterRequest(
            @NotBlank String phone,
            @NotBlank String otp,
            @NotBlank @Size(max = 255) String displayName,
            String email,
            @Size(min = 8, max = 128) String password,
            String locale,
            String accountType
    ) {}

    public record OwnerLoginRequest(
            @NotBlank String identifier,
            @NotBlank String password,
            String expectedRole
    ) {}

    public record StaffLoginRequest(
            @NotBlank String email,
            @NotBlank String password,
            String expectedRole
    ) {}

    public record RefreshRequest(
            @NotBlank String refreshToken
    ) {}

    public record LogoutRequest(
            String refreshToken
    ) {}

    public record PasswordResetRequest(
            @NotBlank String phoneOrEmail,
            String realm
    ) {}

    public record PasswordResetConfirmRequest(
            String token,
            String phone,
            String otp,
            String realm,
            @NotBlank @Size(min = 8, max = 128) String newPassword
    ) {}

    public record AuthTokensResponse(
            String accessToken,
            String refreshToken,
            String tokenType,
            long expiresInSeconds,
            ActorProfile user
    ) {}

    public record ActorProfile(
            String id,
            String realm,
            String ownerUserId,
            String displayName,
            String phone,
            String email,
            List<String> roles,
            Set<String> permissions
    ) {}

    public record UpdateProfileRequest(
            @Size(max = 255) String displayName,
            @Size(max = 255) String email,
            @Size(max = 8) String locale
    ) {}
}
