package com.kanaku.erp.entity;

import jakarta.persistence.*;

@Entity
@Table(name = "salary_trips")
public class SalaryTripEntity {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "salary_id", nullable = false)
    private Long salaryId;

    @Column(name = "trip_id", nullable = false)
    private Long tripId;

    @Column(name = "kind", nullable = false, length = 16)
    private String kind;

    public Long getId() { return id; }
    public Long getSalaryId() { return salaryId; }
    public void setSalaryId(Long salaryId) { this.salaryId = salaryId; }
    public Long getTripId() { return tripId; }
    public void setTripId(Long tripId) { this.tripId = tripId; }
    public String getKind() { return kind; }
    public void setKind(String kind) { this.kind = kind; }
}
