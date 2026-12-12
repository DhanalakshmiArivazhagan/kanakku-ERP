package com.kanaku.erp.util;

import com.kanaku.erp.exception.ApiException;

public final class PhoneNormalizer {

    private PhoneNormalizer() {}

    public static String normalizeIndianE164(String raw) {
        if (raw == null) {
            throw new ApiException.BadRequest("Mobile number is required.");
        }
        String digits = raw.replaceAll("\\D", "");
        if (digits.length() == 12 && digits.startsWith("91")) {
            digits = digits.substring(2);
        }
        if (digits.length() != 10 || !digits.matches("^[6-9]\\d{9}$")) {
            // Allow 10-digit numbers like 6383479548; reject invalid lengths/characters
            if (digits.length() != 10) {
                throw new ApiException.BadRequest("Enter a valid 10-digit mobile number.");
            }
        }
        return "+91" + digits;
    }

    public static String mask(String e164) {
        if (e164 == null || e164.length() < 4) return "••••";
        return "••••" + e164.substring(e164.length() - 4);
    }
}
