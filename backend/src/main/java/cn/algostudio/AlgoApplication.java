package cn.algostudio;

import java.net.InetAddress;
import java.net.UnknownHostException;
import java.util.Map;
import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;
import org.springframework.boot.web.context.WebServerApplicationContext;
import org.springframework.boot.web.server.WebServerFactoryCustomizer;
import org.springframework.boot.web.servlet.server.ConfigurableServletWebServerFactory;
import org.springframework.context.annotation.Bean;

@SpringBootApplication
public class AlgoApplication {
    public static void main(String[] args) {
        // Do not allow a working-directory application.properties to change the desktop service.
        System.setProperty("spring.config.location", "classpath:/application.properties");
        var parent = System.getenv("ALGO_PARENT_PID");
        if (parent != null && !parent.isBlank()) {
            var expected = ProcessHandle.of(Long.parseLong(parent)).orElseThrow();
            expected.onExit().thenRun(() -> System.exit(0));
        }
        var app = new SpringApplication(AlgoApplication.class);
        app.setDefaultProperties(Map.of("java.awt.headless", "true"));
        var context = (WebServerApplicationContext) app.run();
        System.out.printf("ALGO_READY {\"port\":%d}%n", context.getWebServer().getPort());
        System.out.flush();
    }

    @Bean
    WebServerFactoryCustomizer<ConfigurableServletWebServerFactory> localOnly() throws UnknownHostException {
        var address = InetAddress.getByAddress(new byte[]{127, 0, 0, 1});
        return server -> {
            server.setAddress(address);
            server.setPort(0);
        };
    }
}
