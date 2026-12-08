package edu.arizona.catalog;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

import java.nio.file.Files;
import java.nio.file.Path;
import java.util.List;

import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.http.MediaType;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.web.servlet.MockMvc;

import com.jayway.jsonpath.JsonPath;

/** The games that ship with the website are listed in a new catalog and can be managed like any other. */
@SpringBootTest
@AutoConfigureMockMvc
@TestPropertySource(properties = {
        "eureka.client.enabled=false",
        "spring.flyway.locations=classpath:db/migration,classpath:db/starter",
        "spring.datasource.url=jdbc:h2:mem:starter;DB_CLOSE_DELAY=-1;MODE=PostgreSQL;DATABASE_TO_LOWER=TRUE" })
class StarterGamesTest {

    @Autowired
    private MockMvc mockMvc;

    @Test
    void aPlayerSeesTheSixGamesAndEveryOneHasAPage() throws Exception {
        String body = mockMvc.perform(get("/api/games")
                        .header("Authorization", TestTokens.bearer(201, "player", "PLAYER")))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString();

        List<String> pages = JsonPath.read(body, "$[*].playableUrl");
        assertThat(pages).hasSize(6);
        // the website lives next to this module
        assertThat(pages).allSatisfy(page -> assertThat(Files.isRegularFile(Path.of("../frontend" + page)))
                .as(page).isTrue());
    }

    @Test
    void anAdministratorCanEditAShippedGame() throws Exception {
        String admin = TestTokens.bearer(900, "admin", "ADMIN");
        String body = mockMvc.perform(get("/api/games").header("Authorization", admin))
                .andReturn().getResponse().getContentAsString();
        Integer id = JsonPath.read(body, "$[0].id");

        mockMvc.perform(put("/api/games/" + id).header("Authorization", admin)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"title":"Bridge Builder","genre":"Structures","description":"Edited",
                                 "playableUrl":"/games/bridge-builder.html"}"""))
                .andExpect(status().isOk());
    }
}
