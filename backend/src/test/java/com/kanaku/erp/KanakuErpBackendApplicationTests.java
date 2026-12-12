package com.kanaku.erp;

import com.kanaku.erp.health.DatabaseHealthService;
import com.kanaku.erp.health.HealthResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.context.ContextConfiguration;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
@ActiveProfiles("test")
@ContextConfiguration(initializers = TestDatabaseSafetyInitializer.class)
class KanakuErpBackendApplicationTests {

    @Autowired
    private DatabaseHealthService healthService;

    @Test
    void contextLoadsAndMigratesIsolatedTestDatabase() {
        HealthResponse health = healthService.check();
        assertEquals("UP", health.status());
        assertEquals("kanakku_test_db", health.databaseName());
        assertNotNull(health.applicationTableCount());
        assertTrue(health.applicationTableCount() >= 40,
                "Expected V1-V6 tables in isolated test DB, got: " + health.applicationTableCount());
    }
}
