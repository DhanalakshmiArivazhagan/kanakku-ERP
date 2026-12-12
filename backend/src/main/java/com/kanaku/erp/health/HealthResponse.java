package com.kanaku.erp.health;

public record HealthResponse(
        String status,
        String application,
        String database,
        String databaseName,
        String databaseVersion,
        Integer tableCount,
        Integer applicationTableCount,
        String error
) {
    public static HealthResponse up(String databaseName, String databaseVersion, int tableCount, int applicationTableCount) {
        return new HealthResponse("UP", "KANAKU ERP Backend", "CONNECTED", databaseName, databaseVersion, tableCount, applicationTableCount, null);
    }

    public static HealthResponse down(String databaseName, String error) {
        return new HealthResponse("DOWN", "KANAKU ERP Backend", "DISCONNECTED", databaseName, null, null, null, error);
    }
}
