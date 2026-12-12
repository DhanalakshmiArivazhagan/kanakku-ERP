package com.kanaku.erp.entity;

import jakarta.persistence.*;
import java.time.Instant;

@Entity
@Table(name = "staff_vessel_assignments")
public class StaffVesselAssignmentEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "staff_id", nullable = false)
    private Long staffId;

    @Column(name = "vessel_id", nullable = false)
    private Long vesselId;

    @Column(name = "permitted_modules", nullable = false, length = 512)
    private String permittedModules = "DASHBOARD,TRIPS,CREW,MAINTENANCE,DOCUMENTS,REPORTS";

    @Column(name = "assigned_by_user_id")
    private Long assignedByUserId;

    @Column(name = "assigned_by_staff_id")
    private Long assignedByStaffId;

    @Column(name = "active", nullable = false)
    private boolean active = true;

    @Column(name = "created_at", nullable = false, updatable = false)
    private Instant createdAt;

    @Column(name = "updated_at", nullable = false)
    private Instant updatedAt;

    @PrePersist
    void prePersist() {
        Instant now = Instant.now();
        if (createdAt == null) createdAt = now;
        updatedAt = now;
    }

    @PreUpdate
    void preUpdate() {
        updatedAt = Instant.now();
    }

    public Long getId() { return id; }
    public Long getStaffId() { return staffId; }
    public void setStaffId(Long staffId) { this.staffId = staffId; }
    public Long getVesselId() { return vesselId; }
    public void setVesselId(Long vesselId) { this.vesselId = vesselId; }
    public String getPermittedModules() { return permittedModules; }
    public void setPermittedModules(String permittedModules) { this.permittedModules = permittedModules; }
    public Long getAssignedByUserId() { return assignedByUserId; }
    public void setAssignedByUserId(Long assignedByUserId) { this.assignedByUserId = assignedByUserId; }
    public Long getAssignedByStaffId() { return assignedByStaffId; }
    public void setAssignedByStaffId(Long assignedByStaffId) { this.assignedByStaffId = assignedByStaffId; }
    public boolean isActive() { return active; }
    public void setActive(boolean active) { this.active = active; }
}
