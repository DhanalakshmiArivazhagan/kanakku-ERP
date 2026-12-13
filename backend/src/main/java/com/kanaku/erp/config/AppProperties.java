package com.kanaku.erp.config;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

@ConfigurationProperties(prefix = "app")
public class AppProperties {

    private Database database = new Database();
    private Cors cors = new Cors();
    private Jwt jwt = new Jwt();
    private Otp otp = new Otp();
    private Security security = new Security();
    private Pii pii = new Pii();
    private Storage storage = new Storage();
    private Billing billing = new Billing();

    public Database getDatabase() { return database; }
    public void setDatabase(Database database) { this.database = database; }
    public Cors getCors() { return cors; }
    public void setCors(Cors cors) { this.cors = cors; }
    public Jwt getJwt() { return jwt; }
    public void setJwt(Jwt jwt) { this.jwt = jwt; }
    public Otp getOtp() { return otp; }
    public void setOtp(Otp otp) { this.otp = otp; }
    public Security getSecurity() { return security; }
    public void setSecurity(Security security) { this.security = security; }
    public Pii getPii() { return pii; }
    public void setPii(Pii pii) { this.pii = pii; }
    public Storage getStorage() { return storage; }
    public void setStorage(Storage storage) { this.storage = storage; }
    public Billing getBilling() { return billing; }
    public void setBilling(Billing billing) { this.billing = billing; }

    public static class Database {
        private String name = "kanakku_db";
        public String getName() { return name; }
        public void setName(String name) { this.name = name; }
    }

    public static class Cors {
        private List<String> allowedOrigins = List.of("http://localhost:3000", "http://127.0.0.1:3000");
        public List<String> getAllowedOrigins() { return allowedOrigins; }
        public void setAllowedOrigins(List<String> allowedOrigins) { this.allowedOrigins = allowedOrigins; }
    }

    public static class Jwt {
        private String issuer = "kanaku-erp";
        private long accessTtlSeconds = 900;
        private int refreshTtlDays = 30;
        private String privateKeyPem = "";
        private String publicKeyPem = "";
        private String keyId = "kanaku-v1";
        public String getIssuer() { return issuer; }
        public void setIssuer(String issuer) { this.issuer = issuer; }
        public long getAccessTtlSeconds() { return accessTtlSeconds; }
        public void setAccessTtlSeconds(long accessTtlSeconds) { this.accessTtlSeconds = accessTtlSeconds; }
        public int getRefreshTtlDays() { return refreshTtlDays; }
        public void setRefreshTtlDays(int refreshTtlDays) { this.refreshTtlDays = refreshTtlDays; }
        public String getPrivateKeyPem() { return privateKeyPem; }
        public void setPrivateKeyPem(String privateKeyPem) { this.privateKeyPem = privateKeyPem; }
        public String getPublicKeyPem() { return publicKeyPem; }
        public void setPublicKeyPem(String publicKeyPem) { this.publicKeyPem = publicKeyPem; }
        public String getKeyId() { return keyId; }
        public void setKeyId(String keyId) { this.keyId = keyId; }
    }

    public static class Otp {
        private String provider = "test";
        private String pepper = "";
        private int ttlSeconds = 300;
        private int cooldownSeconds = 30;
        private int maxAttempts = 5;
        private int rateLimitPerWindow = 5;
        private int rateLimitWindowSeconds = 600;
        private String smsWebhookUrl = "";
        private String smsApiKey = "";
        private String smsSenderId = "KANAKU";
        private String mailFrom = "";
        private String emailProvider = "auto";
        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public String getPepper() { return pepper; }
        public void setPepper(String pepper) { this.pepper = pepper; }
        public int getTtlSeconds() { return ttlSeconds; }
        public void setTtlSeconds(int ttlSeconds) { this.ttlSeconds = ttlSeconds; }
        public int getCooldownSeconds() { return cooldownSeconds; }
        public void setCooldownSeconds(int cooldownSeconds) { this.cooldownSeconds = cooldownSeconds; }
        public int getMaxAttempts() { return maxAttempts; }
        public void setMaxAttempts(int maxAttempts) { this.maxAttempts = maxAttempts; }
        public int getRateLimitPerWindow() { return rateLimitPerWindow; }
        public void setRateLimitPerWindow(int rateLimitPerWindow) { this.rateLimitPerWindow = rateLimitPerWindow; }
        public int getRateLimitWindowSeconds() { return rateLimitWindowSeconds; }
        public void setRateLimitWindowSeconds(int rateLimitWindowSeconds) { this.rateLimitWindowSeconds = rateLimitWindowSeconds; }
        public String getSmsWebhookUrl() { return smsWebhookUrl; }
        public void setSmsWebhookUrl(String smsWebhookUrl) { this.smsWebhookUrl = smsWebhookUrl; }
        public String getSmsApiKey() { return smsApiKey; }
        public void setSmsApiKey(String smsApiKey) { this.smsApiKey = smsApiKey; }
        public String getSmsSenderId() { return smsSenderId; }
        public void setSmsSenderId(String smsSenderId) { this.smsSenderId = smsSenderId; }
        public String getMailFrom() { return mailFrom; }
        public void setMailFrom(String mailFrom) { this.mailFrom = mailFrom; }
        public String getEmailProvider() { return emailProvider; }
        public void setEmailProvider(String emailProvider) { this.emailProvider = emailProvider; }
    }

