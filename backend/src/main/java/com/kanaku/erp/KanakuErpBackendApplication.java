package com.kanaku.erp;

import com.kanaku.erp.config.AppProperties;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.autoconfigure.security.servlet.UserDetailsServiceAutoConfiguration;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.scheduling.annotation.EnableScheduling;

@SpringBootApplication(exclude = { UserDetailsServiceAutoConfiguration.class })
@EnableConfigurationProperties(AppProperties.class)
@EnableScheduling
public class KanakuErpBackendApplication {

	public static void main(String[] args) {
		SpringApplication.run(KanakuErpBackendApplication.class, args);
	}
}
