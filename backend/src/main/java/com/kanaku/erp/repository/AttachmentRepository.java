package com.kanaku.erp.repository;

import com.kanaku.erp.entity.AttachmentEntity;
import java.util.List;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AttachmentRepository extends JpaRepository<AttachmentEntity, Long> {
    List<AttachmentEntity> findByVesselIdOrderByCreatedAtDesc(Long vesselId);
    List<AttachmentEntity> findByVesselDocumentIdOrderByCreatedAtDesc(Long vesselDocumentId);
    List<AttachmentEntity> findByTransactionIdOrderByCreatedAtDesc(Long transactionId);
    List<AttachmentEntity> findByMaintenanceRecordIdOrderByCreatedAtDesc(Long maintenanceRecordId);
    List<AttachmentEntity> findByCapitalPurchaseIdOrderByCreatedAtDesc(Long capitalPurchaseId);
}
