package com.kanaku.erp.repository;

import com.kanaku.erp.entity.AuthEventEntity;
import org.springframework.data.jpa.repository.JpaRepository;

public interface AuthEventRepository extends JpaRepository<AuthEventEntity, Long> {
}
