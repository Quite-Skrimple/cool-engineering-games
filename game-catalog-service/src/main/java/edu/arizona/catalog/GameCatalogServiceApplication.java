package edu.arizona.catalog;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.scheduling.annotation.EnableAsync;

@SpringBootApplication
@EnableAsync
public class GameCatalogServiceApplication {
    public static void main(String[] args) {
        SpringApplication.run(GameCatalogServiceApplication.class, args);
    }
}
