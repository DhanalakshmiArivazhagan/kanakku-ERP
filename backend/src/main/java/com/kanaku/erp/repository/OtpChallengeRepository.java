package com.kanaku.erp.repository;

import com.kanaku.erp.entity.OtpChallengeEntity;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface OtpChallengeRepository extends JpaRepository<OtpChallengeEntity, Long> {
    Optional<OtpChallengeEntity> findTopByPhoneE164AndRealmAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
            String phoneE164, String realm, String purpose);
    long countByPhoneE164AndRealmAndCreatedAtAfter(String phoneE164, String realm, Instant after);

    Optional<OtpChallengeEntity> findTopByEmailIgnoreCaseAndRealmAndPurposeAndConsumedAtIsNullOrderByCreatedAtDesc(
            String email, String realm, String purpose);
    List<OtpChallengeEntity> findByEmailIgnoreCaseAndRealmAndPurposeAndConsumedAtIsNull(
            String email, String realm, String purpose);
    List<OtpChallengeEntity> findByPhoneE164AndRealmAndPurposeAndConsumedAtIsNull(
            String phoneE164, String realm, String purpose);
    long countByEmailIgnoreCaseAndRealmAndCreatedAtAfter(String email, String realm, Instant after);
}
