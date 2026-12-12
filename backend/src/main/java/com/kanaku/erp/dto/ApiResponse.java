package com.kanaku.erp.dto;

import java.util.Map;

public record ApiResponse<T>(
        boolean success,
        T data,
        ApiMeta meta,
        ApiError error
) {
    public static <T> ApiResponse<T> ok(T data) {
        return new ApiResponse<>(true, data, null, null);
    }

    public static <T> ApiResponse<T> ok(T data, ApiMeta meta) {
        return new ApiResponse<>(true, data, meta, null);
    }

    public static <T> ApiResponse<T> fail(String code, String message) {
        return new ApiResponse<>(false, null, null, new ApiError(code, message, null));
    }

    public static <T> ApiResponse<T> fail(String code, String message, Map<String, String> fields) {
        return new ApiResponse<>(false, null, null, new ApiError(code, message, fields));
    }

    public record ApiMeta(
            int page,
            int size,
            long total,
            int totalPages,
            String sort
    ) {}

    public record ApiError(
            String code,
            String message,
            Map<String, String> fields
    ) {}
}
