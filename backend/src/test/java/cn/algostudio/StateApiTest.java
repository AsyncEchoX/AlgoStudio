package cn.algostudio;

import cn.algostudio.api.SessionFilter;
import cn.algostudio.api.StateStore;
import java.net.http.HttpRequest;
import java.nio.file.Path;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.io.TempDir;

import static org.junit.jupiter.api.Assertions.*;

class StateApiTest extends ApiTestSupport {
    @Test void privateEphemeralServer() throws Exception {
        assertTrue(port > 0);
        assertThrows(IllegalStateException.class, () -> new SessionFilter("short"));
        assertEquals(401, send(HttpRequest.newBuilder(url("health"))).statusCode());
        assertEquals(401, send(HttpRequest.newBuilder(url("health?token=" + TOKEN))).statusCode());
        assertEquals(401, send(HttpRequest.newBuilder(url("state")).header("Authorization", "Bearer wrong")).statusCode());
        assertEquals(401, send(HttpRequest.newBuilder(url("run")).POST(body(Map.of()))).statusCode());
        var result = success(authorized("health"));
        assertTrue(result.get("ok").booleanValue());
        assertEquals(21, result.get("java").intValue());
    }

    @Test void nestedLearningStateRoundTrip() throws Exception {
        var initial = json.valueToTree(Map.of("笔记", "从左闭右开区间开始", "收藏", List.of(2, 15, 72)));
        assertTrue(success(authorized("state/learning.v1").PUT(body(initial))).get("ok").asBoolean());
        assertEquals(initial, success(authorized("state")).get("learning.v1"));
        success(authorized("state/learning.v1").PUT(body(List.of("复习"))));
        assertEquals("复习", success(authorized("state")).at("/learning.v1/0").asText());
        success(authorized("state/learning.v1").DELETE());
        assertFalse(success(authorized("state")).has("learning.v1"));
        assertEquals(400, send(authorized("state/__proto__").PUT(body(List.of(1)))).statusCode());
        assertEquals(400, send(authorized("state/invalid!").PUT(body(Map.of()))).statusCode());
    }

    @Test void restoredAfterClosingSqlite(@TempDir Path dir) throws Exception {
        var expected = json.readTree("[42,null,{\"code\":\"System.out.println(123);\"}]");
        String storage = dir.resolve("学习 记录").toString();
        try (var store = new StateStore(storage, json)) {
            store.put("practice", expected);
        }
        try (var store = new StateStore(storage, json)) {
            assertEquals(expected, store.all().get("practice"));
        }
    }
}
