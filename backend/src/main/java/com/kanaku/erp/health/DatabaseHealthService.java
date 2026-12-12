package com.kanaku.erp.health;

import java.sql.Connection;
import java.sql.DatabaseMetaData;
import java.sql.ResultSet;
import java.util.Locale;

import javax.sql.DataSource;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

@Service
public class DatabaseHealthService {

    private static final Logger log = LoggerFactory.getLogger(DatabaseHealthService.class);
    private static final String EXPECTED_DATABASE = "kanakku_db";

    private final DataSource dataSource;
    private final String configuredDatabaseName;

    public DatabaseHealthService(DataSource dataSource,
                                 @Value("${app.database.name:kanakku_db}") String configuredDatabaseName) {
        this.dataSource = dataSource;
        this.configuredDatabaseName = configuredDatabaseName;
    }

    public HealthResponse check() {
        try (Connection connection = dataSource.getConnection()) {
            DatabaseMetaData metaData = connection.getMetaData();
            String version = metaData.getDatabaseProductName() + " " + metaData.getDatabaseProductVersion();
            String databaseName = resolveDatabaseName(connection);

            int tableCount = countTables(metaData, databaseName);
            return HealthResponse.up(databaseName, version, tableCount);
        } catch (Exception ex) {
            log.warn("Database health check failed: {}", ex.getClass().getSimpleName());
            return HealthResponse.down(EXPECTED_DATABASE, "Database connection failed. Check local DB service, credentials, and configuration.");
        }
    }

    private String resolveDatabaseName(Connection connection) {
        try {
            String catalog = connection.getCatalog();
            if (catalog != null && !catalog.isBlank()) {
                return catalog;
            }
        } catch (Exception ignored) {
            // Fall back to configured name.
        }
        return configuredDatabaseName;
    }

    private int countTables(DatabaseMetaData metaData, String databaseName) throws Exception {
        int count = 0;
        try (ResultSet rs = metaData.getTables(databaseName, null, "%", new String[] {"TABLE"})) {
            while (rs.next()) {
                String name = rs.getString("TABLE_NAME");
                if (name == null) {
                    continue;
                }
                String lower = name.toLowerCase(Locale.ROOT);
                if (!lower.isEmpty()) {
                    count++;
                }
            }
        }
        return count;
    }
}
