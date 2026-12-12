package com.kanaku.erp;

import org.springframework.context.ApplicationContextInitializer;
import org.springframework.context.ConfigurableApplicationContext;
import org.springframework.core.env.Environment;

public class TestDatabaseSafetyInitializer implements ApplicationContextInitializer<ConfigurableApplicationContext> {

    @Override
    public void initialize(ConfigurableApplicationContext ctx) {
        Environment env = ctx.getEnvironment();
        String url = env.getProperty("spring.datasource.url", "");
        String dbName = env.getProperty("app.database.name", "");
        if (url.toLowerCase().contains("/kanakku_db") || "kanakku_db".equalsIgnoreCase(dbName)) {
            throw new IllegalStateException(
                    "SAFETY BLOCK: Automated tests must NEVER connect to real kanakku_db. Current URL=" + url);
        }
    }
}
