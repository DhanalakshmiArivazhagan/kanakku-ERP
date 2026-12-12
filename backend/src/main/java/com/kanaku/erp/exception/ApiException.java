package com.kanaku.erp.exception;

import org.springframework.http.HttpStatus;

public abstract class ApiException extends RuntimeException {
    private final String code;
    private final HttpStatus status;

    protected ApiException(String code, HttpStatus status, String message) {
        super(message);
        this.code = code;
        this.status = status;
    }

    public String getCode() { return code; }
    public HttpStatus getStatus() { return status; }

    public static class BadRequest extends ApiException {
        public BadRequest(String message) { super("VALIDATION_FAILED", HttpStatus.BAD_REQUEST, message); }
        public BadRequest(String code, String message) { super(code, HttpStatus.BAD_REQUEST, message); }
    }

    public static class Unauthorized extends ApiException {
        public Unauthorized(String message) { super("UNAUTHORIZED", HttpStatus.UNAUTHORIZED, message); }
    }

    public static class Forbidden extends ApiException {
        public Forbidden(String message) { super("FORBIDDEN", HttpStatus.FORBIDDEN, message); }
    }

    public static class NotFound extends ApiException {
        public NotFound(String message) { super("NOT_FOUND", HttpStatus.NOT_FOUND, message); }
    }

    public static class Conflict extends ApiException {
        public Conflict(String message) { super("CONFLICT", HttpStatus.CONFLICT, message); }
    }

    public static class RateLimited extends ApiException {
        public RateLimited(String message) { super("RATE_LIMITED", HttpStatus.TOO_MANY_REQUESTS, message); }
    }

    public static class UnsupportedMedia extends ApiException {
        public UnsupportedMedia(String message) { super("UNSUPPORTED_MEDIA_TYPE", HttpStatus.UNSUPPORTED_MEDIA_TYPE, message); }
    }
}
