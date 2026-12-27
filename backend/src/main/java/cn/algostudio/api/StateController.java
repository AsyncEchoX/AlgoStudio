package cn.algostudio.api;

import com.fasterxml.jackson.databind.JsonNode;
import java.io.IOException;
import java.sql.SQLException;
import java.util.Map;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api")
public final class StateController {
    private final StateStore state;

    public StateController(StateStore state) {
        this.state = state;
    }

    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of("ok", true, "java", Runtime.version().feature());
    }

    @GetMapping("/state")
    public Map<String, JsonNode> all() throws SQLException, IOException {
        return state.all();
    }

    @PutMapping("/state/{key}")
    public Map<String, Boolean> put(@PathVariable("key") String key, @RequestBody JsonNode value)
            throws IOException, SQLException {
        state.put(key, value);
        return Map.of("ok", true);
    }

    @DeleteMapping("/state/{key}")
    public Map<String, Boolean> delete(@PathVariable("key") String key) throws SQLException {
        state.remove(key);
        return Map.of("ok", true);
    }
}
