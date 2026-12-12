package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "auth_events")
public class AuthEventEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "staff_id")
    private Long staffId;

    @Column(name = "realm", length = 16)
    private String realm;

    @Column(name = "phone_e164", length = 20)
    private String phoneE164;

    @Column(name = "event", nullable = false, length = 64)
    private String event;

    @Column(name = "ip", length = 45)
    private String ip;

    @Column(name = "user_agent", length = 255)
    private String userAgent;

    @Column(name = "detail", length = 512)
    private String detail;

    @Column(name = "at", nullable = false)
    private Instant at;

    @PrePersist
    void prePersist() {
        if (at == null) at = Instant.now();
    }

    public Long getId() { return id; }
    public Long getUserId() { return userId; }
    public void setUserId(Long userId) { this.userId = userId; }
    public Long getStaffId() { return staffId; }
    public void setStaffId(Long staffId) { this.staffId = staffId; }
    public String getRealm() { return realm; }
    public void setRealm(String realm) { this.realm = realm; }
    public String getPhoneE164() { return phoneE164; }
    public void setPhoneE164(String phoneE164) { this.phoneE164 = phoneE164; }
    public String getEvent() { return event; }
    public void setEvent(String event) { this.event = event; }
    public String getIp() { return ip; }
    public void setIp(String ip) { this.ip = ip; }
    public String getUserAgent() { return userAgent; }
    public void setUserAgent(String userAgent) { this.userAgent = userAgent; }
    public String getDetail() { return detail; }
    public void setDetail(String detail) { this.detail = detail; }
    public Instant getAt() { return at; }
    public void setAt(Instant at) { this.at = at; }
}
