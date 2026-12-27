package cn.algostudio;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;

import static org.junit.jupiter.api.Assertions.assertEquals;

@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
abstract class ApiTestSupport {
    static final String TOKEN = "test-session-" + "B".repeat(32);
    static final HttpClient HTTP = HttpClient.newBuilder()
            .proxy(HttpClient.Builder.NO_PROXY)
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(4))
            .build();

    @LocalServerPort int port;
    @Autowired ObjectMapper json;

    @DynamicPropertySource
    static void properties(DynamicPropertyRegistry registry) throws IOException {
        var directory = Files.createTempDirectory(Path.of("build"), "api-test-");
        registry.add("algo.token", () -> TOKEN);
        registry.add("algo.data", directory::toString);
    }

    URI url(String path) {
        return URI.create("http://127.0.0.1:" + port + "/api/" + path);
    }

    HttpRequest.Builder authorized(String path) {
        return HttpRequest.newBuilder(url(path)).timeout(Duration.ofSeconds(45))
                .header("Authorization", "Bearer " + TOKEN)
                .header("Content-Type", "application/json");
    }

    HttpResponse<String> send(HttpRequest.Builder builder) throws IOException, InterruptedException {
        return HTTP.send(builder.build(), HttpResponse.BodyHandlers.ofString());
    }

    JsonNode success(HttpRequest.Builder builder) throws IOException, InterruptedException {
        var response = send(builder);
        assertEquals(200, response.statusCode(), response.body());
        return json.readTree(response.body());
    }

    HttpRequest.BodyPublisher body(Object object) throws IOException {
        return HttpRequest.BodyPublishers.ofString(json.writeValueAsString(object));
    }
}