    public static class Security {
        private int staffMaxFailedAttempts = 5;
        private int staffLockoutMinutes = 15;
        private boolean demoAuthEnabled = true;
        public int getStaffMaxFailedAttempts() { return staffMaxFailedAttempts; }
        public void setStaffMaxFailedAttempts(int staffMaxFailedAttempts) { this.staffMaxFailedAttempts = staffMaxFailedAttempts; }
        public int getStaffLockoutMinutes() { return staffLockoutMinutes; }
        public void setStaffLockoutMinutes(int staffLockoutMinutes) { this.staffLockoutMinutes = staffLockoutMinutes; }
        public boolean isDemoAuthEnabled() { return demoAuthEnabled; }
        public void setDemoAuthEnabled(boolean demoAuthEnabled) { this.demoAuthEnabled = demoAuthEnabled; }
    }

    public static class Pii {
        private int activeKeyVersion = 1;
        private String keyV1 = "";
        public int getActiveKeyVersion() { return activeKeyVersion; }
        public void setActiveKeyVersion(int activeKeyVersion) { this.activeKeyVersion = activeKeyVersion; }
        public String getKeyV1() { return keyV1; }
        public void setKeyV1(String keyV1) { this.keyV1 = keyV1; }
    }

    public static class Storage {
        private String provider = "local";
        private String localDir = "./storage-uploads";
        private long maxSizeBytes = 15_728_640L;
        public String getProvider() { return provider; }
        public void setProvider(String provider) { this.provider = provider; }
        public String getLocalDir() { return localDir; }
        public void setLocalDir(String localDir) { this.localDir = localDir; }
        public long getMaxSizeBytes() { return maxSizeBytes; }
        public void setMaxSizeBytes(long maxSizeBytes) { this.maxSizeBytes = maxSizeBytes; }
    }

    public static class Billing {
        private boolean sandboxEnabled = true;
        private String razorpayKeyId = "";
        private String razorpayKeySecret = "";
        private String razorpayWebhookSecret = "";
        private String razorpayBaseUrl = "https://api.razorpay.com/v1";
        public boolean isSandboxEnabled() { return sandboxEnabled; }
        public void setSandboxEnabled(boolean sandboxEnabled) { this.sandboxEnabled = sandboxEnabled; }
        public String getRazorpayKeyId() { return razorpayKeyId; }
        public void setRazorpayKeyId(String razorpayKeyId) { this.razorpayKeyId = razorpayKeyId; }
        public String getRazorpayKeySecret() { return razorpayKeySecret; }
        public void setRazorpayKeySecret(String razorpayKeySecret) { this.razorpayKeySecret = razorpayKeySecret; }
        public String getRazorpayWebhookSecret() { return razorpayWebhookSecret; }
        public void setRazorpayWebhookSecret(String razorpayWebhookSecret) { this.razorpayWebhookSecret = razorpayWebhookSecret; }
        public String getRazorpayBaseUrl() { return razorpayBaseUrl; }
        public void setRazorpayBaseUrl(String razorpayBaseUrl) { this.razorpayBaseUrl = razorpayBaseUrl; }
    }
}
